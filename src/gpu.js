'use strict';
// All material shaders use world coordinates in metres and a common sun/sky.
let gpu=null;
const sharedGL=`#version 300 es
precision highp float;
precision highp int;
uniform vec3 eye,origin,euler,center,solar;
uniform vec4 lens,helmInfo;
uniform vec2 viewport,heading;
uniform float clock,mirrorSign,waveScale,mode,material,velocity;
uniform sampler2D panorama,reflectTex,patterns,canopy,foamTex,shadeTex,badge;
const float TAU=6.28318530718;
float sat(float x){return clamp(x,0.,1.);}
vec3 skyAt(vec3 d){
 float h=max(0.,d.y/max(.002,length(d.xz)));
 vec2 uv=vec2(.5+atan(d.x,-d.z)/TAU,1.-h*1.18525);
 vec3 col=textureLod(panorama,vec2(uv.x,clamp(uv.y,.001,.999)),.3).rgb;
 col=mix(col,vec3(.20,.44,.67),smoothstep(.75,1.16,h));
 float sun=max(0.,dot(d,solar));
 col=mix(col,vec3(1.,.925,.75),.29*pow(sun,15.));
 return col+vec3(1.,.93,.76)*(.19*pow(sun,66.)+.29*pow(sun,450.)+1.33*pow(sun,13000.));
}
vec3 grade(vec3 c){
 if(mode==1.){
    float sunlit=smoothstep(.25,1.,c.r);
    c=vec3(c.r*1.03+c.g*.16,c.g*.66+c.r*.19,c.b*.53+.114)+vec3(.07,.025,-.04)*sunlit;
 }
 if(mode==2.) c=mix(c,vec3(dot(c,vec3(.27,.57,.16))),.55);
 return clamp(c,0.,1.);
}
vec3 haze(vec3 c,float d){
 vec3 fog=mode==2.?vec3(.79,.84,.84):vec3(.68,.795,.845);
 float k=mode==2.?.0083:.00123;
 return mix(c,fog,1.-exp(-max(0.,d-12.)*k));
}
vec3 turn(vec3 p){
 vec3 c=cos(euler),s=sin(euler);
 p.xy=mat2(c.z,s.z,-s.z,c.z)*p.xy;
 p.yz=mat2(c.y,s.y,-s.y,c.y)*p.yz;
 p.xz=mat2(c.x,s.x,-s.x,c.x)*p.xz;
 return p;
}
vec4 project(vec3 pos){
 vec3 v=pos*vec3(1.,mirrorSign,1.)-eye;
 float z=dot(v.xz,vec2(heading.y,-heading.x));
 return vec4(lens.x*dot(v.xz,heading),lens.y*v.y+lens.z*z,z*1.0001-.16001,z);
}
vec3 shadowCoords(vec3 p){
 vec3 sx=normalize(cross(vec3(0,1,0),solar)),sy=cross(solar,sx);
 vec3 v=p-center;
 return vec3(dot(v,sx),dot(v,sy),-dot(v,solar))*.144;
}
float visibility(vec3 pos,float bias){
 vec3 p=shadowCoords(pos)*.5+.5;
 if(any(greaterThan(abs(p-.5),vec3(.495))))return 1.;
 vec2 o=vec2(.00082,0.);
 float k=p.z-bias;
 return .25*(step(k,texture(shadeTex,p.xy+o).r)+step(k,texture(shadeTex,p.xy-o).r)+step(k,texture(shadeTex,p.xy+o.yx).r)+step(k,texture(shadeTex,p.xy-o.yx).r));
}
`;
const skyVS=`
out vec2 ndc;
void main(){
 ndc=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
 gl_Position=vec4(ndc,1.,1.);
}`,skyFS=`
in vec2 ndc;
out vec4 pixel;
void main(){
 vec2 d=heading*(ndc.x/lens.x)+vec2(heading.y,-heading.x);
 vec3 dir=normalize(vec3(d.x,(ndc.y-lens.z)/lens.y*mirrorSign,d.y));
 vec3 c=skyAt(dir);
 if(mode==2.) c=mix(c,vec3(.80,.85,.87),.84);
 else c=mix(c,vec3(.77,.86,.90),.12*(1.-smoothstep(.01,.29,dir.y)));
 pixel=vec4(grade(c),1.);
}`;
const solidVS=`
layout(location=0) in vec3 p;
layout(location=1) in vec3 color;
layout(location=2) in vec3 n;
out vec3 P,C,N,L;
void main(){
 L=p;
 if(material==2. && p.z>3.67 && p.y>1.45 && p.x<-.96){
   float u=clamp((-p.x-.95)*1.8,0.,1.);
   L.y+=u*.046*sin(u*8.-clock*6.);
   L.z+=u*.086*cos(u*7.-clock*7.);
 }
 P=origin+turn(L);N=turn(n);C=color;
 gl_Position=project(P);
}`;
const shadowVS=`
layout(location=0) in vec3 p;
void main(){gl_Position=vec4(shadowCoords(center+turn(p)),1.);}`;
const shadowFS=`out vec4 pixel;void main(){pixel=vec4(gl_FragCoord.zzz,1.);}`;
const solidFS=`
in vec3 P,C,N,L;
out vec4 pixel;
void main(){
 if(mirrorSign<0.&&P.y<0.)discard;
 vec3 view=normalize(eye*vec3(1.,mirrorSign,1.)-P);
 float d=length(P-eye);
 vec3 n=normalize(N);
 if(dot(n,view)<0.)n=-n;
 float occlusion=1.,shine=0.,metal=0.,alpha=1.;
 vec3 base=C;
 if(material==0.){
   // Weathered granite and alpine turf, using two octaves of surface detail.
   vec2 uv=vec2(P.x+P.z*.46,P.y+P.z*.81-P.x*.23);
   vec4 grit=texture(patterns,uv*.162),fine=texture(patterns,uv*1.33);
   vec4 strata=texture(patterns,vec2(uv.x*.043,P.y*.39+uv.x*.042)+.08*grit.rr);
   float stone=step(C.g*.98,C.r);
   float vein=smoothstep(.19,.81,.44*strata.r+.57*grit.r+.36*fine.r-.15);
   vec3 mineral=mix(vec3(.235,.251,.24),vec3(.64,.586,.506),vein);
   mineral*=.51+grit.r*.70+fine.g*.34;
   float green=smoothstep(.18,.94,texture(patterns,P.xz*.177).r*.68+.28*fine.r+.13*n.y+.18*fine.g);
   vec3 moss=mix(vec3(.071,.117,.065),vec3(.395,.411,.194),green);
   base=mix(moss,mix(mineral,moss,.53*smoothstep(.55,.81,grit.r)*max(n.y,0.)),stone);
   base*=.72+.40*fine.r+.18*grit.g;
   vec3 bump=vec3(grit.ba-.5,fine.r-.5)+.55*vec3(fine.ba-.5,strata.r-.5);
   n=normalize(n+.64*bump);
   occlusion=mix(.50,1.,smoothstep(-.08,1.65,P.y));
   float umbra=texture(foamTex,.5+P.xz/1240.).r;
   occlusion*=1.-.59*umbra;
   base+=.06*vec3(.9,1.,.89)*grit.r;
   shine=.34*(1.-smoothstep(.08,.6,P.y));
 }else if(material==1.){
   vec2 uv=(P.xy+vec2(P.z*.43,0.))*.28;
   if(C.r>.59&&P.y<9.7){
    float seams=smoothstep(.05,.13,fract(P.y*3.93));
    base*=.90+.10*seams;
   }
   base*=.90+.15*texture(patterns,uv).r+.09*texture(patterns,uv*2.).g;
   occlusion=.65+.35*smoothstep(0.,5.,P.y);
   if(P.y>25.1&&P.y<27.9&&C.r>.58)base+=vec3(.72,.46,.16);
 }else if(material==2.){
   float isWood=step(C.g*1.29,C.r)*step(.21,C.r);
   float chrome=step(C.r+.017,C.b)*step(.31,C.r);
   float deck=step(.5,abs(n.y));
   vec2 uv=mix(vec2(L.x+L.z,L.y)*vec2(.37,10.),vec2(L.z,L.x)*vec2(.33,8.7),deck);
   float grain=texture(patterns,uv+vec2(0.,.106*texture(patterns,L.xz*.73).r)).r;
   if(isWood>.5){
    base*=vec3(1.28,1.11,.94)*(.71+.51*grain+.095*texture(patterns,uv*2.9).g);
    shine=.51;occlusion=.83+.17*smoothstep(.04,.8,L.y);
    if(L.z>3.736&&L.z<3.745&&L.y>.28&&L.y<.687&&abs(L.x)<.71){
     float mark=texture(badge,vec2(.5+L.x/1.42,(.687-L.y)/.407)).a;
     base=mix(base,vec3(1.,.94,.72),mark);
    }
   }else if(chrome>.5){metal=1.;shine=1.;}
   else {base*=.99+.028*texture(patterns,L.xy*3.).g;shine=.065;}
   float seatAO=clamp((L.y-.55)*1.45,.0,1.);
   if(abs(L.x)<1.27&&L.z<1.73&&L.z> -1.61)occlusion*=.48+.52*seatAO;
 }else if(material==4.){
   alpha=.22+.34*pow(1.-abs(dot(view,n)),3.);base=vec3(.14,.4,.52);shine=.92;
 }
 float vis=(material>=2.?visibility(P+.006*n,.0024):1.);
 float diffuse=max(dot(n,solar),0.)*vis;
 vec3 halfDir=normalize(view+solar);
 float highlight=pow(max(0.,dot(n,halfDir)),112.)*shine*vis;
 vec3 lit=vec3(.48,.55,.63)+vec3(.18,.18,.16)*n.y+vec3(.62,.55,.41)*diffuse;
 if(material==2.){
   lit+=vec3(.115,.098,.087)+vec3(.135,.098,.045)*sat(-dot(n,solar));
   lit+=vec3(.056,.079,.06)*smoothstep(.0,.4,abs(n.z))*(.4+.6*sin(L.z*42.+clock*3.+sin(31.*L.y+L.x*3.)))*(1.-smoothstep(.15,.84,L.y));
 }
 vec3 c=base*lit*occlusion;
 if(shine>.11){
  vec3 ray=reflect(-view,n);
  vec3 spec=ray.y>.0?skyAt(ray):vec3(.075,.26,.29)+.14*abs(ray.y);
  c=mix(c,spec,shine*(.095+.69*pow(1.-sat(dot(view,n)),3.))+.57*metal);
 }
 c+=highlight*vec3(1.,.90,.71);
 pixel=vec4(grade(haze(c,d)),alpha);
}`;
const pineVS=`
layout(location=0) in vec3 foot;
layout(location=1) in vec3 info;
out vec2 uv;
out float d,levelY,tint;
void main(){
 vec3 p=foot;
 vec2 pos=vec2(float(gl_VertexID%6==1||gl_VertexID%6==2||gl_VertexID%6==4),float(gl_VertexID%6==2||gl_VertexID%6==4||gl_VertexID%6==5));
 p.xz+=heading*(pos.x-.5)*info.x*.4;
 p.y+=info.x*(1.-pos.y);
 uv=(vec2(mod(info.y,3.),floor(info.y/3.))+.003+.994*pos)/3.;
 d=length(p-eye);tint=info.z;levelY=pos.y;
 gl_Position=project(p);
}`;
const pineFS=`
in vec2 uv;
in float d,levelY,tint;
out vec4 pixel;
void main(){
 vec4 c=texture(canopy,uv);
 if(c.a<.26)discard;
 vec3 col=c.rgb/max(.40,c.a)*(.45+.51*(1.-levelY)+tint);
 col*=vec3(1.15,.94,.89);
 col+=vec3(.039,.052,.032)*smoothstep(.75,.96,tint);
 pixel=vec4(grade(haze(col,d)),1.);
}`;

