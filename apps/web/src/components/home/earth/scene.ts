import { FRAGMENT } from "./shader";

// The original scroll-driven camera path; only imagery, lighting, and the mobile orbital framing change.
type V3 = [number, number, number];
const sub = (a: V3, b: V3): V3 => [a[0]-b[0], a[1]-b[1], a[2]-b[2]];
const add = (a: V3, b: V3): V3 => [a[0]+b[0], a[1]+b[1], a[2]+b[2]];
const mul = (a: V3, s: number): V3 => [a[0]*s,a[1]*s,a[2]*s];
const dot = (a: V3,b: V3) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross = (a: V3,b: V3): V3 => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm = (a: V3): V3 => mul(a,1/(Math.hypot(...a)||1));
const ss = (a: number,b: number,x: number) => {const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);};
const lerp=(a:number,b:number,t:number)=>a+(b-a)*t;
const TAN=Math.tan(20*Math.PI/180),RE=6371,D2R=Math.PI/180;
const GK=[[0,21,80,17500,0,.34,0],[.9,21,80,16000,0,.34,0],[1.45,23,80.5,4300,6,.32,0],[1.95,25.5,78,3400,10,.32,0],[2.35,29.1,76.3,1150,18,.3,0],[2.7,29.2,76.3,620,26,.26,0]];
function keys(c:number){let i=0;while(i<GK.length-2&&c>GK[i+1]![0]!)i++;const a=GK[i]!,b=GK[i+1]!,t=ss(a[0]!,b[0]!,c);return a.map((v,k)=>lerp(v,b[k]!,t));}
function surf(lat:number,lon:number):V3{const a=lat*D2R,b=lon*D2R;return [Math.cos(a)*Math.sin(b),Math.sin(a),Math.cos(a)*Math.cos(b)];}
function camera(k:number[],asp:number,narrow:boolean){
  const [,lat,lon,baseAlt,tilt,ox0,oy0]=k as [number,number,number,number,number,number,number];
  const alt=narrow?baseAlt*(1+1.65*ss(9000,16000,baseAlt)):baseAlt;
  const N=surf(lat,lon),a=lat*D2R,b=lon*D2R,Nth:V3=[-Math.sin(a)*Math.sin(b),Math.cos(a),-Math.sin(a)*Math.cos(b)];
  const T=mul(N,RE),tl=tilt*D2R,L=alt/Math.max(.2,Math.cos(tl));
  const pos=add(T,mul(add(mul(N,Math.cos(tl)),mul(Nth,-Math.sin(tl))),L));
  let F=norm(sub(T,pos)),R=norm(cross(F,Nth)),U=cross(R,F);
  const ox=narrow?0:ox0,oy=narrow?lerp(.32,lerp(.48,.30,ss(22000,38000,alt)),ss(700,1300,alt)):oy0;
  F=norm(sub(sub(F,mul(R,ox*TAN*asp)),mul(U,oy*TAN)));
  R=norm(cross(F,Nth));U=cross(R,F);
  return {pos,F,R,U};
}

export interface SceneHooks {
  chapter():number;
  onLoad(text:string):void;
  base:string;
}

