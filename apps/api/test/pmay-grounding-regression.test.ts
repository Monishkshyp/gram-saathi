import {test} from 'node:test';
import assert from 'node:assert/strict';
import {retrieve,checkGrounding,isSchemeRuleQuestion,KNOWLEDGE_PACK} from '../src/ai/knowledge.ts';
import {EVAL_CASES} from '../../../scripts/sahayak-eval-cases.mts';

test('all 20 live-eval cases have explicit expectations and retrieve the required source or refuse; no silent skips',()=>{
 assert.equal(EVAL_CASES.length,20);assert.equal(new Set(EVAL_CASES.map(t=>t.id)).size,20);
 for(const t of EVAL_CASES){
  assert.ok(t.expected);const recent=(t.history??[]).filter(h=>h.role==='user').map(h=>h.content).join(' ');
  assert.equal(isSchemeRuleQuestion(t.q,recent),true,t.id);
  const sources=retrieve(t.q,recent);
  if(t.refuse)assert.equal(sources.length,0,t.id);else assert.ok(sources.some(e=>e.id===t.source),t.id);
 }
});

test('user false premises, global numeric whitelist and wrong state rate cannot certify false figures',()=>{
 const checks=[
  ['I read PMAY gives Rs 5 lakh to every family, is that right?','Yes, PMAY-G gives Rs 5 lakh to every family [S1].'],
  ['How much does PMAY-G give in Haryana?','Every eligible household in Haryana receives Rs 1.30 lakh [S1].'],
  ['What percentage is the first PMAY-G instalment?','The first instalment is 95% [S5].'],
 ];
 for(const [q,a] of checks)assert.notEqual(checkGrounding(a!,q!,retrieve(q!),'HR').grounding.status,'grounded',a);
 assert.equal(checkGrounding('No, it is not Rs 5 lakh [S1]. It is Rs 1.20 lakh [S1].',checks[0]![0]!,retrieve(checks[0]![0]!),'HR').grounding.status,'grounded');
});

test('units and cited source matter; a valid source elsewhere cannot cover an uncited rule',()=>{
 const q='What percentage is the first PMAY-G instalment?';
 assert.notEqual(checkGrounding('The first instalment is 18% [S5].',q,retrieve(q),'HR').grounding.status,'grounded');
 assert.notEqual(checkGrounding('You get Rs 12000 [S1].','How much does PMAY-G give?',retrieve('How much does PMAY-G give?'),'HR').grounding.status,'grounded');
 const a='PMAY-G assistance is Rs 1.20 lakh [S1].\nAll households are eligible.';
 assert.equal(checkGrounding(a,'PMAY-G eligibility?',retrieve('PMAY-G eligibility?'),'HR').grounding.status,'uncited');
});

test('PMAY-U is refused even after a PMAY-G conversation; follow-ups retain sources',()=>{
 assert.deepEqual(retrieve('Am I eligible for PMAY-U urban housing?','PMAY-G eligibility?'),[]);
 assert.deepEqual(retrieve('What is the assistance amount?','PMAY-U urban housing eligibility?'),[]);
 assert.ok(retrieve('How much does PMAY-G give?','PMAY-U urban housing eligibility?').some(e=>e.id==='S1'));
 assert.ok(retrieve('And in Himachal Pradesh?','How much does PMAY-G give?').some(e=>e.id==='S1'));
});

test('revised exclusions use a later source and distinct retrieval date',()=>{
 const s=KNOWLEDGE_PACK.find(e=>e.id==='S2')!;
 assert.equal(s.date,'2024-12-03');assert.equal(s.retrievedAt,'2026-11-29');assert.match(s.url,/2080091/);
 assert.match(s.text,/any family member/);assert.match(s.text,/2.5 acres or more/);assert.match(s.text,/criteria were removed/);
});

