/** Real NASA imagery with a higher-resolution regional layer; parcel photography and overlays are rendered separately. */
export const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform float uTan,uLat,uCloud,uIndia,uWork,uHar,uAlt,uSpin,uDetail;
uniform vec3 gPos,gR,gU,gF,uSun;
uniform sampler2D tDay,tCloud,tOv,tRegion;
out vec4 o;
const float PI=3.14159265,RE=6371.;
float hash(vec2 p){p=fract(p*vec2(233.34,851.73));p+=dot(p,p+23.45);return fract(p.x*p.y);}
void main(){
 vec2 uv=gl_FragCoord.xy/uRes*2.-1.;
 vec3 rd=normalize(gF+uv.x*uTan*(uRes.x/uRes.y)*gR+uv.y*uTan*gU),ro=gPos;
 float b=dot(ro,rd),c=dot(ro,ro)-RE*RE,disc=b*b-c,hit=step(0.,disc)*step(b,0.);
 float t=-b-sqrt(max(disc,0.)); vec3 N=normalize(ro+rd*max(t,0.));
 float lat=asin(clamp(N.y,-1.,1.)),lon=atan(N.x,N.z)-uSpin; lon=lon-2.*PI*floor((lon+PI)/(2.*PI));
 float u=(lon+PI)/(2.*PI),v=(PI*.5-lat)/PI,u2=fract(u+.5);
 float ux=abs(dFdx(u))<abs(dFdx(u2))?dFdx(u):dFdx(u2),uy=abs(dFdy(u))<abs(dFdy(u2))?dFdy(u):dFdy(u2);
 vec2 gx=vec2(ux,dFdx(v)),gy=vec2(uy,dFdy(v)),tc=vec2(u,v);
 vec3 day=textureGrad(tDay,tc,gx,gy).rgb;
 float latD=degrees(lat),lonD=degrees(lon);
 vec2 rc=vec2((lonD-62.)/28.,(42.-latD)/27.);
 float re=smoothstep(0.,.045,rc.x)*smoothstep(0.,.045,1.-rc.x)*smoothstep(0.,.045,rc.y)*smoothstep(0.,.045,1.-rc.y);
 vec3 region=textureGrad(tRegion,rc,gx*vec2(360./28.,180./27.),gy*vec2(360./28.,180./27.)).rgb;
 day=mix(day,region,re*uDetail);
 float cloud=textureGrad(tCloud,tc,gx,gy).r;
 vec2 oc=vec2((lonD-66.)/34.,(38.5-latD)/34.);
 float inb=step(0.,oc.x)*step(oc.x,1.)*step(0.,oc.y)*step(oc.y,1.);
 vec3 ov=textureGrad(tOv,oc,gx*vec2(360./34.,180./34.),gy*vec2(360./34.,180./34.)).rgb*inb;
 float ndl=dot(N,uSun),lit=smoothstep(-.07,.62,ndl);
 // Controlled daylight, no exaggerated saturation or plastic specular.
 day=mix(day,vec3(dot(day,vec3(.2126,.7152,.0722))),.035);
 vec3 col=day*(.13+.99*lit);
 float india=smoothstep(.15,.22,ov.b),work=smoothstep(.45,.65,ov.b),har=smoothstep(.85,.95,ov.b);
 float cl=cloud*uCloud*(1.-.65*india*uIndia);
 col=mix(col,vec3(.92,.95,.98)*(.16+.84*lit),cl*.82);
 vec3 sage=vec3(.76,.90,.57);
 col=mix(col,sage*(.35+.65*lit),work*(1.-har)*uWork*.10);
 col=mix(col,sage*(.35+.65*lit),har*uHar*.20);
 col=mix(col,vec3(.87,.89,.76),ov.r*uIndia*.28);
 col=mix(col,vec3(.92,.94,.81),ov.g*uIndia*.86);
 // A narrow atmospheric rim: no large blue halo.
 float ndv=max(dot(N,-rd),0.);
 float fresnel=pow(1.-ndv,5.6); col=mix(col,vec3(.27,.48,.72)*(.25+.75*lit),fresnel*.46);
 float dm=sqrt(max(dot(ro,ro)-b*b,0.)); vec3 closest=normalize(ro+rd*(-b));
 float glow=exp(-max(dm-RE,0.)/(RE*.0048))*step(b,0.)*(.12+.88*smoothstep(-.25,.4,dot(closest,uSun)));
 vec2 sp=vec2(atan(rd.z,rd.x),asin(rd.y))*210.;
 float star=step(.9991,hash(floor(sp)))*smoothstep(.32,0.,length(fract(sp)-.5))*smoothstep(4500.,9500.,uAlt);
 vec3 space=vec3(.006,.009,.016)+vec3(.48,.54,.64)*star+vec3(.25,.48,.82)*glow*.65;
 vec3 rgb=mix(space,col,hit);
 o=vec4(rgb,1.);
}`;