/** WebGL Earth renderer. Returns null if unavailable, leaving the HTML story and photograph usable. */
export function startEarth(cv:HTMLCanvasElement,hooks:SceneHooks):(()=>void)|null{
  const gl=cv.getContext("webgl2",{antialias:false,alpha:false});
  if(!gl)return null;
  const motion=matchMedia("(prefers-reduced-motion: reduce)");
  const make=(t:number,s:string)=>{const x=gl.createShader(t)!;gl.shaderSource(x,s);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(x)??"shader");return x;};
  const program=gl.createProgram()!;
  try{
    gl.attachShader(program,make(gl.VERTEX_SHADER,"#version 300 es\nin vec2 a;void main(){gl_Position=vec4(a,0.,1.);}"));
    gl.attachShader(program,make(gl.FRAGMENT_SHADER,FRAGMENT));gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program)??"program");
  }catch{gl.deleteProgram(program);return null;}
  gl.useProgram(program);
  const buffer=gl.createBuffer()!;gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  const al=gl.getAttribLocation(program,"a");gl.enableVertexAttribArray(al);gl.vertexAttribPointer(al,2,gl.FLOAT,false,0,0);
  const U:Record<string,WebGLUniformLocation|null>={};
  for(const k of ["uRes","uTan","uCloud","uIndia","uWork","uHar","uAlt","uSpin","uDetail","gPos","gR","gU","gF","uSun","tDay","tCloud","tOv","tRegion"])U[k]=gl.getUniformLocation(program,k);
  const mobile=innerWidth<820||gl.getParameter(gl.MAX_TEXTURE_SIZE)<8192;
  const TEX:[string,string][]=[
    ["tDay",mobile?"earth-day-mobile.webp":"earth-day-8k.webp"],["tCloud","earth-clouds.jpg"],
    ["tOv","india-overlay.png"],["tRegion",mobile?"india-detail-mobile.webp":"india-detail-4k.webp"]
  ];
  const aniso=gl.getExtension("EXT_texture_filter_anisotropic"),loaded=[false,false,false,false];
  const texs=TEX.map(([name],i)=>{const t=gl.createTexture()!;gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([0,0,0,255]));gl.uniform1i(U[name]??null,i);return t;});
  const ctrl=new AbortController();let stopped=false,got=0,total=0;
  async function load(i:number,filename=TEX[i]![1]){
    const res=await fetch(hooks.base+filename,{signal:ctrl.signal});
    if(!res.ok||!res.body)throw Error("texture");
    total+=Number(res.headers.get("content-length"))||0;
    const rd=res.body.getReader(),parts:Uint8Array[]=[];
    for(;;){const {done,value}=await rd.read();if(done)break;parts.push(value);got+=value.length;if(!loaded[0])hooks.onLoad(`${(got/1048576).toFixed(1)}${total?` / ${(total/1048576).toFixed(1)}`:""} MB`);}
    const bmp=await createImageBitmap(new Blob(parts as BlobPart[]),{imageOrientation:"none",premultiplyAlpha:"none",colorSpaceConversion:"none"});
    if(stopped){bmp.close();return;}
    gl!.activeTexture(gl!.TEXTURE0+i);gl!.bindTexture(gl!.TEXTURE_2D,texs[i]!);gl!.pixelStorei(gl!.UNPACK_FLIP_Y_WEBGL,false);
    gl!.texImage2D(gl!.TEXTURE_2D,0,gl!.RGBA,gl!.RGBA,gl!.UNSIGNED_BYTE,bmp);bmp.close();
    if(gl!.getError()!==gl!.NO_ERROR)throw Error("texture upload");
    gl!.generateMipmap(gl!.TEXTURE_2D);
    gl!.texParameteri(gl!.TEXTURE_2D,gl!.TEXTURE_MIN_FILTER,gl!.LINEAR_MIPMAP_LINEAR);gl!.texParameteri(gl!.TEXTURE_2D,gl!.TEXTURE_MAG_FILTER,gl!.LINEAR);
    gl!.texParameteri(gl!.TEXTURE_2D,gl!.TEXTURE_WRAP_S,i<2?gl!.REPEAT:gl!.CLAMP_TO_EDGE);gl!.texParameteri(gl!.TEXTURE_2D,gl!.TEXTURE_WRAP_T,gl!.CLAMP_TO_EDGE);
    if(aniso)gl!.texParameterf(gl!.TEXTURE_2D,aniso.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(8,gl!.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    loaded[i]=true;wake();
  }
  // The globe appears as soon as its day texture arrives; optional layers never take down the homepage.
  const optional=(i:number)=>load(i).catch(()=>{});
  void (async()=>{try{await load(0);}catch{try{await load(0,"earth-day.jpg");}catch{if(!stopped)hooks.onLoad("error");}}
    if(!stopped){void optional(1);void optional(2);void optional(3);}
  })();
  let W=0,H=0,running=false,raf=0,announcedReady=false;
  const sun=norm(surf(23,45));
  function frame(now:number){
    if(stopped)return;
    const reduce=motion.matches;
    // The DOM scrolls immediately: the camera uses that same position.
    const c=hooks.chapter();
    if(c<2.98&&W>0&&H>0&&loaded[0]){
      const gk=keys(reduce?0:Math.min(c,2.7)),g=camera(gk,W/H,W<820);
      const u=(name:string,v:number)=>gl!.uniform1f(U[name]??null,v);
      gl!.uniform2f(U.uRes??null,cv.width,cv.height);u("uTan",TAN);
      gl!.uniform3fv(U.gPos??null,g.pos);gl!.uniform3fv(U.gR??null,g.R);gl!.uniform3fv(U.gU??null,g.U);gl!.uniform3fv(U.gF??null,g.F);gl!.uniform3fv(U.uSun??null,sun);
      u("uSpin",reduce?0:Math.sin(now*.000055)*.032*(1-ss(.35,.95,c)));u("uAlt",gk[3]!);
      u("uIndia",loaded[2]?ss(.55,1.15,c):0);u("uWork",loaded[2]?ss(1.25,1.6,c):0);u("uHar",loaded[2]?ss(1.85,2.15,c):0);
      u("uCloud",loaded[1]?1-.87*ss(.9,1.9,c):0);u("uDetail",loaded[3]?ss(1.75,2.35,c):0);
      gl!.drawArrays(gl!.TRIANGLES,0,3);
      if(!announcedReady){announcedReady=true;hooks.onLoad("");}
    }
    if(!reduce&&c<.75&&!document.hidden)raf=requestAnimationFrame(frame);else running=false;
  }
  function wake(){if(!running&&!stopped){running=true;raf=requestAnimationFrame(frame);}}
  function resize(){const dpr=Math.min(devicePixelRatio||1,innerWidth<820?1.5:1.75);const rect=cv.getBoundingClientRect();W=rect.width;H=rect.height;cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr);gl!.viewport(0,0,cv.width,cv.height);wake();}
  const ro=new ResizeObserver(resize);ro.observe(cv);
  visualViewport?.addEventListener("resize",resize);
  motion.addEventListener("change",wake);addEventListener("scroll",wake,{passive:true});document.addEventListener("visibilitychange",wake);resize();
  return()=>{stopped=true;motion.removeEventListener("change",wake);ctrl.abort();cancelAnimationFrame(raf);ro.disconnect();visualViewport?.removeEventListener("resize",resize);removeEventListener("scroll",wake);document.removeEventListener("visibilitychange",wake);for(const t of texs)gl.deleteTexture(t);gl.deleteBuffer(buffer);gl.deleteProgram(program);};
}
