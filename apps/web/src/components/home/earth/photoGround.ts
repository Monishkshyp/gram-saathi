// The photo and vectors use the same 1200×675 coordinate system. These are illustrative
// visual overlays, not georeferenced cadastral geometry or demarcated shares.
export const PHOTO_WIDTH = 1200, PHOTO_HEIGHT = 675;
export const PLOT = { left: 594, top: 198, right: 845, bottom: 335 };
const clamp=(x:number,a=0,b=1)=>Math.max(a,Math.min(b,x));
const lerp=(a:number,b:number,t:number)=>a+(b-a)*t;
export const smooth=(a:number,b:number,x:number)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
/** Source-over: incoming layer fades over an opaque outgoing scene. Shared by
 * normal, reduced-motion and WebGL-fallback paths, independent of frame rate. */
export const photoBlend = (chapter:number) => smooth(2.55,3,chapter);
export type Rect = {left:number;top:number;width:number;height:number};
export type PhotoLayout = { scale:number;x:number;y:number;labelX:number;labelY:number;plot:Rect;fits:boolean };
/** Fit the whole sample parcel and its stage label into the layout's measured empty slot. */
export function computePhotoLayout(width:number,height:number,slot:Rect,labelHeight=34):PhotoLayout{
  const cover=Math.max(width/PHOTO_WIDTH,height/PHOTO_HEIGHT);
  const narrow=width<=1000,pad=narrow?10:16,labelRoom=Math.max(48,labelHeight+14);
  const left=slot.left+pad,right=slot.left+slot.width-pad,top=slot.top+labelRoom,bottom=slot.top+slot.height-pad;
  const pw=PLOT.right-PLOT.left,ph=PLOT.bottom-PLOT.top;
  const fit=Math.min((right-left)/pw,(bottom-top)/ph);
  const fits=fit>0;
  const scale=fits?Math.min(cover*(narrow?1.07:1.38),fit):cover;
  const cx=(left+right)/2,cy=(top+bottom)/2;
  const x=cx-(PLOT.left+PLOT.right)/2*scale,y=cy-(PLOT.top+PLOT.bottom)/2*scale;
  return {scale,x,y,labelX:cx,labelY:y+PLOT.top*scale,plot:{left:x+PLOT.left*scale,top:y+PLOT.top*scale,width:pw*scale,height:ph*scale},fits};
}

/** Keep the background and vectors in lockstep; reserve room for both desktop cards or the phone steps. */
export function createPhotoGround(layer:HTMLDivElement,slot:HTMLDivElement,canvas:HTMLCanvasElement){
  const map=layer.querySelector<HTMLElement>(".photo-map")!,label=layer.querySelector<HTMLElement>(".parcel-tag")!;
  const image=layer.querySelector<HTMLImageElement>(".photo-map img")!;
  let loadedAt=image.complete && image.naturalWidth>0 ? -Infinity : Infinity;
  let lastC=0,lastP=0,readyFrame=0,stopped=false;
  const motion=matchMedia("(prefers-reduced-motion: reduce)");
  const paint=(c:number,p:number)=>{
    lastC=c;lastP=p;
    const ready=loadedAt===Infinity?0:motion.matches?1:clamp((performance.now()-loadedAt)/300);
    const opacity=photoBlend(c)*ready;
    if(ready>0 && ready<1 && !readyFrame) readyFrame=requestAnimationFrame(()=>{readyFrame=0;if(!stopped)paint(lastC,lastP);});
    layer.style.opacity=String(opacity);
    // Keep the outgoing Earth opaque underneath the incoming image: fading both
    // against black creates a dark dip halfway through a source-over crossfade.
    canvas.style.opacity="1";
    if(opacity<=.001)return;
    const w=layer.clientWidth,h=layer.clientHeight,r=slot.getBoundingClientRect();
    const stick=slot.closest<HTMLElement>(".stick");
    // Frame to the sticky scene's final position even while it is still entering.
    // Otherwise the photo starts below the viewport, then slides behind the cards.
    const anchor=stick && getComputedStyle(stick).position === "sticky" ? stick.getBoundingClientRect().top : 0;
    const cover=Math.max(w/PHOTO_WIDTH,h/PHOTO_HEIGHT);
    const fit=computePhotoLayout(w,h,{left:r.left,top:r.top-anchor,width:r.width,height:r.height},label.getBoundingClientRect().height);
    // The incoming photograph is already framed before it becomes visible.
    // Do not slide it into its safe zone after the crossfade has completed.
    const pull=1;
    const scale=lerp(cover,fit.scale,pull);
    const x=lerp((w-PHOTO_WIDTH*cover)/2,fit.x,pull),y=lerp((h-PHOTO_HEIGHT*cover)/2,fit.y,pull);
    map.style.transform=`translate(${x}px,${y}px) scale(${scale})`;
    // If the photo has to shift to keep a short viewport clear, feather only the
    // exposed image edge into its own cover-photo backdrop. Never move the vectors independently.
    map.style.setProperty("--fade-top",y>0?"9%":"0%");
    map.style.setProperty("--fade-bottom",y+PHOTO_HEIGHT*scale<h?"91%":"100%");
    map.style.setProperty("--fade-left",x>0?"6%":"0%");
    map.style.setProperty("--fade-right",x+PHOTO_WIDTH*scale<w?"94%":"100%");
    const on=fit.fits&&c>=3.0&&c<4.03;
    const trace=on?smooth(.005,.12,p):0;
    layer.style.setProperty("--trace",String(trace));
    layer.style.setProperty("--outline-offset",String(1-trace));
    layer.style.setProperty("--split",String(on?smooth(.265,.39,p):0));
    layer.style.setProperty("--issue",String(on?smooth(.46,.56,p):0));
    layer.style.setProperty("--next",String(on?smooth(.72,.80,p):0));
    label.style.opacity=String(trace);label.style.left=`${fit.labelX}px`;label.style.top=`${fit.labelY}px`;
  };
  const onLoad=()=>{loadedAt=performance.now();paint(lastC,lastP);};
  image.addEventListener("load",onLoad);
  const ro=new ResizeObserver(()=>paint(lastC,lastP));ro.observe(slot);
  return {paint,stop:()=>{stopped=true;cancelAnimationFrame(readyFrame);image.removeEventListener("load",onLoad);ro.disconnect();}};
}