const lakeVS=`
layout(location=0) in vec2 tile;
out vec3 waterPoint;
out vec2 slope;
out float height;
void swell(vec2 xz,vec2 axis,float lengthM,float amplitude,float phase){
 float k=TAU/lengthM;
 float a=dot(xz,axis)*k-clock*sqrt(9.81*k)+phase;
 height+=amplitude*sin(a);slope+=axis*k*amplitude*cos(a);
}
void main(){
 float d=.19*exp(tile.y*8.96);
 vec2 xz=eye.xz+(heading*(tile.x*1.16/lens.x)+vec2(heading.y,-heading.x))*d;
 slope=vec2(0);height=0.;
 swell(xz,vec2(.44,.9),15.2,.102,0.);
 swell(xz,vec2(-.87,.495),9.1,.071,11.64);
 swell(xz,vec2(.18,-.984),6.3,.039,23.28);
 swell(xz,vec2(.94,.34),3.4,.024,34.92);
 swell(xz,vec2(-.57,.82),2.05,.015,46.56);
 slope*=waveScale*(1.-smoothstep(40.,175.,d));
 height*=waveScale*(1.-smoothstep(45.,100.,d));
 waterPoint=vec3(xz.x,height,xz.y);
 gl_Position=project(waterPoint);
}`;
const lakeFS=`
in vec3 waterPoint;
in vec2 slope;
in float height;
out vec4 pixel;
void main(){
 vec3 v=eye-waterPoint;
 float d=length(v);v/=d;
 vec2 p=waterPoint.xz;
 vec2 uv=p*.049;
 vec4 n1=texture(patterns,uv+clock*vec2(.016,-.013));
 vec4 n2=texture(patterns,uv.yx*1.78+clock*vec2(.009,.022));
 vec4 n3=texture(patterns,uv*4.56+clock*vec2(-.045,.015));
 vec2 q=p-center.xz;
 vec2 loc=vec2(dot(q,helmInfo.xy),dot(q,vec2(-helmInfo.y,helmInfo.x)));
 float hull=length(loc/vec2(1.56,4.45));
 vec2 trailUV=.5+(q+vec2(n1.r-.5,n2.r-.5)*(.41+.042*length(q)))*.01171875;
 float foam=0.;
 if(max(abs(q.x),abs(q.y))<42.5)foam=texture(foamTex,trailUV).r*2.8*(1.-smoothstep(36.,42.,max(abs(q.x),abs(q.y))));
 float wash=(1.-smoothstep(.02,.34,abs(hull-.92)))*(.24+velocity*.046);
 float motes=.43*n1.g+.35*n2.r+.22*n3.g;
 foam=(foam+wash);
 vec2 chop=((n1.ba-.5)*.234+(n2.ab-.5)*.16+(n3.ba-.5)*.091)*(.31+.75*waveScale);
 chop+=(n3.ab-.5)*sat(foam)*.51;
 vec2 grad=slope+chop;
 grad+=vec2(sin(dot(p,vec2(1.19,1.9))-4.66*clock),sin(dot(p,vec2(2.23,-.71))-4.77*clock))*.012*waveScale*(1.-smoothstep(18.,49.,d));
 vec3 norm=normalize(vec3(-grad.x,1.,-grad.y));
 vec3 ray=reflect(-v,norm);
 float nv=sat(dot(norm,v));
 vec2 rUV=gl_FragCoord.xy/viewport;
 vec2 offset=vec2(dot(grad,heading),dot(grad,vec2(heading.y,-heading.x)));
 float fres=pow(1.-nv,4.2);
 float disp=mix(.364,.14,smoothstep(20.,155.,d));
 rUV+=vec2(offset.x*lens.x*(.28+v.y*.85),offset.y*lens.y)*disp;
 rUV.y+=lens.y*height/max(1.,d);
 float rough=clamp(.84+length(grad)*3.+.39*waveScale+foam,.0,3.);
 vec3 reflection=textureLod(reflectTex,clamp(rUV,vec2(.002),vec2(.998,1.-lens.w)),rough).rgb;
 vec3 deep=mix(vec3(.002,.144,.176),vec3(.009,.265,.322),sat(v.y*1.33+.29*n1.r));
 float crest=sat(.28+1.25*height+1.5*grad.y+.21*n1.r+.95*dot(grad,heading));
 deep+=vec3(.019,.155,.122)*crest;
 float ambient=mix(.275,.845,fres)+dot(grad,vec2(heading.y,-heading.x))*.45;
 vec3 c=mix(deep,reflection,ambient);
 float distShore=texture(badge,clamp(vec2(.5)+p/1440.,0.,1.)).r;
 float shoal=1.-smoothstep(.12,.92,distShore);
 c=mix(c,c*vec3(.9,1.2,.984)+vec3(.005,.105,.023)*n2.r,shoal*.68);
 float caustic=1.-smoothstep(.005,.075,abs(n1.r+n2.r-1.));
 c+=vec3(.068,.135,.065)*caustic*shoal*.4;
 float sha=(1.-smoothstep(.61,1.56,hull));
 if(hull<2.15){
   float penumbra=(1.-smoothstep(.94,1.99,hull))*.41;
   sha=max(sha,penumbra*(1.-visibility(waterPoint+vec3(grad.x,0.,grad.y)*3.,.002)));
 }
 c*=1.-sha*.51;
 float glint=sat(dot(ray,solar));
 float source=pow(glint,1480.)*4.35+pow(glint,325.)*.81+pow(glint,35.)*.135;
 c+=vec3(1.,.923,.754)*source*(1.-sha)*(mode==2.?.085:1.);
 float bubbles=smoothstep(.28,.72,motes+.22*n3.r);
 float edge=(1.-smoothstep(.025,.126,distShore))*(.23+.44*n2.g);
 float froth=sat((foam*.66+edge-.15)*(.21+bubbles));
 froth*=.75+.25*smoothstep(.28,.63,motes);
 c+=vec3(.04,.113,.099)*sat(foam);
 c=mix(c,mix(vec3(.5,.73,.75),vec3(.985,1.,.96),motes),froth);
 c=mix(c,vec3(.56,.68,.73),smoothstep(145.,700.,d)*.63);
 pixel=vec4(grade(haze(c,d*.46)),1.);
}`;
const sprayVS=`
layout(location=0) in vec3 pos;
layout(location=1) in float extent;
void main(){
 gl_Position=project(pos);
 gl_PointSize=clamp(extent*lens.y*viewport.y/gl_Position.w,1.,14.);
}`,sprayFS=`
out vec4 pixel;
void main(){
 float a=length(gl_PointCoord-.5);
 pixel=vec4(.91,.98,1.,.67*(1.-smoothstep(.04,.5,a)));
}`;
// Expand construction meshes to independently shaded positions. Accumulate normals within a crease angle.
function vertices(mesh,smooth){
 const {p,t}=mesh,A=new Float32Array(t.length*6.75),neighbors=new Map();
 let j=0;
 for(let i=0;i<t.length;i+=4){
  const a=t[i],b=t[i+1],c=t[i+2],col=t[i+3];
  const u=p[b]-p[a],v=p[b+1]-p[a+1],w=p[b+2]-p[a+2],l=p[c]-p[a],m=p[c+1]-p[a+1],n=p[c+2]-p[a+2];
  let x=v*n-w*m,y=w*l-u*n,z=u*m-v*l,len=hypot(x,y,z);
  if(len<1e-9)continue;
  x/=len;y/=len;z/=len;
  for(let k=i;k<i+3;k++){
    let o=t[k];
    if(smooth){
      let key=(round(p[o]*1000)*1e9+round(p[o+1]*1000)*1e5+round(p[o+2]*1000));
      let list=neighbors.get(key);if(!list)neighbors.set(key,list=[]);list.push(j+6)
    }
    A[j++]=p[o];A[j++]=p[o+1];A[j++]=p[o+2];A[j++]=(col&255)/255;A[j++]=(col>>8&255)/255;A[j++]=(col>>16&255)/255;A[j++]=x;A[j++]=y;A[j++]=z
  }
 }
 if(smooth){
  const raw=A.slice();
  for(let set of neighbors.values())for(let a of set){
   let x=0,y=0,z=0;
   for(let b of set){
    let dp=raw[a]*raw[b]+raw[a+1]*raw[b+1]+raw[a+2]*raw[b+2];
    if(abs(dp)<smooth)continue;
    x+=dp*raw[b];y+=dp*raw[b+1];z+=dp*raw[b+2]
   }
   let f=1/(hypot(x,y,z)||1);A[a]=x*f;A[a+1]=y*f;A[a+2]=z*f
  }
 }
 return A.subarray(0,j)
}
function slopeTexture(){
 const tex=new Uint8Array(512*512*4),values=new Float32Array(512*512);
 let state=815;const rnd=()=>{state=(state*16807)%2147483647;return state/2147483647};
 for(let n=4;n<=512;n*=2){
  let noise=Float32Array.from({length:n*n},()=>rnd()-.5),s=n/512;
  let w=.435*(4/n)**.39;
  for(let j=0;j<512;j++){
   let y=floor(j*s),a=j*s-y;a=a*a*(3-2*a);
   let top=y*n,base=((y+1)%n)*n;
   for(let i=0;i<512;i++){
    let x=floor(i*s),u=i*s-x,xx=(x+1)%n;u=u*u*(3-2*u);
    values[j*512+i]+=w*mix(mix(noise[top+x],noise[top+xx],u),mix(noise[base+x],noise[base+xx],u),a)
   }
  }
 }
 for(let i=0;i<values.length;i++){
   tex[i*4]=clamp(128+values[i]*290,0,255);tex[i*4+1]=255*rnd();
   tex[i*4+2]=clamp(128+nx[i]*1430,0,255);tex[i*4+3]=clamp(128+nz[i]*1430,0,255)
 }
 return tex
}
function shallows(){
 const a=new Uint8Array(1024*1024).fill(255);
 for(let j=0;j<1024;j++)for(let i=0;i<1024;i++){
  let x=(i-512)*1.40625,z=(j-512)*1.40625;
  let d=border(Math.atan2(x,z))-sqrt(x*x+z*z);
  a[j*1024+i]=clamp(d/25)*255
 }
 for(let k=0;k<islands.length;k++){
  let [x,z,r]=islands[k],l=r*1.25+29;
  for(let j=floor(512+(z-l)/1.40625);j<512+(z+l)/1.40625;j++)for(let i=floor(512+(x-l)/1.40625);i<512+(x+l)/1.40625;i++){
   let u=(i-512)*1.40625-x,v=(j-512)*1.40625-z;
   let d=sqrt(u*u+v*v)-radius(k,Math.atan2(u,v));a[j*1024+i]=min(a[j*1024+i],clamp(d/24)*255)
  }
 }
 return a
}