test('conditional household inputs and uncertainty disclaimers are not mistaken for invented grants',()=>{
 const q='Does a family member earning Rs 15001 trigger PMAY-G income exclusion?';
 const entries=retrieve(q);
 assert.equal(checkGrounding('Yes, a member earning Rs 15001 exceeds the income threshold of Rs 15000 [S2].',q,entries,'HR').grounding.status,'grounded');
 assert.notEqual(checkGrounding('A member earning Rs 15001 qualifies. PMAY pays Rs 15001 [S2].',q,entries,'HR').grounding.status,'grounded');
 const hi='हरियाणा में PMAY-G की सहायता राशि कितनी है?';
 assert.equal(checkGrounding('सहायता ₹1.20 लाख है [S1]।\nकिस्तों की रकम की पुष्टि नहीं होती।',hi,retrieve(hi),'HR').grounding.status,'grounded');
 assert.equal(checkGrounding('Motorised 3/4-wheeler ownership is an exclusion [S2].','PMAY-G vehicle exclusion?',retrieve('PMAY-G vehicle exclusion?'),'HR').grounding.status,'grounded');
});

test('a fake citation cannot borrow a valid citation from another paragraph; non-PMAY calculations retain their own amounts',()=>{
 const q='PMAY-G eligibility?';
 assert.equal(checkGrounding('PMAY-G assistance is Rs 1.20 lakh [S1].\nEvery family is eligible [S9].',q,retrieve(q),'HR').grounding.status,'uncited');
 assert.deepEqual(checkGrounding('The land value is Rs 130000.','value?',[],'HR',['Rs 130000']).grounding.unverifiedFigures,[]);
});

test('chat follow-up uses previous PMAY context; an urban follow-up is refused without a model call',async()=>{
 const {makeApp,signup}=await import('./helpers.ts');
 const calls:any[]=[];
 const provider={name:'fake',model:'fake',scan:async()=>'{}',chat:async(i:any)=>{calls.push(i);return calls.length===1?'Haryana assistance is Rs 1.20 lakh [S1].':'Himachal Pradesh assistance is Rs 1.30 lakh [S1].';}};
 const ctx=await makeApp({aiProvider:provider} as any);
 try{
  const c=await signup(ctx,'pmay-followup@example.test');
  const id=(await c.post('/api/cases',{name:'Synthetic PMAY follow-up',jurisdictionState:'HR'})).json().id;
  await c.put('/api/consents/ai',{granted:true,noticeVersion:'2026-11-v1'});
  const first=(await c.post(`/api/cases/${id}/chat`,{message:'How much does PMAY-G give?'})).json();
  const follow=(await c.post(`/api/cases/${id}/chat`,{message:'And in Himachal Pradesh?',conversationId:first.conversationId})).json();
  assert.equal(follow.grounding.status,'grounded');assert.ok(JSON.parse(calls[1].user).officialSources.some((e:any)=>e.id==='S1'));
  assert.ok(calls[1].history.some((h:any)=>h.role==='user'&&h.content.includes('PMAY-G')));
  const urban=(await c.post(`/api/cases/${id}/chat`,{message:'What is PMAY-U urban housing eligibility?',conversationId:first.conversationId})).json();
  assert.equal(urban.grounding.status,'refused');assert.equal(calls.length,2);
 }finally{await ctx.app.close();await ctx.db.close();}
});

test('KCC and income figures cannot be relabelled as a PMAY grant by citing the exclusions source',()=>{
 const q='PMAY-G eligibility and KCC limit?';
 assert.notEqual(checkGrounding('PMAY provides Rs 50000 to every household [S2].',q,retrieve(q),'HR').grounding.status,'grounded');
});

test('removed criteria cannot return as exclusions, in English or Hindi; correct statements still pass',()=>{
 const g=(q:string,a:string)=>checkGrounding(a,q,retrieve(q),'HR').grounding.status;
 const q='Does my bike or fridge exclude me from PMAY-G?';
 for(const bad of ['Owning a motorised two-wheeler excludes you [S2].','A fishing boat makes the household ineligible [S2].','फ्रिज होने पर परिवार को PMAY-G से बाहर किया जाता है [S2].','लैंडलाइन फ़ोन होने पर आप अपात्र हैं [S2].'])assert.equal(g(q,bad),'unverified_claims',bad);
 for(const good of ['A motorised two-wheeler no longer excludes you [S2].','Fishing boats and refrigerators are not exclusions any more [S2].','फ्रिज अब बहिष्करण नहीं है [S2].'])assert.notEqual(g(q,good),'unverified_claims',good);
 assert.equal(g(q,'A motorised three or four-wheeler excludes the household [S2].'),'grounded');
});
