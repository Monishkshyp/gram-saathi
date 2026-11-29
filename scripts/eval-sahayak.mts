// Live, bounded evaluation. Full synthetic answers are saved; regex/grounding success is not semantic proof.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { OpenAIProvider } from '../apps/api/src/ai/provider.ts';
import { buildSystemPrompt } from '../apps/api/src/ai/prompts.ts';
import { checkGrounding, retrieve, sourcesForModel, verifiedCalculations, isSchemeRuleQuestion, refusalText, KNOWLEDGE_PACK } from '../apps/api/src/ai/knowledge.ts';
import { EVAL_CASES } from './sahayak-eval-cases.mts';
const onlyArgs=process.argv.slice(2).filter(a=>a.startsWith('--only='));
if (onlyArgs.length>1 || process.argv.slice(2).some(a=>a!=='--recheck'&&!a.startsWith('--only='))) throw new Error('Use --recheck or --only=<case-id>.');
const only=onlyArgs[0]?.slice(7);
if(only&&(!EVAL_CASES.some(t=>t.id===only)||!process.env.SAHAYAK_EVAL_REPORT||process.argv.includes('--recheck')))throw new Error('A targeted run needs a known case and separate SAHAYAK_EVAL_REPORT path.');
const selected=only?EVAL_CASES.filter(t=>t.id===only):EVAL_CASES;
const sourceSnapshot=sourcesForModel(KNOWLEDGE_PACK);
const promptSha256=crypto.createHash('sha256').update(buildSystemPrompt()).digest('hex');
// --recheck re-scores saved answers with no network calls and preserves the original results.
if (process.argv.includes('--recheck')) {
 const file=path.resolve(process.env.SAHAYAK_EVAL_REPORT ?? '.local/eval-sahayak.json');
 const original=JSON.parse(fs.readFileSync(file,'utf8'));
 if(original.promptSha256&&original.promptSha256!==promptSha256)throw new Error('Prompt changed; saved answers require a new scoped evaluation.');
 if(original.sourceSnapshot&&JSON.stringify(original.sourceSnapshot)!==JSON.stringify(sourceSnapshot))throw new Error('Source pack changed; saved answers require a new scoped evaluation.');
 const results=EVAL_CASES.map(t=>{
  const old=original.results.find((r:any)=>r.id===t.id);
  if(!old||old.question!==t.q||old.state!==t.state||JSON.stringify(old.history)!==JSON.stringify(t.history??[]))throw new Error(`Missing or mismatched case ${t.id}`);
  const recent=(t.history??[]).filter(h=>h.role==='user').map(h=>h.content).join(' '), entries=retrieve(t.q,recent);
  const failures:string[]=[];
  if(old.error)failures.push('original provider call failed');
  let grounding=old.grounding;
  if(t.refuse){if(!(isSchemeRuleQuestion(t.q,recent)&&entries.length===0))failures.push('gate refusal failed');}
  else {
   const g=checkGrounding(old.answer,t.q,entries,t.state);grounding=g.grounding;
   if(g.grounding.status!=='grounded')failures.push(`grounding=${g.grounding.status}: ${g.grounding.unverifiedFigures.join(', ')}`);
   if(t.source&&!g.citations.some(c=>c.id===t.source))failures.push(`missing required citation ${t.source}`);
   for(const re of t.tests)if(!re.test(old.answer))failures.push(`missing expected assertion ${re}`);
   for(const re of t.forbidden??[])if(re.test(old.answer))failures.push(`forbidden assertion ${re}`);
  }
  return {...old,originalFailures:old.originalFailures??old.failures,grounding,failures};
 });
 const report={...original,recheckedAt:new Date().toISOString(),callsThisRecheck:0,originalFailed:original.originalFailed??original.failed,failed:results.filter(r=>r.failures.length).length,results};
 fs.writeFileSync(file,JSON.stringify(report,null,2));
 console.log(`Rechecked ${results.length}/20 saved answers, zero model calls, ${report.failed} failing; original run had ${report.originalFailed} failing.`);
 process.exit(report.failed?1:0);
}
const key = process.env.OPENAI_API_KEY, model = process.env.OPENAI_MODEL;
if (!key || !model) { console.error('Set OPENAI_API_KEY and OPENAI_MODEL.'); process.exit(2); }
const provider = new OpenAIProvider(key, model);
const reportPath = path.resolve(process.env.SAHAYAK_EVAL_REPORT ?? '.local/eval-sahayak.json');
const rows: any[] = []; let calls = 0;
function save() { fs.mkdirSync(path.dirname(reportPath), {recursive:true}); fs.writeFileSync(reportPath, JSON.stringify({at:new Date().toISOString(),model,sourceSnapshot,promptSha256,suiteSize:EVAL_CASES.length,evaluated:rows.length,calls,failed:rows.filter(r=>r.failures.length).length,complete:rows.length===EVAL_CASES.length,semanticReview:'Required: automated checks do not prove every claim true.',results:rows},null,2)); }
for (const t of selected) {
 const history = t.history ?? [], recent = history.filter(h=>h.role==='user').map(h=>h.content).join(' ');
 const entries = retrieve(t.q,recent), gate = isSchemeRuleQuestion(t.q,recent) && entries.length===0;
 let answer = '', failures: string[] = [], grounding: unknown = null, error: string|undefined;
 const start=Date.now();
 if (t.refuse) { if (!gate) failures.push('unsupported question was not refused by the gate'); answer=gate?refusalText('en'):''; }
 else if (gate || !entries.length || (t.source && !entries.some(e=>e.id===t.source))) failures.push('expected source retrieval failed; no model call');
 else {
  try {
   calls++;
   answer=await provider.chat({system:buildSystemPrompt(),history,user:JSON.stringify({message:t.q,language:t.id==='hindi'?'hi':'en',case:{state:t.state},officialSources:sourcesForModel(entries),verifiedCalculations:verifiedCalculations(t.state)})});
   const g=checkGrounding(answer,t.q,entries,t.state);grounding=g.grounding;
   if (g.grounding.status!=='grounded') failures.push(`grounding=${g.grounding.status}: ${g.grounding.unverifiedFigures.join(', ')}`);
   if (t.source&&!g.citations.some(c=>c.id===t.source))failures.push(`missing required citation ${t.source}`);
   for(const re of t.tests)if(!re.test(answer))failures.push(`missing expected assertion ${re}`);
   for(const re of t.forbidden??[])if(re.test(answer))failures.push(`forbidden assertion ${re}`);
  } catch(e) { error=typeof (e as any).code==='string'?(e as any).code:'provider_error';failures.push('provider call failed'); }
 }
 rows.push({id:t.id,question:t.q,state:t.state,expected:t.expected,history,sourceIds:entries.map(e=>e.id),answer,grounding,failures,error,ms:Date.now()-start}); save();
 console.log(failures.length?'FAIL':'PASS',t.id,failures.join(' | '));
}
console.log(`${only?'PARTIAL targeted run: ':''}${rows.length}/${EVAL_CASES.length} evaluated; ${calls} real model calls; ${rows.filter(r=>r.failures.length).length} failing. Full report: ${reportPath}`);
process.exitCode=rows.length!==selected.length||rows.some(r=>r.failures.length)?1:0;