// Keep the canvas at display resolution. Only the reflected view changes resolution under load.
function startGPU(){
 const canvas=document.createElement('canvas');
 const gl=canvas.getContext('webgl2',{alpha:false,antialias:true,depth:true,powerPreference:'high-performance'});
 if(!gl||gl.getParameter(gl.MAX_TEXTURE_SIZE)<8192)return null;
 const units=['panorama','patterns','canopy','foamTex','shadeTex','reflectTex','badge'];
 function program(vs,fs){
  const p=gl.createProgram();
  for(const [type,code] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
   const shader=gl.createShader(type);gl.shaderSource(shader,sharedGL+code);gl.compileShader(shader);
   if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
   gl.attachShader(p,shader);gl.deleteShader(shader)
  }
  gl.linkProgram(p);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
  gl.useProgram(p);
  units.forEach((n,i)=>{const loc=gl.getUniformLocation(p,n);if(loc!==null)gl.uniform1i(loc,i)});
  const u={p};
  for(let n of ['eye','origin','euler','center','solar','lens','helmInfo','viewport','heading','clock','mirrorSign','waveScale','mode','material','velocity'])u[n]=gl.getUniformLocation(p,n);
  return u
 }
 const backdropP=program(skyVS,skyFS),meshP=program(solidVS,solidFS),treesP=program(pineVS,pineFS),waterP=program(lakeVS,lakeFS),sunP=program(shadowVS,shadowFS),mistP=program(sprayVS,sprayFS);
 const tex=gl.TEXTURE_2D,fb=gl.FRAMEBUFFER,rb=gl.RENDERBUFFER,buf=gl.ARRAY_BUFFER,ele=gl.ELEMENT_ARRAY_BUFFER;
 function bind(i,t){gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(tex,t)}
 function texture(w,h,data,loopX=false,loopY=false,mip=true,mono=false){
  let a=gl.createTexture();bind(0,a);
  gl.texImage2D(tex,0,mono?gl.R8:gl.RGBA8,w,h,0,mono?gl.RED:gl.RGBA,gl.UNSIGNED_BYTE,data);
  gl.texParameteri(tex,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(tex,gl.TEXTURE_MIN_FILTER,mip?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);
  gl.texParameteri(tex,gl.TEXTURE_WRAP_S,loopX?gl.REPEAT:gl.CLAMP_TO_EDGE);
  gl.texParameteri(tex,gl.TEXTURE_WRAP_T,loopY?gl.REPEAT:gl.CLAMP_TO_EDGE);
  if(mip&&data)gl.generateMipmap(tex);return a
 }
 function target(w,h,mip){
  let t=texture(w,h,null,false,false,mip),f=gl.createFramebuffer(),r=gl.createRenderbuffer();
  gl.bindFramebuffer(fb,f);gl.framebufferTexture2D(fb,gl.COLOR_ATTACHMENT0,tex,t,0);
  gl.bindRenderbuffer(rb,r);gl.renderbufferStorage(rb,gl.DEPTH_COMPONENT24,w,h);
  gl.framebufferRenderbuffer(fb,gl.DEPTH_ATTACHMENT,rb,r);
  if(gl.checkFramebufferStatus(fb)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Reflection buffer unavailable');
  return {w,h,t,f,r}
 }
 function geometry(v,layout=[3,3,3],idx=null){
  let vao=gl.createVertexArray(),b=gl.createBuffer(),stride=layout.reduce((a,b)=>a+b),off=0;
  gl.bindVertexArray(vao);gl.bindBuffer(buf,b);gl.bufferData(buf,v,gl.STATIC_DRAW);
  layout.forEach((n,i)=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,4*stride,off*4);off+=n});
  if(idx){gl.bindBuffer(ele,gl.createBuffer());gl.bufferData(ele,idx,gl.STATIC_DRAW)}
  gl.bindVertexArray(null);return {vao,b,count:idx?idx.length:v.length/stride}
 }
 const cover=new Uint8Array(2048*2048);
 function shadowSpot(x,z,r,load){
   let cx=1024+x*1.6516,cz=1024+z*1.6516,R=1.6516*r;
   for(let i=max(floor(cz-R),0);i<min(cz+R,2048);i++)for(let j=max(0,floor(cx-R));j<min(cx+R,2048);j++){
    let k=i*2048+j,a=max(0,1-((i-cz)**2+(j-cx)**2)/(R*R));
    cover[k]=min(255,cover[k]+load*a*a)
   }
 }
 for(let [x,y,z,h] of trees){
  if(abs(x)>570||abs(z)>570)continue;
  shadowSpot(x,z,.34*h,213);
  for(let i=1;i<=6;i++)shadowSpot(x-h*i*.049,z+h*i*.161,h*(.265-i*.021),173)
 }
 shadowSpot(-60,85,10.3,420);shadowSpot(-42,81,8.7,390);
 const shadeMap=texture(2048,2048,cover,false,false,true,true);
 const mountains=texture(8192,1100,new Uint8Array(sky.buffer),true);
 const detail=texture(512,512,slopeTexture(),true,true),depthMap=texture(1024,1024,shallows(),false,false,true,true);
 const atlas=new Uint32Array(384*960);
 for(let i=0;i<9;i++){
  let pic=pines[i*4];for(let y=0;y<320;y++)atlas.set(pic.data.subarray(128*y,128*(y+1)),(y+320*floor(i/3))*384+128*(i%3))
 }
 const forest=texture(384,960,new Uint8Array(atlas.buffer));
 const mark=document.createElement('canvas');mark.width=512;mark.height=144;
 const mg=mark.getContext('2d');mg.font='italic bold 94px Georgia, serif';mg.fillStyle='#fff';mg.textAlign='center';mg.fillText('Vela',256,102);
 mg.fillRect(52,73,79,3);mg.fillRect(379,73,79,3);
 const insignia=texture(512,144,new Uint8Array(mg.getImageData(0,0,512,144).data.buffer));
 const froth=new Uint8Array(512*512),wakeMap=texture(512,512,froth,false,false,false,true);
 const terrain=world.map((m,i)=>geometry(vertices(m,i===islands.length?.9:.68)));
 const mainBoat=geometry(vertices(launch,.81)),pilot=geometry(vertices(driver,.64)),glass=geometry(vertices(windshield,0));
 const traffic=vessels.map(ob=>geometry(vertices(ob.m,.83)));
 let woods=new Float32Array(trees.length*36);
 trees.forEach(([x,y,z,h,n],i)=>{for(let j=0;j<6;j++)woods.set([x,y,z,h,n*.25,.026*(i%11)],i*36+j*6)});
 const grove=geometry(woods,[3,3]);
 // A logarithmic projection grid gives the near field most of the triangles.
 const cols=216,rows=280,grid=new Float32Array((cols+1)*(rows+1)*2),indices=new Uint16Array(cols*rows*6);
 for(let y=0;y<=rows;y++)for(let x=0;x<=cols;x++){
  let i=x+(cols+1)*y;grid[i*2]=x*2/cols-1;grid[i*2+1]=y/rows;
  if(x<cols&&y<rows)indices.set([i,i+1,i+cols+1,i+cols+1,i+1,i+cols+2],6*(x+y*cols))
 }
 const lake=geometry(grid,[2],indices),spatter=new Float32Array(2048*4),particles=geometry(spatter,[3,1]);
 const sunlight=target(1024,1024,false);let reflection=null;
 gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthFunc(gl.LEQUAL);
 function begin(u,sign=1){
  gl.useProgram(u.p);
  gl.uniform3f(u.eye,eyeX,eyeY,eyeZ);gl.uniform2f(u.heading,cy,sy);
  gl.uniform4f(u.lens,2*F/W,2*F/H,1-2*hor/H,hor/H);
  gl.uniform2f(u.viewport,W,H);gl.uniform1f(u.clock,T);gl.uniform1f(u.mirrorSign,sign);
  gl.uniform3f(u.center,boat.x,boat.y,boat.z);gl.uniform4f(u.helmInfo,cos(boat.h),sin(boat.h),0,0);
  gl.uniform1f(u.mode,light);gl.uniform1f(u.waveScale,intensity);gl.uniform1f(u.velocity,abs(boat.speed));
  let a=light===1?.124:.353;
  gl.uniform3f(u.solar,sin(.274)*cos(a),sin(a),-cos(.274)*cos(a))
 }
 function draw(m){gl.bindVertexArray(m.vao);gl.drawArrays(gl.TRIANGLES,0,m.count)}
 function pose(){gl.uniform3f(meshP.origin,boat.x,boat.y,boat.z);gl.uniform3f(meshP.euler,boat.h,boat.pitch,boat.roll)}
 function vehicle(type,m){gl.uniform1f(meshP.material,type);draw(m)}
 function scenePass(sign){
  gl.disable(gl.DEPTH_TEST);begin(backdropP,sign);gl.bindVertexArray(null);gl.drawArrays(gl.TRIANGLES,0,3);
  gl.enable(gl.DEPTH_TEST);
  begin(meshP,sign);gl.uniform3f(meshP.origin,0,0,0);gl.uniform3f(meshP.euler,0,0,0);
  for(let i=0;i<terrain.length;i++){
   let m=world[i],dx=m.x-eyeX,dz=m.z-eyeZ,d=sy*dx-cy*dz;
   if(d< -m.r||abs(dx*cy+dz*sy)>d*mid/F+m.r*(1+mid/F))continue;
   vehicle(i===islands.length?1:0,terrain[i])
  }
  for(let i=0;i<traffic.length;i++){
   let {x,z}=vessels[i];
   gl.uniform3f(meshP.origin,x,level(x,z)*.8,z);gl.uniform3f(meshP.euler,.38,.035*sin(T*1.32+x),.039*cos(T*1.67+x));vehicle(3,traffic[i])
  }
  pose();vehicle(2,mainBoat);if(cam!==1)vehicle(3,pilot);
  begin(treesP,sign);draw(grove)
 }
 function frameStart(dst){
  gl.bindFramebuffer(fb,dst?dst.f:null);
  gl.viewport(0,0,dst?dst.w:W,dst?dst.h:H);
  gl.clearColor(1,1,1,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
 }
 let reduction=0,slowFrames=0,fastFrames=0;
 function resize(){
  if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H}
  let scale=[.36,.62-reduction,.81][quality],w=round(W*scale),h=round(H*scale);
  if(reflection&&reflection.w===w&&reflection.h===h)return;
  if(reflection){gl.deleteFramebuffer(reflection.f);gl.deleteRenderbuffer(reflection.r);gl.deleteTexture(reflection.t)}
  reflection=target(max(1,w),max(1,h),true)
 }
 function adapt(dt){
  if(quality!==1||dt>.24)return;
  slowFrames=clamp(slowFrames+(dt>.044?1:-.75),0,55);fastFrames=dt<.023?fastFrames+1:0;
  if(slowFrames>=54&&reduction<.21){reduction+=.12;slowFrames=0;resize()}
  if(fastFrames>320&&reduction>.01){reduction-=.12;fastFrames=0;resize()}
 }
 function paint(){
  bind(0,mountains);bind(1,detail);bind(2,forest);bind(3,wakeMap);
  for(let i=0;i<wake.length;i++)froth[i]=min(255,wake[i]*91);
  gl.texSubImage2D(tex,0,0,0,512,512,gl.RED,gl.UNSIGNED_BYTE,froth);
  bind(3,shadeMap);bind(4,null);bind(5,null);bind(6,insignia);
  frameStart(sunlight);gl.enable(gl.DEPTH_TEST);begin(sunP);gl.uniform3f(sunP.euler,boat.h,boat.pitch,boat.roll);
  draw(mainBoat);if(cam!==1)draw(pilot);
  frameStart(reflection);bind(4,sunlight.t);scenePass(-1);
  frameStart(null);bind(5,reflection.t);gl.generateMipmap(tex);scenePass(1);
  bind(3,wakeMap);bind(6,depthMap);begin(waterP);gl.bindVertexArray(lake.vao);gl.drawElements(gl.TRIANGLES,lake.count,gl.UNSIGNED_SHORT,0);
  gl.enable(gl.BLEND);gl.depthMask(false);
  bind(6,insignia);begin(meshP);pose();vehicle(4,glass);
  let k=0;
  for(let p of drops){
   let t=T-p.t,y=p.y+p.up*t-t*t*4.905;if(y<0||k>spatter.length-4)continue;
   spatter[k++]=p.x+p.vx*t;spatter[k++]=y;spatter[k++]=p.z+p.vz*t;spatter[k++]=p.size
  }
  if(k){begin(mistP);gl.bindVertexArray(particles.vao);gl.bindBuffer(buf,particles.b);gl.bufferSubData(buf,0,spatter.subarray(0,k));gl.drawArrays(gl.POINTS,0,k/4)}
  gl.disable(gl.BLEND);gl.depthMask(true);gl.bindVertexArray(null)
 }
 canvas.id='ocean';screenCanvas.after(canvas);
 canvas.addEventListener('webglcontextlost',ev=>{ev.preventDefault();fallback()});
 function fallback(){canvas.remove();gpu=null;size();render()}
 return {resize,paint,adapt,fallback}
}
