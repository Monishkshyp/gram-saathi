// Local UI regression/evidence against fake-server.mts. No live accounts or AI calls.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import fs from 'node:fs';
const base=process.env.BASE||'http://localhost:3111', before=process.env.BEFORE||'http://localhost:3112';
const out=process.env.EVIDENCE||'.local/frontend-evidence';fs.mkdirSync(out,{recursive:true});
let failures=0; const checks=[];
const check=(v,n)=>{checks.push({pass:!!v,name:n});if(!v)failures++;console.log(`${v?'PASS':'FAIL'} ${n}`);};
const browser=await chromium.launch();
const init=()=>{localStorage.setItem('gram-saathi-lang','en');localStorage.setItem('gram-saathi-guide','on');};
async function home(url,viewport,options={}){
 const context=await browser.newContext({viewport,reducedMotion:options.reduce?'reduce':'no-preference'});
 await context.addInitScript(init);
 if(options.hi)await context.addInitScript(()=>localStorage.setItem('gram-saathi-lang','hi'));
 if(options.fallback)await context.addInitScript(()=>{const get=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...a){return /webgl/.test(t)?null:get.call(this,t,...a);};});
 const page=await context.newPage();await page.goto(url,{waitUntil:"domcontentloaded"});await page.locator('#story').waitFor();return {context,page};
}
const settle=p=>p.waitForTimeout(120);
async function story(page,progress){await page.evaluate(p=>{const el=document.querySelector('#story');window.scrollTo({top:el.getBoundingClientRect().top+scrollY+(el.offsetHeight-innerHeight)*p,behavior:"instant"});},progress);await settle(page);}
for(const [name,viewport] of [['desktop',{width:1440,height:900}],['mobile',{width:390,height:844}]]){
 for(const [version,url] of [['before',before],['after',base]]){
  const {context,page}=await home(url,viewport);await page.waitForTimeout(1200);
  await page.screenshot({path:`${out}/${version}-${name}-hero.png`});await story(page,.4);await page.waitForTimeout(700);
  await page.screenshot({path:`${out}/${version}-${name}-story.png`});await context.close();
 }
}
for(const viewport of [{width:1440,height:900},{width:1280,height:720},{width:1024,height:768},{width:768,height:1024},{width:390,height:844},{width:320,height:568},{width:844,height:390}]){
 for(const options of [{},{reduce:true},{fallback:true},{hi:true}]){
  const {context,page}=await home(base,viewport,options);const errors=[];page.on('pageerror',e=>errors.push(String(e)));
  for(const p of [.02,.4,.65,.9,.4,.02]){
   await story(page,p);
   const layout=await page.evaluate(()=>{
    const r=s=>document.querySelector(s).getBoundingClientRect(),a=r('.steps'),b=r('.parcel-slot');
    const overlap=(x,y)=>Math.min(x.right,y.right)-Math.max(x.left,y.left)>1&&Math.min(x.bottom,y.bottom)-Math.max(x.top,y.top)>1;
    const card=document.querySelector('.case'),nav=r('.nav');
    const cardVisible=getComputedStyle(card).display!=='none', cr=card.getBoundingClientRect();
    const short=innerHeight<=700;
    const clipped=!short && (a.top<nav.bottom-1 || a.bottom>innerHeight-65 || (cardVisible && cr.bottom>innerHeight-65));
    return {clipped,collision:overlap(a,b)||(getComputedStyle(card).display!=='none'&&overlap(b,card.getBoundingClientRect())),overflow:document.documentElement.scrollWidth>innerWidth+1,
      opacity:Number(getComputedStyle(document.querySelector('.photo-ground')).opacity),canvas:Number(getComputedStyle(document.querySelector('#earth')).opacity)};
   });
   check(!layout.clipped&&!layout.collision&&!layout.overflow,`${viewport.width}×${viewport.height} ${JSON.stringify(options)} stage ${p}: safe zones and no horizontal overflow`);
  }
  if(viewport.height<=700){
   check(await page.locator('.short-ask').isVisible(),'short screen has a dedicated navigation slot for Sahayak');
   check(!await page.getByTestId('ask-button').isVisible(),'floating Sahayak does not cover flowing story text');
   await page.locator('.short-ask').click();
   await page.getByRole('button',{name:'Close',exact:true}).waitFor();
   check(await page.getByRole('button',{name:'Close',exact:true}).isVisible(),'navigation launcher opens the existing Sahayak chat');
   await page.getByRole('button',{name:'Close',exact:true}).click();
  }
  if(options.hi && [320,390,1440,844].includes(viewport.width)) {
   await story(page,.4);await page.screenshot({path:`${out}/after-hindi-${viewport.width}x${viewport.height}.png`});
  }
  if(options.fallback)check(await page.locator('.earth-fallback').evaluate(e=>getComputedStyle(e).display!=='none'),'still globe remains without WebGL');
  check(errors.length===0,`${viewport.width}×${viewport.height}: no page errors`);
  await context.close();
 }
}
// Verify that the photograph does not slide into place after its fade.
{
 const {context,page}=await home(base,{width:1440,height:900});
 const transforms=[];
 for(const c of [2.56,2.77,2.98,2.77]){
  await page.evaluate(c=>{const e=document.querySelector('#haryana');scrollTo({top:e.getBoundingClientRect().top+scrollY+e.offsetHeight*(c-2)-innerHeight*.5,behavior:'instant'});},c);
  await settle(page);transforms.push(await page.locator('.photo-map').evaluate(e=>e.style.transform));
 }
 check(transforms.every(t=>t===transforms[0]),'incoming photo is framed identically throughout the fade and in reverse');
 await context.close();
}
// Fast/reverse scroll: a single frame must represent the actual scroll, not a trailing camera.
{
 const {context,page}=await home(base,{width:1440,height:900});
 for(const delta of [1800,1500,-1000,2400,-3000]){await page.mouse.wheel(0,delta);await settle(page);check(await page.locator('#earth').evaluate(e=>e.style.opacity==='1'),'outgoing Earth stays opaque underneath the crossfade');}
 await context.close();
}
// Recorder models speech events, not real audio or browser voice quality.
{
 const context=await browser.newContext({viewport:{width:390,height:844}});await context.addInitScript(init);
 await context.addInitScript(()=>{
  window.__spoken=[];window.__cancelled=0;
  window.SpeechSynthesisUtterance=class {constructor(text){this.text=text;}};
  Object.defineProperty(window,'speechSynthesis',{value:{getVoices:()=>[{name:'English',lang:'en-IN',localService:true}],addEventListener(){},speak(u){window.__spoken.push(u);},cancel(){window.__cancelled++;}},configurable:true});
 });
 const page=await context.newPage();await page.goto(base+'/login');await page.waitForTimeout(600);check(await page.evaluate(()=>!window.__spoken.length),'login is silent');
 await page.goto(base+'/login?guest=1');await page.getByTestId('guide-play-compact').waitFor();await page.waitForTimeout(600);check(await page.evaluate(()=>!window.__spoken.length),'saved on preference does not speak on mount');
 await page.getByTestId('guide-play-compact').click();check(await page.evaluate(()=>window.__spoken.length>0),'explicit Play speaks');
 check(await page.getByTestId('guide-play-compact').getAttribute('aria-label')==='Stop reading','Play becomes Stop');
 await page.getByTestId('guide-play-compact').click();check(await page.getByTestId('guide-play-compact').getAttribute('aria-label')==='Play guidance','Stop resets control');
 await page.getByTestId('guide-play-compact').click();await page.evaluate(()=>{const u=window.__spoken.at(-1);u.onend();});check(await page.getByTestId('guide-play-compact').getAttribute('aria-label')==='Play guidance','completion resets control');
 const count=await page.evaluate(()=>window.__spoken.length);await page.getByRole('link',{name:'Scan',exact:true}).click();await page.waitForTimeout(600);check(await page.evaluate(()=>window.__spoken.length)===count,'route change is silent');
 await page.getByTestId('guide-play-compact').click();const cancellations=await page.evaluate(()=>window.__cancelled);await page.getByRole('link',{name:'Home',exact:true}).click();check(await page.evaluate(()=>window.__cancelled)>cancellations,'route change cancels active speech');
 await page.reload();await page.waitForTimeout(600);check(await page.evaluate(()=>!window.__spoken.length),'reload never resumes speech');await context.close();
}
fs.writeFileSync(`${out}/results.json`,JSON.stringify({base,checks,failures},null,2));await browser.close();process.exitCode=failures?1:0;
