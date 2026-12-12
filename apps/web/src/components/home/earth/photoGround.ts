// The photo and vectors use the same 1200×675 coordinate system. These are illustrative
// visual overlays, not georeferenced cadastral geometry or demarcated shares.
export const PHOTO_WIDTH = 1200, PHOTO_HEIGHT = 675;
export const PLOT = { left: 594, top: 198, right: 845, bottom: 335 };
const clamp=(x:number,a=0,b=1)=>Math.max(a,Math.min(b,x));
const lerp=(a:number,b:number,t:number)=>a+(b-a)*t;
export const smooth=(a:number,b:number,x:number)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
export type Rect = {left:number;top:number;width:number;height:number};
export type PhotoLayout = { scale:number;x:number;y:number;labelX:number;labelY:number;plot:Rect;fits:boolean };
/** Fit the whole sample parcel and its stage label into the layout's measured empty slot. */
export function computePhotoLayout(width:number,height:number,slot:Rect):PhotoLayout{
  const cover=Math.max(width/PHOTO_WIDTH,height/PHOTO_HEIGHT);
  const narrow=width<=1000,pad=narrow?10:16,labelRoom=48;
  const left=slot.left+pad,right=slot.left+slot.width-pad,top=slot.top+labelRoom,bottom=slot.top+slot.height-pad;
  const pw=PLOT.right-PLOT.left,ph=PLOT.bottom-PLOT.top;
  const fit=Math.min((right-left)/pw,(bottom-top)/ph);
  const fits=fit>0;
  const scale=Math.max(.05,Math.min(cover*(narrow?1.07:1.38),fit));
  const cx=(left+right)/2,cy=(top+bottom)/2;
  const x=cx-(PLOT.left+PLOT.right)/2*scale,y=cy-(PLOT.top+PLOT.bottom)/2*scale;
  return {scale,x,y,labelX:cx,labelY:y+PLOT.top*scale,plot:{left:x+PLOT.left*scale,top:y+PLOT.top*scale,width:pw*scale,height:ph*scale},fits};
}

/** Keep the background and vectors in lockstep; reserve room for both desktop cards or the phone steps. */
export function createPhotoGround(layer:HTMLDivElement,slot:HTMLDivElement,canvas:HTMLCanvasElement){
  const map=layer.querySelector<HTMLElement>(".photo-map")!,label=layer.querySelector<HTMLElement>(".parcel-tag")!;
  let lastC=0,lastP=0;
  const paint=(c:number,p:number)=>{
    lastC=c;lastP=p;
    const opacity=smooth(2.64,2.93,c);
    layer.style.opacity=String(opacity);canvas.style.opacity=String(1-opacity);
    if(opacity<=.001)return;
    const w=innerWidth,h=innerHeight,r=slot.getBoundingClientRect();
    const cover=Math.max(w/PHOTO_WIDTH,h/PHOTO_HEIGHT);
    const fit=computePhotoLayout(w,h,{left:r.left,top:r.top,width:r.width,height:r.height});
    const entering=smooth(2.84,2.99,c),leaving=smooth(3.95,4.5,c),pull=entering*(1-leaving);
    const scale=lerp(cover,fit.scale,pull);
    const x=lerp((w-PHOTO_WIDTH*cover)/2,fit.x,pull),y=lerp((h-PHOTO_HEIGHT*cover)/2,fit.y,pull);
    map.style.transform=`translate(${x}px,${y}px) scale(${scale})`;
    // If the photo has to shift to keep a short viewport clear, feather only the
    // exposed image edge into its own cover-photo backdrop. Never move the vectors independently.
    map.style.setProperty("--fade-top",y>0?"9%":"0%");
    map.style.setProperty("--fade-bottom",y+PHOTO_HEIGHT*scale<h?"91%":"100%");
    map.style.setProperty("--fade-left",x>0?"6%":"0%");
    map.style.setProperty("--fade-right",x+PHOTO_WIDTH*scale<w?"94%":"100%");
    const on=fit.fits&&c>=3.0&&c<4.03&&pull>.999;
    const trace=on?smooth(.005,.12,p):0;
    layer.style.setProperty("--trace",String(trace));
    layer.style.setProperty("--outline-offset",String(1-trace));
    layer.style.setProperty("--split",String(on?smooth(.265,.39,p):0));
    layer.style.setProperty("--issue",String(on?smooth(.46,.56,p):0));
    layer.style.setProperty("--next",String(on?smooth(.72,.80,p):0));
    label.style.opacity=String(trace);label.style.left=`${fit.labelX}px`;label.style.top=`${fit.labelY}px`;
  };
  const ro=new ResizeObserver(()=>paint(lastC,lastP));ro.observe(slot);
  return {paint,stop:()=>ro.disconnect()};
}
