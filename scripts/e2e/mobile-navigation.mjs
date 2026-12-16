// Built frontend with synthetic local auth. Also safe as a read-only guest smoke on staging.
import { createRequire } from 'node:module';
import fs from 'node:fs';
const { chromium, webkit } = createRequire(import.meta.url)('playwright');
const base = process.env.BASE ?? 'http://localhost:3100';
const engine = process.env.BROWSER ?? 'chromium';
const axeSrc = fs.readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'),'utf8');
const browser = await ({ chromium, webkit }[engine]).launch();
let checks = 0;
const ok = (v, name) => { if (!v) throw new Error(name); checks++; console.log('PASS', name); };
const ctx = await browser.newContext({ viewport: { width:390, height:844 }, isMobile:true, hasTouch:true });
await ctx.addInitScript(() => { localStorage.setItem('gram-saathi-lang','en'); localStorage.setItem('gram-saathi-guide','off'); });
const p = await ctx.newPage(), errors=[];
const accessibility = async name => {await p.evaluate(axeSrc);const bad=await p.evaluate(async()=>(await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}})).violations.filter(v=>['serious','critical'].includes(v.impact)).map(v=>v.id));ok(bad.length===0,name+' has no serious/critical accessibility issues: '+bad.join(','));};
p.on('pageerror', e=>errors.push(e.message));
// WebKit upgrades loopback HTTP because of production CSP. Keep all other policies intact.
if(engine==='webkit' && /^http:\/\/(localhost|127\.0\.0\.1)/.test(base)) await p.route('**/*', async route=>{
  if(!route.request().isNavigationRequest()) return route.continue();
  const response=await route.fetch(), headers=response.headers();
  if(headers['content-security-policy']) headers['content-security-policy']=headers['content-security-policy'].replace(/upgrade-insecure-requests;?/g,'');
  await route.fulfill({ response, headers });
});
try {
 await p.goto(base+'/login?guest=1'); await p.getByTestId('phone-tabs').waitFor();
 for(const width of [320,390,430,768]) {
  await p.setViewportSize({width,height:844});
  const tabs=await p.getByTestId('phone-tabs').evaluate(nav=>Array.from(nav.children).map(el=>{
   const b=el.getBoundingClientRect(), i=el.querySelector('svg').getBoundingClientRect(), t=el.querySelector('span').getBoundingClientRect();
   return {x:b.x,w:b.width,h:b.height,iconY:i.y,textY:t.y,bottom:t.bottom,limit:b.bottom};
  }));
  ok(tabs.length===4 && tabs.every(t=>Math.abs(t.w-tabs[0].w)<1 && t.h>=44 && Math.abs(t.iconY-tabs[0].iconY)<1 && Math.abs(t.textY-tabs[0].textY)<1 && t.bottom<=t.limit),'aligned equal tabs at '+width);
  ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'no outer overflow at '+width);
 }
 await p.setViewportSize({width:390,height:844});
 await p.evaluate(async()=>{await document.fonts.ready;await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));scrollTo({top:300,behavior:'instant'});});
 await p.waitForFunction(()=>scrollY===300);
 const before={url:p.url(), y:await p.evaluate(()=>scrollY)};
 await p.getByRole('button',{name:'More',exact:true}).click();
 const more=p.getByTestId('more-sheet'); await more.waitFor();
 ok(await more.getByRole('link',{name:'Office visit checklist',exact:true}).count()===1,'Checklist is available in More');
 await accessibility('More');
 ok(await more.getAttribute('role')==='dialog' && await more.getAttribute('aria-modal')==='true','More opens a modal');
 ok(p.url()===before.url && Math.abs(await p.evaluate(()=>scrollY)-before.y)<2,'More keeps URL and scroll position');
 ok(await more.evaluate(el=>{const b=el.getBoundingClientRect();return getComputedStyle(el).position==='fixed' && b.x>=0 && b.y>=0 && b.right<=innerWidth+1 && b.bottom<=innerHeight+1;}),'More overlays the page entirely inside the viewport');
 if(process.env.SHOT_DIR){fs.mkdirSync(process.env.SHOT_DIR,{recursive:true});await p.screenshot({path:process.env.SHOT_DIR+'/more-'+engine+'.png'});}
 await p.keyboard.press('Escape'); await more.waitFor({state:'hidden'});
 await p.waitForFunction(()=>document.activeElement?.id==='phone-more-trigger');
 ok(await p.locator('#phone-more-trigger').evaluate(el=>el===document.activeElement),'Escape closes and returns focus to More');
 await p.getByRole('button',{name:'More',exact:true}).click();
 await more.getByRole('link',{name:'Record issues',exact:true}).click();
 await p.getByTestId('journey-gate').waitFor(); await more.waitFor({state:'hidden'});
 ok(p.url()===before.url,'locked More link explains prerequisite without navigation');
 await p.getByRole('button',{name:'Stay on this page'}).click();
 await p.getByTestId('journey-gate').waitFor({state:'hidden'});
 await p.waitForFunction(()=>document.activeElement?.id==='phone-more-trigger');
 ok(await p.locator('#phone-more-trigger').evaluate(el=>el===document.activeElement),'gate cancel restores More trigger focus');
 await p.getByRole('button',{name:'More',exact:true}).click();
 await more.getByRole('link',{name:'Home budget',exact:true}).click();
 await more.waitFor({state:'hidden'}); await p.getByRole('heading',{name:'Home budget',exact:true}).waitFor();
 ok(true,'available More tool navigates and closes popup');
 await p.getByTestId('menu-toggle').click();
 const menu=p.getByTestId('menu-sheet'); await menu.waitFor();
 await accessibility('Menu');
 ok(await menu.getAttribute('aria-modal')==='true','Menu opens a modal');
 ok(await menu.evaluate(el=>{const b=el.getBoundingClientRect();return b.x>=0 && b.y>=0 && b.right<=innerWidth+1 && b.bottom<=innerHeight+1;}),'Menu stays inside the viewport');
 for(let n=0;n<12;n++) await p.keyboard.press('Tab');
 ok(await menu.evaluate(el=>el.contains(document.activeElement)),'keyboard focus stays inside the popup');
 if(process.env.SHOT_DIR)await p.screenshot({path:process.env.SHOT_DIR+'/menu-'+engine+'.png'});
 await p.mouse.click(8,8); await menu.waitFor({state:'hidden'});
 await p.waitForFunction(()=>document.activeElement?.getAttribute('data-testid')==='menu-toggle');
 ok(await p.getByTestId('menu-toggle').evaluate(el=>el===document.activeElement),'backdrop closes Menu and restores focus');
 await p.getByTestId('menu-toggle').click();
 await menu.getByLabel('Interface language').selectOption('hi');
 ok(await menu.getByRole('heading',{name:'सेटिंग और खाता'}).isVisible(),'language switch updates open Menu');
 await menu.getByRole('button',{name:'बंद करें',exact:true}).click(); await menu.waitFor({state:'hidden'});
 ok(await p.getByRole('button',{name:'और',exact:true}).isVisible(),'Hindi navigation remains usable');
 await p.getByRole('button',{name:'और',exact:true}).click();
 await p.setViewportSize({width:1440,height:1000}); await more.waitFor({state:'hidden'});
 ok(await p.getByTestId('phone-tabs').isHidden() && await p.getByLabel('Interface language').isVisible(),'desktop resize closes sheet and restores settings');
 await p.setViewportSize({width:390,height:844});
 await p.emulateMedia({reducedMotion:'reduce'});
 await p.getByTestId('menu-toggle').click(); await menu.waitFor();
 ok(await menu.evaluate(el=>getComputedStyle(el).animationName==='none'),'reduced motion popup has no animation');
 await menu.getByRole('button',{name:'बंद करें',exact:true}).click(); await menu.waitFor({state:'hidden'});
 await p.getByTestId('workspace-ask').click();
 await p.getByTestId('sahayak-window').waitFor();
 ok(await p.getByTestId('sahayak-window').evaluate(el=>{const b=el.getBoundingClientRect();return b.y>=0&&b.bottom<=innerHeight+1;}),'header Ask opens Sahayak inside visible screen');
 await p.getByTestId('sahayak-window').getByRole('button',{name:'Close',exact:true}).click();
 ok(await p.getByTestId('ask-button').isHidden(),'no floating Ask covers the current step');
 ok(errors.length===0,'no browser errors');
 console.log(`ALL PASSED: ${checks} (${engine})`);
} finally { await browser.close(); }
