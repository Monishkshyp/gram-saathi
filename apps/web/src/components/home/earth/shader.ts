/** Fragment shader: the Earth (NASA imagery + India boundaries) and the illustrated Haryana fields, drawn on one full-screen triangle. */
export const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 uRes;uniform float uSpin,uTan,uMode,uVeil,uIndia,uWork,uHar,uCloud,uAlt,uDim,uTrace,uSplit,uIssue,uFix,uReady;
uniform vec3 gPos,gR,gU,gF,uSun,pPos,pR,pU,pF;
uniform sampler2D tDay,tNight,tWater,tCloud,tOv;
out vec4 o;
const float PI=3.14159265,RE=6371.;
const vec3 MUS=vec3(.95,.76,.12),ATM=vec3(.33,.57,1.);
float h(vec2 p){p=fract(p*vec2(233.34,851.73));p+=dot(p,p+23.45);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*n(p);p=p*2.03+11.7;a*=.5;}return s;}
float ln(float d,float w,float px){return clamp((w-d)/px+.5,0.,1.)*min(1.,2.*w/px);}
vec3 globe(vec2 uv){
  vec3 rd=normalize(gF+uv.x*uTan*(uRes.x/uRes.y)*gR+uv.y*uTan*gU),ro=gPos;
  float b=dot(ro,rd),c=dot(ro,ro)-RE*RE,disc=b*b-c,hit=step(0.,disc)*step(b,0.);
  float t=-b-sqrt(max(disc,0.));
  vec3 N=normalize(ro+rd*max(t,0.));
  float lat=asin(clamp(N.y,-1.,1.)),lon=atan(N.x,N.z)-uSpin;lon=lon-2.*PI*floor((lon+PI)/(2.*PI));
  float u=(lon+PI)/(2.*PI),v=(PI*.5-lat)/PI,u2=fract(u+.5);
  float ux=abs(dFdx(u))<abs(dFdx(u2))?dFdx(u):dFdx(u2),uy=abs(dFdy(u))<abs(dFdy(u2))?dFdy(u):dFdy(u2);
  vec2 gx=vec2(ux,dFdx(v)),gy=vec2(uy,dFdy(v)),tc=vec2(u,v);
  vec3 day=textureGrad(tDay,tc,gx,gy).rgb;
  float night=textureGrad(tNight,tc,gx,gy).r,water=textureGrad(tWater,tc,gx,gy).r,cloud=textureGrad(tCloud,tc,gx,gy).r;
  float latD=lat*180./PI,lonD=lon*180./PI;
  vec2 oc=vec2((lonD-66.)/34.,(38.5-latD)/34.);
  float inb=step(0.,oc.x)*step(oc.x,1.)*step(0.,oc.y)*step(oc.y,1.);
  vec3 ov=textureGrad(tOv,oc,gx*360./34.,gy*360./34.).rgb*inb;
  float ndl=dot(N,uSun),lit=smoothstep(-.12,.35,ndl);
  float land=1.-smoothstep(.3,.7,water);
  // farmland mottling once we are low over the plains
  day=mix(day,day*vec3(1.05,1.02,.92),.3);
  vec3 col=day*(.06+1.05*lit);
  vec3 hv=normalize(uSun-rd);
  col+=vec3(1.,.95,.85)*pow(max(dot(N,hv),0.),260.)*(1.-land)*lit*.3;
  col+=vec3(1.,.72,.38)*night*night*1.6*(1.-smoothstep(-.25,.08,ndl));
  float india=smoothstep(.15,.22,ov.b),work=smoothstep(.45,.65,ov.b),har=smoothstep(.85,.95,ov.b);
  float cl=cloud*uCloud*smoothstep(1800.,5000.,uAlt)*(1.-.8*india*inb);
  col=mix(col,vec3(.95)*(.04+.96*lit),cl*.88);
  col=mix(col,col*1.12+vec3(.015),india*uIndia*.6);
  col=mix(col,MUS*(.25+.75*lit),work*(1.-har)*uWork*.28);
  col=mix(col,MUS*(.35+.65*lit),har*uHar*.24);
  col=mix(col,vec3(.97,.9,.7),ov.r*uIndia*.38);
  col=mix(col,vec3(1.,.93,.72),ov.g*uIndia);
  float fr=pow(1.-max(dot(N,-rd),0.),3.);
  col=mix(col,ATM*(.1+lit),fr*.55);
  col=mix(col,vec3(.62,.72,.86)*(.3+lit*.7),smoothstep(800.,0.,uAlt)*.18);
  // space, stars and the glow of the atmosphere
  vec2 sc=vec2(atan(rd.z,rd.x),asin(rd.y))*260.;
  float star=step(.9975,h(floor(sc)))*smoothstep(.45,.0,length(fract(sc)-.5))*smoothstep(3000.,9000.,uAlt);
  vec3 space=vec3(.006,.01,.022)+vec3(.8,.85,1.)*star;
  float dmin=sqrt(max(dot(ro,ro)-b*b,0.));
  vec3 cp=normalize(ro+rd*(-b));
  float glow=exp(-max(dmin-RE,0.)/(RE*.018))*step(b,0.)*(.2+.8*smoothstep(-.3,.4,dot(cp,uSun)));
  space+=ATM*glow*.9;
  return mix(space,col,hit);
}
vec3 crop(float c,vec2 p,float ax,float px){
  vec3 col;float rows=0.;float rc=ax>.5?p.x:p.y;
  if(c<.38){col=vec3(.36,.45,.25);rows=.9;}
  else if(c<.52){col=vec3(.66,.6,.28)*(.9+.2*n(p/1.6));}
  else if(c<.68){col=vec3(.47,.4,.32);rows=1.7;}
  else if(c<.82){col=vec3(.29,.37,.22);rows=1.3;}
  else col=vec3(.6,.55,.45);
  col*=.92+.16*h(vec2(c*13.,c*3.));
  if(rows>0.){float s=.5+.5*sin(rc*6.2832/rows);col*=mix(1.,.86+.14*s,clamp(1.-px/(rows*.5),0.,1.));}
  return col;
}
vec3 ground(vec2 uv){
  vec3 rd=normalize(pF+uv.x*uTan*(uRes.x/uRes.y)*pR+uv.y*uTan*pU);
  vec3 haze=vec3(.66,.71,.76);
  if(rd.y>-.001)return haze;
  float t=-pPos.y/rd.y;vec2 p=(pPos+rd*t).xz;
  float px=t*(2.*uTan/uRes.y)/max(-rd.y,.15);
  vec2 mid=floor(p/330.),mf=p-mid*330.,kid=floor(mf/66.),kf=mf-kid*66.,key=mid*5.+kid;
  bool tm=mid==vec2(0),tk=tm&&kid==vec2(2);
  float c=h(key+.37),sub=h(key+5.1),ax=step(.5,h(key+9.3));
  float ns=tk?1.:(sub>.55?floor(2.+sub*2.6):1.),along=ax>.5?kf.x:kf.y,sw=66./ns,si=floor(along/sw);
  float sedge=sw*.5-abs(along-(si+.5)*sw);
  float cs=tk?.2:(ns>1.?h(key+si*3.7+.11):c);
  vec3 col=crop(cs,p,ax,px)*(.86+.28*fbm(p/38.));
  col*=.9+.2*fbm(p/900.+3.);
  if(ns>1.)col=mix(col,vec3(.6,.55,.45),ln(sedge,.35,px)*.7);
  float kb=min(min(kf.x,66.-kf.x),min(kf.y,66.-kf.y));
  col=mix(col,vec3(.63,.58,.48),ln(kb,.6,px)*.85);
  if(!tm&&h(mid*3.1+.7)<.06&&length(mf-165.)<95.+45.*n(p/55.)){
    vec2 bb=floor(p/8.),bf=fract(p/8.);float hb=h(bb);
    float roof=step(.12,bf.x)*step(bf.x,.88)*step(.12,bf.y)*step(bf.y,.88)*step(.16,hb);
    vec3 rcl=hb<.45?vec3(.6,.45,.38):hb<.75?vec3(.66,.64,.6):vec3(.8,.79,.75);
    vec3 v=mix(vec3(.48,.45,.41),vec3(.3,.29,.27),step(.88,bf.x)*step(.16,hb));
    v=mix(v,rcl*(.92+.16*n(p)),roof);
    float vb=clamp(px*1.6-.5,0.,1.);
    col=mix(v,vec3(.5,.47,.42),vb);
    col=mix(col,vec3(.22,.29,.18),smoothstep(.55,.7,n(p/13.+4.))*.75*vb);
    col=mix(col,vec3(.2,.27,.16),smoothstep(.62,.7,n(p/5.+9.))*.9*(1.-vb));
  }
  float rb=min(min(mf.x,330.-mf.x),min(mf.y,330.-mf.y));
  col=mix(col,vec3(.68,.64,.56),ln(rb,2.2,px));
  float band=smoothstep(10.,6.5,rb)*smoothstep(2.4,3.6,rb);
  float tr=smoothstep(.57,.66,n(p/4.2+3.))*band,ts=smoothstep(.57,.66,n((p+vec2(2.4,1.6))/4.2+3.))*band;
  col*=1.-.4*ts*(1.-tr);col=mix(col,vec3(.17,.24,.14)*(.85+.3*n(p/1.3)),tr);
  float cz=700.+240.*sin(p.x/900.)+90.*sin(p.x/310.+1.7),dz=240./900.*cos(p.x/900.)+90./310.*cos(p.x/310.+1.7);
  float dc=abs(p.y-cz)/sqrt(1.+dz*dz);
  if(dc<22.){
    col=mix(col,vec3(.17,.24,.14),smoothstep(.55,.64,n(p/4.+1.))*smoothstep(22.,17.,dc)*smoothstep(10.,12.,dc));
    col=mix(col,vec3(.66,.62,.54),ln(abs(dc-8.),2.,px));
    col=mix(col,vec3(.24,.32,.34)+vec3(.05)*n(p*vec2(.08,.3)),ln(dc,6.,px));
  }
  col*=1.-.22*smoothstep(.55,.8,fbm(p/950.+7.));
  vec2 q=p-vec2(165.);float m=max(abs(q.x),abs(q.y)),bd=abs(m-33.),inside=step(m,33.);
  float ang=fract(atan(q.y,q.x)/6.2832+.375),on=step(ang,uTrace);
  col=mix(col,col*.75+MUS*.12,inside*uTrace*.7);
  float lx=min(abs(q.x+16.5),min(abs(q.x),abs(q.x-16.5)));
  col=mix(col,vec3(1.,.95,.8),ln(lx,max(.45,px*.8),px)*step(.45,fract(q.y/4.))*step((q.y+33.)/66.,uSplit)*inside);
  float s4=inside*step(16.5,q.x);
  col=mix(col,vec3(1.,.36,.28),s4*uIssue*(1.-uFix)*.42);
  col=mix(col,vec3(.42,.92,.56),s4*uFix*.36);
  col+=MUS*exp(-bd/(3.*px+3.))*on*.4;
  col=mix(col,MUS,ln(bd,max(1.,px*1.3),px)*on);
  return mix(col,haze,1.-exp(-t/9000.));
}
void main(){
  vec2 uv=gl_FragCoord.xy/uRes*2.-1.;
  vec3 col=vec3(0.);
  if(uMode<.999)col=globe(uv);
  if(uMode>.001)col=mix(col,ground(uv),uMode);
  float v=uVeil*(.75+.5*fbm(uv*vec2(1.6,2.4)+uVeil*3.));
  col=mix(col,vec3(.9,.92,.95),clamp(v,0.,1.));
  col*=uDim*(1.-.25*dot(uv*.7,uv*.7));
  col=col/(1.+col*.18);
  o=vec4(pow(col,vec3(.98)),1.);
}`;
