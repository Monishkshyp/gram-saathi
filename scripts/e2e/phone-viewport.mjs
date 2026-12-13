// Reproduce iOS browser-chrome/keyboard viewport changes independently of the layout viewport.
// The synthetic viewport is test-only. No account writes or AI calls.
import { createRequire } from 'node:module';
import fs from 'node:fs';
const {chromium,webkit}=createRequire(import.meta.url)('playwright');
const base=process.env.BASE??'http://localhost:3100',name=process.env.BROWSER??'chromium';
const browser=await ({chromium,webkit}[name]).launch();let count=0;
const check=(value,text)=>{if(!value)throw Error(text);count++;console.log('PASS',text);};
const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
await ctx.addInitScript(()=>{
 localStorage.setItem('gram-saathi-lang','en');localStorage.setItem('gram-saathi-guide','off');
 const native=window.visualViewport, test=new EventTarget();let height=null,top=0;
 Object.defineProperties(test,{height:{get:()=>height??native?.height??innerHeight},offsetTop:{get:()=>top}});
 window.__setVisibleViewport=(h,t=0)=>{height=h;top=t;test.dispatchEvent(new Event('resize'));};
 window.addEventListener('resize',()=>test.dispatchEvent(new Event('resize')));
 Object.defineProperty(window,'visualViewport',{configurable:true,value:test});
});
const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
const allowLoopback=async p=>{if(name==='webkit'&&/^http:\/\/(localhost|127\.0\.0\.1)/.test(base))await p.route('**/*',async route=>{
 if(!route.request().isNavigationRequest())return route.continue();
 const response=await route.fetch(),headers=response.headers();
 if(headers['content-security-policy'])headers['content-security-policy']=headers['content-security-policy'].replace(/upgrade-insecure-requests;?/g,'');
 await route.fulfill({response,headers});
});};
await allowLoopback(p);
const inside=async locator=>locator.evaluate(el=>{const b=el.getBoundingClientRect(),v=visualViewport;return b.x>=0&&b.right<=innerWidth+1&&b.top>=v.offsetTop-1&&b.bottom<=v.offsetTop+v.height+1;});
const snap=async id=>{if(process.env.SHOT_DIR){fs.mkdirSync(process.env.SHOT_DIR,{recursive:true});await p.screenshot({path:`${process.env.SHOT_DIR}/${name}-${id}.png`});}};
try{
 await p.goto(base+'/login?guest=1');await p.getByTestId('land-journey').waitFor();await p.evaluate(()=>document.fonts.ready);
 for(const [width,height] of [[320,568],[390,844],[430,932],[844,390]]){
  await p.setViewportSize({width,height});await p.evaluate(()=>window.__setVisibleViewport(null));
  await p.waitForFunction(()=>parseFloat(document.documentElement.style.getPropertyValue('--workspace-vheight'))===visualViewport.height);
  for(const top of [0,600,0]){
   await p.evaluate(top=>scrollTo({top,behavior:'instant'}),top);
   check(await inside(p.getByTestId('phone-tabs')),`${width}x${height}: entire dock visible at scroll ${top}`);
  }
  await p.getByRole('button',{name:'More',exact:true}).click();const more=p.getByTestId('more-sheet');await more.waitFor();
  check(await inside(more),`${width}x${height}: More window fits`);
  check(await inside(more.getByRole('button',{name:'Done',exact:true})),`${width}x${height}: Done stays visible`);
  await more.getByTestId('mobile-panel-scroll').evaluate(el=>el.scrollTop=el.scrollHeight);
  check(await inside(more.getByRole('link',{name:'Family agreement & download',exact:true})),`${width}x${height}: final tool reachable`);
  await more.getByRole('button',{name:'Done',exact:true}).click();await more.waitFor({state:'hidden'});
 }
 await p.setViewportSize({width:390,height:844});
 for(const [height,top] of [[500,0],[480,160],[700,0]]){
  await p.evaluate(([h,t])=>window.__setVisibleViewport(h,t),[height,top]);
  await p.waitForFunction(h=>parseFloat(document.documentElement.style.getPropertyValue('--workspace-vheight'))===h,height);
  check(await inside(p.getByTestId('phone-tabs')),`visible viewport ${height}+${top}: dock not clipped`);
  await p.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
  await p.getByTestId('menu-toggle').click();const menu=p.getByTestId('menu-sheet');await menu.waitFor();
  check(await inside(menu),`visible viewport ${height}+${top}: Menu fits`);
  check(await inside(menu.getByRole('button',{name:'Close',exact:true}))&&await inside(menu.getByRole('button',{name:'Done',exact:true})),`visible viewport ${height}+${top}: both dismiss controls visible`);
  await menu.getByTestId('mobile-panel-scroll').evaluate(el=>el.scrollTop=el.scrollHeight);
  check(await inside(menu.getByRole('button',{name:'Log out',exact:true})),`visible viewport ${height}+${top}: Log out is reachable`);
  await p.evaluate(([h,t])=>window.__setVisibleViewport(h-60,t),[height,top]);
  await p.waitForFunction(h=>parseFloat(document.documentElement.style.getPropertyValue('--workspace-vheight'))===h,height-60);
  check(await inside(menu)&&await inside(menu.getByRole('button',{name:'Done',exact:true})),`visible viewport ${height}+${top}: open Menu adapts to resize`);
  await p.evaluate(([h,t])=>window.__setVisibleViewport(h,t),[height,top]);
  await p.waitForFunction(h=>parseFloat(document.documentElement.style.getPropertyValue('--workspace-vheight'))===h,height);
  await snap(`menu-visible-${height}-${top}`);
  await menu.getByRole('button',{name:'Done',exact:true}).click();await menu.waitFor({state:'hidden'});
  await p.getByRole('button',{name:'More',exact:true}).click();const more=p.getByTestId('more-sheet');await more.waitFor();
  await more.getByRole('link',{name:'Record issues',exact:true}).click();const gate=p.getByTestId('journey-gate');await gate.waitFor();
  check(await inside(gate),`visible viewport ${height}+${top}: prerequisite popup fits`);
  await p.getByRole('button',{name:'Stay on this page'}).click();await gate.waitFor({state:'hidden'});
 }
 await p.evaluate(()=>window.__setVisibleViewport(null));
 await p.waitForFunction(()=>parseFloat(document.documentElement.style.getPropertyValue('--workspace-vheight'))===visualViewport.height);
 await snap('floating-dock');
 check(await p.getByTestId('phone-tabs').evaluate(el=>el.parentElement.parentElement===document.body),'dock is outside page stacking/transform containers');
 const resized=await ctx.newPage();await resized.setViewportSize({width:1440,height:900});await allowLoopback(resized);
 await resized.addInitScript(()=>{
  const original=window.matchMedia.bind(window);
  window.matchMedia=query=>{const m=original(query),add=m.addEventListener.bind(m);m.addEventListener=(type,fn)=>add(type,event=>setTimeout(()=>fn(event),1000));return m;};
 });
 await resized.goto(base+'/login?guest=1');await resized.getByTestId('land-journey').waitFor();
 await resized.setViewportSize({width:320,height:900});
 check(await resized.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'desktop controls cannot overflow while breakpoint handling is delayed');
 check(await inside(resized.getByTestId('phone-tabs')),'dock is visible before React processes the breakpoint');
 await resized.close();
 check(errors.length===0,'no runtime errors');console.log(`ALL ${count} VISIBLE VIEWPORT CHECKS PASSED (${name})`);
}finally{await browser.close();}
