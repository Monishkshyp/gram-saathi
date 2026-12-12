// Viewport/scroll regressions from the 12 Dec iPhone recording. Local fake server only.
import {createRequire} from 'node:module';import fs from 'node:fs';
const {chromium}=createRequire(import.meta.url)('playwright');const b=await chromium.launch();
const base=process.env.BASE||'http://localhost:3111',out='.local/viewport-refinement';fs.mkdirSync(out,{recursive:true});let failures=0,count=0;
const check=(v,n)=>{count++;if(!v)failures++;console.log(`${v?'PASS':'FAIL'} ${n}`);};
for(const width of [320,390,402,768,1280,1440])for(const options of [{},{hi:true},{fallback:true},{reduce:true}]){
 const height=width<600?744:900;const c=await b.newContext({viewport:{width,height},isMobile:width<600,reducedMotion:options.reduce?'reduce':'no-preference'});
 await c.addInitScript(hi=>localStorage.setItem('gram-saathi-lang',hi?'hi':'en'),!!options.hi);
 if(options.fallback)await c.addInitScript(()=>{const orig=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...a){return /webgl/.test(t)?null:orig.call(this,t,...a);};});
 const p=await c.newPage();const errors=[];p.on('pageerror',e=>errors.push(String(e)));await p.goto(base,{waitUntil:'domcontentloaded'});await p.locator('.hero').waitFor();await p.waitForTimeout(300);
 for(const h of [height,height-100,height+80,height]){
  await p.setViewportSize({width,height:h});await p.evaluate(()=>scrollTo({top:0,behavior:'instant'}));await p.waitForTimeout(100);
  const x=await p.evaluate(()=>{const hero=document.querySelector('.hero').getBoundingClientRect(),canvas=document.querySelector('#earth').getBoundingClientRect();return {body:getComputedStyle(document.body).backgroundColor,html:getComputedStyle(document.documentElement).backgroundColor,bottom:hero.bottom,h:innerHeight,canvas:canvas.height,overflow:document.documentElement.scrollWidth>innerWidth+1,theme:document.querySelector('meta[name="theme-color"]').content};});
  check(x.body==='rgb(4, 6, 11)'&&x.html===x.body&&x.theme==='#04060b',`${width}×${h} ${JSON.stringify(options)}: root and browser chrome stay dark`);
  // Very narrow Hindi screens may need natural overflow to retain readable text.
  check(!x.overflow&&Math.abs(x.canvas-x.h)<2,`${width}×${h}: fixed visual fills changing viewport`);
  if(width>=390&&!options.hi)check(Math.abs(x.bottom-x.h)<2,`${width}×${h}: first screen fits viewport`);
 }
 for(const fraction of [0,.08,.2,.4,.65,1,.65,.2,0]){
  await p.evaluate(f=>scrollTo({top:(document.documentElement.scrollHeight-innerHeight)*f,behavior:'instant'}),fraction);await p.waitForTimeout(80);
  check(await p.locator('.hero').evaluate(e=>getComputedStyle(e).backgroundImage==='none'),`${width}: no scrolling hero rectangle over globe`);
 }
 if(!Object.keys(options).length){await p.evaluate(()=>scrollTo({top:0,behavior:'instant'}));await p.screenshot({path:`${out}/finished-hero-${width}.png`});}
 check(!errors.length,`${width}: no page errors`);await c.close();
}
await b.close();fs.writeFileSync(`${out}/viewport-results.json`,JSON.stringify({count,failures},null,2));process.exitCode=failures?1:0;
