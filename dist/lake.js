(()=>{
'use strict';
const $=id=>document.getElementById(id),screenCanvas=$('lake'),ctx=screenCanvas.getContext('2d',{alpha:false}),
PI=Math.PI,TAU=2*PI,{sin,cos,sqrt,abs,min,max,floor,hypot,round}=Math;
let seed=32417;function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
function clamp(x,a=0,b=1){return max(a,min(x,b))}
const mix=(a,b,f)=>a+(b-a)*f, ang=x=>Math.atan2(sin(x),cos(x));
const rgba=(r,g,b)=>0xff000000|clamp(r,0,255)|clamp(g,0,255)<<8|clamp(b,0,255)<<16;
const rgb=n=>rgba(n>>16&255,n>>8&255,n&255);
const shade=(col,v)=>rgba((col&255)*v,(col>>8&255)*v,(col>>16&255)*v);
function blend(a,b,t){let u=1-t;return ((a&255)*u+(b&255)*t)|(((a>>8&255)*u+(b>>8&255)*t)<<8)|(((a>>16&255)*u+(b>>16&255)*t)<<16)|0xff000000}
let W,H,mid,hor,F,eyeX,eyeY,eyeZ,sy,cy,yaw,frame,pixels,depth,mirror,flip=1,sky,skyx,skys,quality=1,light=0,cam=0;
function size(){
 const cap=(gpu?[1366,2048,2880]:[960,1440,2048])[quality];
 let scale=min(max(1,devicePixelRatio)*(quality===2?1.25:1),cap/max(innerWidth,innerHeight));
 W=max(1,round(innerWidth*scale));H=max(1,round(innerHeight*scale));mid=W*.5;
 $('renderer').textContent=(gpu?'WebGL 2':'CPU')+' · '+W+' × '+H;
 if(gpu){gpu.resize();return}
 screenCanvas.width=W;screenCanvas.height=H;
 frame=ctx.createImageData(W,H);pixels=new Uint32Array(frame.data.buffer);
 depth=new Float32Array(W*H);mirror=new Uint32Array(W*H);
 skyx=new Int32Array(W);skys=new Float32Array(W)
}
function getSky(img){
 let can=document.createElement('canvas');can.width=8192;can.height=1100;
 let c=can.getContext('2d',{willReadFrequently:true});c.drawImage(img,0,0);sky=new Uint32Array(c.getImageData(0,0,8192,1100).data.buffer);
}
function backdrop(){
 const K=8192/TAU;
 for(let i=0;i<W;i++){
   let u=(i-mid)/F; skyx[i]=(4096+round((yaw+Math.atan(u))*K))&8191;skys[i]=K/F/sqrt(1+u*u);
 }
 for(let y=0;y<H;y++){
  let dh=abs(y-hor),o=y*W;
  for(let x=0;x<W;x++)pixels[o+x]=sky[skyx[x]+(max(0,1099-(dh*skys[x]|0))<<13)];
 }
}
const world=[],trees=[],vessels=[];
let current;
function batch(x=0,z=0,r=1000){
 current={x,z,r,p:[],t:[],cache:null};return current
}
function finish(m=current){m.p=new Float32Array(m.p);m.cache=new Float32Array(m.p.length);m.t=new Int32Array(m.t);return m}
function v(p){current.p.push(p[0],p[1],p[2]);return current.p.length-3}
function tri(a,b,c,col){current.t.push(v(a),v(b),v(c),col)}
function quad(a,b,c,d,col){let i=v(a),j=v(b),k=v(c),l=v(d);current.t.push(i,j,k,col,i,k,l,col)}
function box(x,y,z,w,h,d,col){
 let a=x-w/2,b=x+w/2,c=y-h/2,e=y+h/2,f=z-d/2,g=z+d/2;
 quad([a,e,g],[b,e,g],[b,e,f],[a,e,f],shade(col,1.13));
 quad([a,c,g],[b,c,g],[b,e,g],[a,e,g],shade(col,.82));
 quad([b,c,f],[a,c,f],[a,e,f],[b,e,f],shade(col,.95));
 quad([a,c,f],[a,c,g],[a,e,g],[a,e,f],shade(col,.7));
 quad([b,c,f],[b,c,g],[b,e,g],[b,e,f],col)
}
function tube(a,b,r,col,n=8,r2=r,shine=0){
 let dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],l=hypot(dx,dy,dz)||1;dx/=l;dy/=l;dz/=l;
 let q=hypot(dx,dz),u=q<.00001?[1,0,0]:[dz/q,0,-dx/q],vv=[dy*u[2],dz*u[0]-dx*u[2],-dy*u[0]],A,B;
 for(let i=0;i<=n;i++){
 let co=cos(i*TAU/n),si=sin(i*TAU/n),off=u.map((s,j)=>co*s+si*vv[j]),C=a.map((s,j)=>s+off[j]*r),D=b.map((s,j)=>s+off[j]*r2);
 if(i){let t=off[0]*.52+off[1]*.73-off[2]*.35;quad(A,B,D,C,shade(col,.79+.37*t+shine*max(0,t)**10));tri(b,B,D,shade(col,1.08));tri(a,A,C,shade(col,.75))}
 A=C;B=D
 }
}
function cylinder(x,y,z,r,h,col,n=14,r2=r){tube([x,y,z],[x,y+h,z],r,col,n,r2)}
function ell(x,y,z,rx,ry,rz,col,n=12,m=8,s=.92){
 let pow=x=>Math.sign(x)*abs(x)**s,prev;
 for(let j=0;j<=m;j++){
 let t=j*PI/m-PI/2,h=pow(sin(t)),rad=pow(cos(t)),row=[];
 for(let i=0;i<=n;i++){let u=i*TAU/n,X=pow(sin(u))*rad,Z=pow(cos(u))*rad;
 row.push([x+rx*X,y+h*ry,z+rz*Z]);
 if(i&&j)quad(prev[i-1],prev[i],row[i],row[i-1],shade(col,.84+h*.22+X*.13-Z*.1))}
 prev=row}
}
// Scanline triangle fill with reciprocal depth. Only the visible part of each row is touched.
function raster(p,i,j,k,col){
 if(p[i+2]<=0||p[j+2]<=0||p[k+2]<=0)return;
 if(p[i+1]>p[j+1]){let s=i;i=j;j=s}
 if(p[j+1]>p[k+1]){let s=j;j=k;k=s}
 if(p[i+1]>p[j+1]){let s=i;i=j;j=s}
 let a=p[i+1],b=p[j+1],c=p[k+1],lo=max(0,Math.ceil(a)),hi=min(H,Math.ceil(c));
 if(hi<=lo)return;
 let ax=p[i],bx=p[j],cx=p[k],az=p[i+2],bz=p[j+2],cz=p[k+2];
 let da=(cx-ax)/(c-a),za=(cz-az)/(c-a),db=(bx-ax)/(b-a||1),zb=(bz-az)/(b-a||1),dc=(cx-bx)/(c-b||1),zc=(cz-bz)/(c-b||1);
 let dx=bx-ax-da*(b-a),dz=(bz-az-za*(b-a))/(dx||1);
 for(let y=lo;y<hi;y++){
  let l=ax+da*(y-a),r=y<b?ax+db*(y-a):bx+dc*(y-b),s=max(0,Math.ceil(min(l,r))),e=min(W,Math.ceil(max(l,r)));
  let z=az+za*(y-a)+(s-l)*dz,end=y*W+e;
  for(let o=y*W+s;o<end;o++,z+=dz)if(z>depth[o]){pixels[o]=col;depth[o]=z}
 }
}
const fogColor=rgb(0x9abfce)
function draw(m,x=0,y=0,z=0,angle=0,pitch=0,roll=0,boat=false){
 const p=m.p,t=m.t,pp=m.cache,ca=cos(angle),sa=sin(angle),cp=cos(pitch),sp=sin(pitch),cr=cos(roll),sr=sin(roll);
 let dx=m.x+x-eyeX,dz=m.z+z-eyeZ,dist=sy*dx-cy*dz;
 if(dist< -m.r||abs(dx*cy+dz*sy)>dist*mid/F+m.r*2)return;
 let haze=boat?0:clamp((dist-47)*.00054,0,.51);
 for(let i=0;i<p.length;i+=3){
  let X=p[i],Y=p[i+1],Z=p[i+2];
  if(boat){let l=X*cr-Y*sr,h=X*sr+Y*cr,k=h*sp+Z*cp;
    X=l*ca-k*sa;Y=h*cp-Z*sp;Z=l*sa+k*ca}
  X+=x-eyeX;Z+=z-eyeZ;Y+=y;
  let d=sy*X-cy*Z;
  if(d<=.14){pp[i+2]=0;continue}
  let scale=F/d;
  pp[i]=mid+scale*(X*cy+Z*sy);pp[i+1]=hor+scale*(eyeY-flip*Y);
  pp[i+2]=1/d;
  if(Y<.19&&d<250){
     let surface=boat?y-.002+.039*sin(X*2+Z+T*3)+.018*cos(Z*3.12+T*4):.014;
     if(Y<surface)pp[i+1]=hor+scale*(eyeY-surface*flip)
   }
 }
 for(let i=0;i<t.length;i+=4){
  let a=t[i],b=t[i+1],c=t[i+2],color=t[i+3];
  if((pp[a]<0&&pp[b]<0&&pp[c]<0)||(pp[a]>W&&pp[b]>W&&pp[c]>W))continue;
  if((pp[a+1]|0)===(pp[b+1]|0)&&(pp[b+1]|0)===(pp[c+1]|0))continue;
  raster(pp,a,b,c,haze>0?blend(color,fogColor,haze):color)
 }
}
const pines=[];
function pineTextures(){
 for(let k=0;k<9;k++){
  let data=new Uint32Array(128*320);
  function line(x,y,u,v,w,c){
   let n=1+max(abs(u-x),abs(v-y))|0;
   for(let i=0;i<=n;i++){
    let a=round(mix(x,u,i/n)),b=round(mix(y,v,i/n));
    for(let dy=0;dy<w;dy++)for(let dx=0;dx<w;dx++)if(a+dx>=0&&a+dx<128&&b+dy>=0&&b+dy<320)data[(b+dy)*128+a+dx]=c
   }
  }
  let scale=.73+rand()*.34,tint=rand()*15,angle=rand()*5;
  line(62,319,63,88,4,rgb(0x362d24));line(65,318,64,39,2,rgb(0x66503a));line(64,43,64,2,1,rgb(0x23432b));
  for(let j=121;j>=0;j--){
   let t=j/121,y=5+265*t+rand()*3,rot=angle+j*2.39996+rand()*.35,side=cos(rot);
   let l=(3+59*t**.76)*(.62+.40*rand())*scale,dx=l*side,dy=l*(.21+.28*rand()-.145*sin(rot)),shade0=1-.23*t+.18*side+.23*sin(rot)+.13*rand();
   line(64,y,64+dx,y+dy,1,rgba(28*shade0,43*shade0,32*shade0));
   for(let f=0;f<l*1.76;f++){
    let s=rand(),xx=64+dx*s,yy=y+dy*s+sin(s*PI)*l*.15;
    let d=(.19+.92*rand())*(5+l*.33)*(1-.59*s),a=(rand()-.54)*2.8+side*.65;
    let value=shade0*(.38+.41*rand()+s*.44+.21*(a<-.25));
    let c=rgba((36+tint)*value,(76+tint)*value,(54-tint*.32)*value);
    let x1=xx+d*sin(a),y1=yy+d*cos(a)-d*.26;
    line(xx,yy,x1,y1,rand()>.84?2:1,c);
    for(let t=0;t<5;t++){
     let p=rand(),x=mix(xx,x1,p),y=mix(yy,y1,p);
     line(x,y,x+rand()*4-2,y-rand()*4+.95,1,shade(c,.8+.55*rand()))
    }
   }
  }
  pines.push({w:128,h:320,data});
  for(let h of [112,40,16]){
   let w=round(h*.4),sm=new Uint32Array(w*h);
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    let rr=0,gg=0,bb=0,count=0,maxN=0;
    for(let j=floor(y*320/h);j<floor((y+1)*320/h);j++)for(let i=floor(x*128/w);i<floor((x+1)*128/w);i++){
     let c=data[j*128+i];maxN++;if(!c)continue;
     rr+=c&255;gg+=c>>8&255;bb+=c>>16&255;count++
    }
    if(count>maxN*.34)sm[y*w+x]=rgba(rr/count,gg/count,bb/count)
   }
   pines.push({w,h,data:sm})
  }
 }
}
function renderTrees(){
 for(let z=0;z<trees.length;z++){
  let ob=trees[z],x=ob[0]-eyeX,k=ob[2]-eyeZ,d=sy*x-cy*k;
  if(d<1.7)continue;
  let f=F/d,sx=mid+f*(cy*x+sy*k),ht=ob[3]*f,wd=ht*.4,l=sx-wd*.5;
  if(l>W||l+wd<0||ht<2)continue;
  let tex=pines[ob[4]+(ht>145?0:ht>51?1:ht>21?2:3)],data=tex.data,tw=tex.w,th=tex.h,
  top=hor+(eyeY-ob[1]*flip)*f-(flip>0?ht:0),a=max(0,Math.ceil(l)),b=min(W,Math.ceil(l+wd)),c=max(0,Math.ceil(top)),e=min(H,Math.ceil(top+ht)),iz=1/d,df=tw/wd,haze=clamp((d-35)*.00057,0,.53);
  for(let y=c;y<e;y++){
    let j=((y-top)*th/ht)|0,base=(flip>0?j:th-1-j)*tw,row=y*W;
    for(let q=a;q<b;q++){let i=q+row;if(depth[i]>iz)continue;
      let color=data[base+(((q-l)*df)|0)];
      if((color>>>24)<89)continue;
      pixels[i]=haze?blend(color,fogColor,haze):color|0xff000000;depth[i]=iz
    }
  }
 }
}
// Short, edge-selective spatial filter for the software path.
function softEdges(){
 const a=mirror;a.set(pixels);
 for(let i=W+1,end=a.length-W-1;i<end;i++){
  let p=a[i],l=a[i-1],r=a[i+1],u=a[i-W],d=a[i+W];
  let y=p>>8&255,dx=abs((l>>8&255)-y)+abs((r>>8&255)-y),dy=abs((u>>8&255)-y)+abs((d>>8&255)-y);
  if(dx+dy<50||dx*dy<165)continue;
  let x=((l&r)+(((l^r)&0xfefefe)>>>1)),z=((u&d)+(((u^d)&0xfefefe)>>>1));
  let q=((x&z)+(((x^z)&0xfefefe)>>>1));
  pixels[i]=((p&q)+(((p^q)&0xfefefe)>>>1))|0xff000000
 }
}

'use strict';
const ivory=rgb(0xfff6dc),metal=rgb(0xb6c7cd),navy=rgb(0x122837),dark=rgb(0x14212b),wood=rgb(0xa44c25),red=rgb(0xe54a28),gold=rgb(0xfbb24c),teak=rgb(0xbc7340);
let launch,driver,windshield;
function rail(a,b,r=.025,c=metal){tube(a,b,r,c,7,r,.85)}
function makeLaunch(){
 batch(0,0,8);
 // Sections of a classic planing hull, with tapered bow and tumblehome transom.
 const bow=-4.75,stern=3.74;
 function beam(z){let t=(z-bow)/8.49;return 1.565*Math.pow(max(0,1-(1-t)**3.55),.78)*(1-.15*t**3)}
 function rim(z){return .934+.39*Math.pow((stern-z)/8.49,3)-.085*cos((z-.7)*.55)}
 let strips=[[-.52,.53,navy],[-.08,.86,rgb(0x152937)],[.035,.90,rgb(0xf0d398)],[.085,.92,rgb(0x273e4d)],[.18,.95,rgb(0x713021)],[.36,.99,rgb(0x8e3719)],[.54,1.01,rgb(0xa3451e)],[.72,1.02,rgb(0xb65724)],[.755,1.02,rgb(0xf5ddb0)],[.79,1.02,rgb(0x9a421f)],[.93,1.012,rgb(0x50271a)],[.96,1.014,metal],[1,1,wood]];
 let pts=[bow,-4.51,-4.15,-3.72,-3.2,-2.55,-2.06,-1.55,-1,-.5,0,.65,1.3,1.75,2.2,2.7,3.23,3.55,stern];
 function point(z,k,s){let [height,width]=strips[k];return[s*beam(z)*width,height*rim(z),z]}
 for(let k=0;k<strips.length-1;k++){
 let col=strips[k][2];quad(point(stern,k,-1),point(stern,k,1),point(stern,k+1,1),point(stern,k+1,-1),shade(col,.84))
 for(let s of [-1,1])for(let j=1;j<pts.length;j++){
 let a=pts[j-1],b=pts[j];
 quad(point(a,k,s),point(b,k,s),point(b,k+1,s),point(a,k+1,s),shade(col,(s<0?.94:1.1)*(.96+cos(a*.9)*.07)))
 }}
 for(let q=1;q<pts.length;q++){
 let a=pts[q-1],b=pts[q];
 for(let s of [-1,1]){
 let w=z=>z>=-1.55&&z<=1.75?1.206:0;
 let f=z=>[s*beam(z),rim(z),z],g=z=>[s*1.21,rim(z),z];
 let open=a>=-1.55&&b<=1.75;
 quad(f(a),f(b),[s*(open?1.21:0),rim(b),b],[s*(open?1.21:0),rim(a),a],shade(wood,.99+.025*rand()));
 rail(f(a),f(b),.026);
 if(open){rail(g(a),g(b),.063,ivory);quad(g(a),g(b),[s*1.21,.22,b],[s*1.21,.22,a],rgb(0xb49f86))}
 for(let j=0;j<11;j++){
 let x=(j+.5)*.118;
 if(x+.055>min(beam(a),beam(b))-.087||open)continue;
 let color=shade(teak,.89+.09*cos(j*11.4)+rand()*.06);
 quad([s*(x-.055),rim(a)+.007,a],[s*(x+.055),rim(a)+.007,a],[s*(x+.055),rim(b)+.007,b],[s*(x-.055),rim(b)+.007,b],color)
 }
 }}
 box(0,.34,.12,2.5,.16,3.4,rgb(0x60331d));
 // bathing platform, stainless trim and steps
 for(let j=0;j<4;j++)box(0,.103,3.84+j*.119,2.37-j*.07,.075,.108,teak);
 for(let s of [-1,1]){
 rail([s*.94,.09,3.72],[s*.94,.09,4.22],.055);
 rail([s*.94,.07,4.22],[s*.94,-.08,4.22],.047);
 for(let z of [2.32,3.29,-2.72]){
  let x=beam(z)*s*.92;
  box(x,rim(z)+.03,z,.105,.055,.30,metal);rail([x,rim(z)+.095,z-.19],[x,rim(z)+.095,z+.19],.036)}
 for(let j=0;j<7;j++){let z=2.52+j*.076,x=s*1.17;box(x,rim(z)+.024,z,.15,.021,.043,j%2?metal:navy)}
 rail([s*1.355,.964,-.85],[s*1.355,.996,.62],.032);
 for(let z of [-.85,.62])rail([s*1.355,.86,z],[s*1.355,1,z]);
 // port and starboard lights
 ell(s*1.19,1.105,-2.62,.09,.04,.16,s>0?rgb(0x27cc8b):red,7,4);
 // rear chrome exhaust, dark recess and edge
 tube([s*.96,.36,3.74],[s*.96,.36,3.85],.114,metal,12);
 tube([s*.96,.36,3.85],[s*.96,.36,3.865],.083,dark,12)
 }
 // Quilted engine cover
 ell(0,1.00,2.59,1.045,.125,.698,rgb(0x703824),16,8,.34);
 for(let j=-6;j<=6;j++)ell(j*.151,1.055,2.59,.078,.116,.648,j==-6||j==6?rgb(0x1c4453):ivory,10,8,.43);
 // padded rear bench
 ell(0,.58,1.24,1.155,.142,.465,ivory,18,8,.36);
 ell(0,1.007,1.63,1.168,.346,.14,navy,22,10,.37);
 ell(0,1.077,1.626,1.17,.32,.15,ivory,22,10,.38);
 rail([-1.10,1.29,1.72],[1.10,1.29,1.72],.018,wood);
 for(let x of [-.63,.63]){
 cylinder(x,.39,-.075,.13,.32,metal);
 ell(x,.70,-.034,.464,.144,.514,ivory,20,10,.49);
 ell(x,1.00,.357,.473,.497,.183,navy,20,10,.51);
 ell(x,1.047,.344,.466,.482,.199,ivory,20,10,.5);
 ell(x,1.012,.517,.35,.217,.045,rgb(0xa87b54),14,8,.5);
 for(let j=-2;j<=2;j++)rail([x-.29,1.01+j*.058,.565],[x+.29,1.01+j*.058,.565],.012,teak);
 }
 // instruments, windscreen rim and side wings
 box(0,.816,-1.337,2.43,.55,.391,wood);box(0,1.081,-1.344,2.45,.063,.411,navy);
 for(let i=-4;i<=4;i++){let x=.261*i,r=i===2?.117:.082;tube([x,.981,-1.15],[x,.981,-1.117],r,metal,14);tube([x,.981,-1.115],[x,.981,-1.1],r*.85,navy,14);
 for(let j=0;j<=10;j++){
  let a=(j/10*1.5-.75)*PI;
  rail([x+sin(a)*r*.59,.981+cos(a)*r*.59,-1.097],[x+sin(a)*r*.72,.981+cos(a)*r*.72,-1.097],.0023,j<9?ivory:red)
 }
 rail([x,.98,-1.094],[x+.041,.98+.044*cos(i),-1.094],.004,gold)}
 for(let s of [-1,1]){
 let A=[0,1.13,-1.62],B=[0,1.606,-1.296],C=[s*1.28,1.48,-.84],D=[s*1.34,1.025,-1.16],E=[s*1.38,.94,-.12];
 rail(A,D,.041);rail(B,C,.043);rail(C,D,.044);rail(C,E,.036);
 rail([s*1.31,1.22,-1.02],E,.021)
 }
 rail([0,1.13,-1.62],[0,1.606,-1.296],.034);
 for(let i=0;i<26;i++){
 let p=t=>[.61+.24*cos(t),1.07+.237*sin(t),-.797-.067*sin(t)];
 rail(p(i*TAU/26),p((i+1)*TAU/26),.023,wood);
 if(i%9==0)rail([.61,1.07,-.798],p(i*TAU/26),.024)
 }
 tube([.61,1.07,-1.24],[.61,1.07,-.735],.065,metal);
 tube([.61,1.07,-.735],[.61,1.07,-.728],.049,navy,18);
 tube([.61,1.07,-.727],[.61,1.07,-.72],.023,gold,16);
 rail([0,1.14,-2.83],[0,1.35,-4.43],.034);
 ell(0,1.298,-4.25,.093,.074,.21,metal);
 // transom flag
 rail([-.955,1,3.48],[-.955,1.86,3.72],.022);
 for(let j=0;j<3;j++){let x=-.951-j*.18;
 quad([x,1.84,3.735+j*.101],[x-.182,1.802,3.836+j*.101],[x-.182,1.49,3.805+j*.101],[x,1.52,3.70+j*.101],[rgb(0x158570),ivory,rgb(0xe93721)][j])}
 launch=finish();
 batch(0,0,4);
 const skin=rgb(0xc58256),cap=rgb(0x203948),coat=rgb(0x234a62);
 ell(.61,1.211,-.077,.326,.434,.233,coat,16,10,.8);
 ell(.61,1.465,-.092,.366,.175,.225,coat,16,8);
 for(let s of [-1,1]){
 let a=[.61+s*.27,1.432,-.113],b=[.61+s*.343,1.11,-.34],c=[.61+s*.219,1.133,-.807];
 tube(a,b,.108,coat,10,.079);tube(b,c,.078,skin,10,.047);ell(...c,.063,.074,.08,skin,8,6);
 ell(.61+s*.135,1.738,-.122,.032,.053,.032,skin,8,5)
 }
 cylinder(.61,1.51,-.111,.102,.175,skin);
 ell(.61,1.737,-.13,.145,.195,.166,skin,16,12);
 ell(.61,1.774,-.063,.145,.155,.125,rgb(0x39251a),16,10);
 ell(.61,1.846,-.124,.165,.117,.182,cap);
 ell(.61,1.836,-.297,.162,.023,.166,cap);
 ell(.61,1.733,-.261,.153,.041,.055,navy);
 driver=finish();
 batch(0,0,5);
 for(let s of [-1,1]){
  let A=[0,1.13,-1.62],B=[0,1.606,-1.296],C=[s*1.28,1.48,-.84],D=[s*1.34,1.025,-1.16],E=[s*1.38,.94,-.12];
  quad(A,B,C,D,metal);tri(C,D,E,metal)
 }
 windshield=finish()
}
function rock(x,y,z,r,h,color){
 let prev,a=rand()*TAU;
 for(let i=0;i<4;i++){
 let row=[],e=[1,.99,.75,.34][i];
 for(let j=0;j<8;j++){let u=j*PI/4+a,rad=r*e*(.855+.245*rand());
 row.push([x+sin(u)*rad,y+h*([-.5,.22,.77,1][i]+(rand()-.5)*.25),z+cos(u)*rad])}
 for(let j=0;j<8;j++)if(i){let k=(j+1)%8,t=.62+.24*sin(j*PI/4+a)+rand()*.2+.11*i;
 tri(prev[j],prev[k],row[k],shade(color,t*(.49+.15*i)));tri(prev[j],row[k],row[j],shade(color,t*(.57+.15*i)));if(i===3)tri(row[k],row[j],[x,y+h*1.05,z],shade(color,1.2))}
 prev=row
 }}
const islands=[[-62,61,34,9],[78,80,38,13],[154,104,56,16],[-163,111,63,30],[220,-94,74,28],[-268,-31,80,36],[-90,-296,54,20],[46,-367,35,10],[-302,281,65,27],[102,370,52,21],[330,239,62,15],[364,-319,32,10],[-424,-204,49,14],[-31,-90,14,5]];
function radius(i,a){return islands[i][2]*(1+.094*sin(3*a+i)+.06*cos(7*a+i*5)+.021*cos(12*a))}
function border(a){return 584+54*sin(a*4)+41*sin(a*7+3)+23*cos(a*13)}
function island(i){
 let [x,z,r,h]=islands[i];batch(x,z,r*1.5);
 let previous=[],n=52;
 for(let ring=0;ring<=8;ring++){
 let row=[],q=(ring/8);
 for(let j=0;j<n;j++){
 let a=j*TAU/n,rr=radius(i,a)*q,Y=h*(1-q*q)*(1+q*(.13*sin(5*a+i)+.069*cos(a*9-4*q)+.12*(rand()-.5)))-.15*q;
 row.push([x+sin(a)*rr,Y,z+cos(a)*rr])}
 if(ring>0)for(let j=0;j<n;j++){
 let k=(j+1)%n;
 let c=shade(rgb(ring===8?0x636453:0x44532f),.68+rand()*.4+.3*sin(j*TAU/n));
 quad(previous[j],previous[k],row[k],row[j],c)}
 previous=row}
 for(let j=0;j<n*1.7;j++){
 let a=j*TAU/(n*1.7),rr=radius(i,a)*.98,l=.83+rand()**1.5*min(3.42,r/9);
 rock(x+sin(a)*rr,.09,z+cos(a)*rr,l,l*(.35+.61*rand()),shade(rgb(0x8d8578),rand()*.51+.78));
 if(j%2===0){let p=rr+l*.94;rock(x+sin(a)*p,-.03,z+cos(a)*p,l*.56,l*(.17+.19*rand()),rgb(0x847d70))}
 }
 for(let j=0;j<r*7.3;j++){
 let a=rand()*TAU,q=sqrt(rand())*.98,l=radius(i,a)*q;
 if(i==0&&sin(a)*l>1&&cos(a)*l> -9)continue;
 trees.push([x+sin(a)*l,max(.01,h*(1-q*q)*.81-.65),z+cos(a)*l,(3.8+rand()**1.7*15.3)*min(1,r/28),4*floor(rand()*9)])
 }
 world.push(finish())
}
function station(){
 let x=-49,z=71;batch(x,z,55);
 // Cape Vela light
 cylinder(x,4,z,4.5,4,rgb(0x787869),20);
 cylinder(x,8,z,3.25,10,ivory,24,2.42);
 for(let y of [8,11.32,15.12,17.84])cylinder(x,y,z,3.31-(y-8)*.082,.14,rgb(0xd2c7b1),24);
 cylinder(x,24.23,z,2.42,.32,rgb(0x32404a),20);
 cylinder(x,25.15,z,1.91,.18,navy,20);
 cylinder(x,9.1,z,3.15,.21,red,22);

 cylinder(x,18,z,2.43,3.7,red,24,2.12);
 cylinder(x,21.7,z,2.13,3,ivory,24,1.95);
 cylinder(x,24.6,z,2.94,.52,navy,24);
 cylinder(x,25,z,1.76,2.9,rgb(0xd2ae72),16);
 cylinder(x,27.9,z,2.36,1.79,red,20,.23);
 cylinder(x,29.6,z,.13,1.25,navy,8);
 for(let j=0;j<16;j++){
 let a=j*TAU/16,b=(j+1)*TAU/16;
 cylinder(x+sin(a)*2.74,25,z+cos(a)*2.74,.054,1.21,navy,5);
 tube([x+sin(a)*2.74,26.2,z+cos(a)*2.74],[x+sin(b)*2.74,26.2,z+cos(b)*2.74],.061,navy,5);
 if(j%2==0)cylinder(x+sin(a)*1.75,25,z+cos(a)*1.75,.115,2.9,navy,5)}
 for(let i=0;i<4;i++)box(x,10+i*4,z+3.02-i*.31,.59,1.11,.32,navy);
 function hut(X,Z,y,w){
 box(X,y+1.91,Z,w,4.16,6,rgb(0xe1d2b5));box(X,y-.51,Z,w+.16,.98,6.17,rgb(0x5d5344));
 for(let i=0;i<3;i++)box(X,y+3.56-i*.18,Z+3.03,w,.125,.22,shade(wood,.73+.074*i));
 box(X,y+3.78,Z+3.07,w+.75,.22,.28,rgb(0x412720));
 box(X,y+4.71,Z+3.015,1.31,1.15,.14,rgb(0x473326));box(X,y+4.71,Z+3.11,.85,.82,.04,navy);
 box(X,y+4.71,Z+3.15,.064,.88,.03,ivory);
 for(let s of [-1,1]){
 let xx=X+w*.32*s;
 box(xx,y+2.15,Z+3.114,1.65,1.64,.103,rgb(0x583422));box(xx,y+2.15,Z+3.175,1.02,1.35,.05,rgb(0x303842));
 box(xx,y+2.15,Z+3.222,.067,1.4,.06,ivory);box(xx,y+2.22,Z+3.222,1.07,.06,.04,ivory);
 box(xx,y+1.31,Z+3.188,1.69,.15,.32,red);
 box(X+s*w*.48,y+2,Z+3.03,.21,4.1,.1,wood);

 }
 for(let s of [-1,1]){
 let x1=X+s*(w*.5+.63);
 quad([X,y+6.7,Z-3.6],[X,y+6.7,Z+3.6],[x1,y+4,Z+3.6],[x1,y+4,Z-3.6],shade(rgb(0xa53b23),1+s*.2));
 rail([X,y+6.7,Z+3.59],[x1,y+4,Z+3.59],.096,wood);
 for(let k=0;k<7;k++){
  let t=k/7;box(mix(X,x1,t),y+6.7-2.7*t,Z,.076,.116,7.28,shade(wood,.9));
 }
 for(let k=-1;k<=1;k+=2){
  box(X+s*(w*.5+.012),y+1.96,Z+k*1.37,.17,1.61,1.28,wood);
  box(X+s*(w*.5+.112),y+1.96,Z+k*1.37,.085,1.41,1.09,navy);
  box(X+s*(w*.5+.18),y+1.96,Z+k*1.37,.07,1.41,.076,ivory)
 }
 box(X+w*.32*s,y+2.2,Z+3,.98,1.37,.1,navy)}
 tri([X,y+6.68,Z+3],[X-w*.54,y+4,Z+3],[X+w*.54,y+4,Z+3],shade(ivory,.92));box(X,y+1.32,Z+3,1.46,2.64,.22,wood);
 box(X-2,y+5.69,Z-1,.85,2.3,.91,rgb(0x825a44))}
 hut(-60,83,5,12);hut(-41,79,3.6,8);
 box(-43,1,92,4,.44,18,teak);box(-51,1,103,20,.45,3,teak);box(-43,1,100,4,.44,7,teak);
 for(let j=0;j<=25;j++)box(-60.75+j*.786,1.23,103,.738,.05,3.05,shade(wood,.96+rand()*.31));
 for(let j=0;j<6;j++)cylinder(-42-j*3.65,0,104,.215,2.42,rgb(0x513522),8);
 world.push(finish());
}
function makeWorld(){
 pineTextures();makeLaunch();
 for(let i=0;i<islands.length;i++)island(i);station();
 for(let j=0;j<56;j++){
 let a=j*TAU/56,b=(j+1)*TAU/56,R=border(a),Q=border(b);
 let x=R*sin(a),z=R*cos(a),u=Q*sin(b),v=Q*cos(b);
 batch(x,z,180);
 quad([x,0,z],[u,0,v],[u*1.14,30,v*1.14],[x*1.14,30,z*1.14],rgb(0x385446));
 for(let i=0;i<65;i++){let t=rand(),d=rand()*.11;
 trees.push([mix(x,u,t)*(1+d),d*155,mix(z,v,t)*(1+d),12+rand()*21,4*floor(rand()*9)])}
 world.push(finish())}
 for(let [x,z,t] of [[92,-117,0],[-120,-146,0],[-204,303,0],[250,45,0],[22,79,1],[-21,38,1],[-77,132,1],[137,221,1],[10,-196,1]]){
 batch(0,0,20);
 if(!t){
 ell(0,.49,0,1.75,.81,4.4,ivory,14,7,.72);
 rail([0,0,0],[0,16,0],.092);
 for(let s of [-1,1]){
 let panel=(t,y)=>[s*(.18+t*(s>0?3.7:5.6))*(1-y),2.3+y*(s>0?11.8:13.35),-.95*s*sin(t*2.4)*(1-y)-s*t*1.47*(1-y)];
 for(let j=0;j<9;j++)for(let k=0;k<6;k++){
  let a=j/9,b=(j+1)/9;
  quad(panel(a,k/6),panel(b,k/6),panel(b,(k+1)/6),panel(a,(k+1)/6),shade(k===1&&s<0?rgb(0xb64d32):ivory,.8+.18*cos(j/4)+.06*(k%2)))
 }
 rail(panel(0,0),panel(1,0),.086,wood)
 }
 box(0,1.42,0,2.42,.85,4.18,navy);box(0,1.85,0,2.73,.13,4.36,ivory);
 for(let s of [-1,1])rail([s*.14,14.1,0],[s*1.42,1.26,0],.025);
 }else{
 cylinder(0,-.25,0,.52,.59,red);cylinder(0,.34,0,.38,.75,red,12,.24);cylinder(0,.63,0,.35,.19,ivory);cylinder(0,1.1,0,.114,.29,gold)}
 vessels.push({m:finish(),x,z,t})
 }
}

'use strict';
// Deep-water dispersion, phase speed sqrt(g/k). The same components drive the hull and the reflective surface.
let T=0,chop=.4,intensity=1;
const waves=[[.44,.9,15.2,.102],[-.87,.495,9.1,.071],[.18,-.984,6.3,.039],[.94,.34,3.4,.024],[-.57,.82,2.05,.015]].map(([x,z,l,h],i)=>{
 const k=TAU/l;return {kx:x*k,kz:z*k,w:sqrt(9.81*k),h,phase:i*11.64}
});
function level(x,z){
 let h=0;for(let i=0;i<waves.length;i++){let a=waves[i];h+=a.h*sin(a.kx*x+a.kz*z-a.w*T+a.phase)}
 return h*intensity
}
// Periodic short-wave slope field. Two differently scaled layers travel independently.
let nx=new Float32Array(512*512),nz=new Float32Array(512*512),foam=new Float32Array(512*512),wake=new Float32Array(512*512),sines=new Float32Array(4096),trail=[],drops=[],lastStamp=-2;
function spectrum(){
 for(let i=0;i<4096;i++)sines[i]=sin(i*TAU/4096);
 for(let j=0;j<92;j++){
 let a=rand()*TAU,len=5*21**rand(),dx=round(sin(a)*len)*8,dz=round(cos(a)*len)*8,amp=.0055*(.95-rand()*.37),p=rand()*4096|0;
 let xAmp=amp*dx/(len*8),zAmp=amp*dz/(len*8);
 for(let y=0;y<512;y++){
  let off=p+dz*y;
  for(let x=0;x<512;x++,off+=dx){let s=sines[off&4095],k=512*y+x;nx[k]+=s*xAmp;nz[k]+=s*zAmp}
 }}
 for(let j=0;j<foam.length;j++)foam[j]=rand();
}
function ripple(x,z,r,amount){
 const a=max(0,floor(x-r)),b=min(512,Math.ceil(x+r)),c=max(0,floor(z-r)),e=min(512,Math.ceil(z+r)),k=1/(r*r);
 for(let i=c;i<e;i++)for(let j=a;j<b;j++){
 let s=1-((x-j)*(x-j)+(z-i)*(z-i))*k;if(s>0)wake[(i<<9)+j]+=s*s*amount}
}
function stamp(){
 const v=abs(boat.speed),dir=boat.speed>=0?1:-1,si=sin(boat.h),co=cos(boat.h);
 if(T-lastStamp>.042&&v>.38){
  lastStamp=T;let x=boat.x-dir*si*1.2,z=boat.z+dir*co*1.2;
  trail.push({x,z,t:T,co,si,v});
  for(let i=0;i<min(17,v*1.2);i++){
   let side=rand()<.5?-1:1,l=rand()*4.0-2.2,dist=side*(1.16+rand()*.24),s=side*(.85+rand()*3.6);
   drops.push({x:boat.x+co*dist+si*l,z:boat.z+si*dist-co*l,vx:co*s+si*v*.36*dir,vz:si*s-co*v*.36*dir,t:T,y:.09+rand()*.15,up:(.52+rand()*2.3)*min(1,v*.1),size:.008+rand()*.036})
  }
 }
 while(trail.length&&T-trail[0].t>7)trail.shift();
 while(drops.length&&T-drops[0].t>1.1)drops.shift();
 wake.fill(0);
 for(let p of trail){
  let t=T-p.t,x=256+6*(p.x-boat.x),z=256+6*(p.z-boat.z),v=p.v,power=clamp(v/13)*max(0,1-t/7)**2;
  if(x< -80||z< -80||x>592||z>592)continue;
  let w=6*(1.24+t*min(4.6,.284*v+1));
  for(let side of [-1,1]){
   ripple(x+side*p.co*w,z+side*p.si*w,4.7+6*t,1.22*power);
   ripple(x+side*p.co*w*1.39,z+side*p.si*w*1.39,3.1+t*5,.28*power);
  }
  ripple(x,z,8.6+t*9,.62*power)
 }
}
function spray(){
 ctx.fillStyle='#f1feff';
 for(let p of drops){
  let age=T-p.t,y=p.y+p.up*age-age*age*4.905;
  if(y<0)continue;
  let x=p.x+age*p.vx-eyeX,z=p.z+age*p.vz-eyeZ,d=x*sy-z*cy;if(d<.3)continue;
  let sx=mid+(x*cy+z*sy)*F/d,dy=hor+(eyeY-y)*F/d,r=clamp(F*p.size/d,.45,6);
  ctx.globalAlpha=.55*clamp(y*7);ctx.beginPath();ctx.ellipse(sx,dy,r*.75,r,0,0,TAU);ctx.fill()
 }ctx.globalAlpha=1
}
function water(){
 // Project each scanline onto the lake, then perturb the planar reflection by its local surface normal.
 let sn=sin(boat.h),cs=cos(boat.h),q=4096/TAU,sx=(T*22)|0,sz=T*16|0,
 amp=.18+.47*intensity,wind=sin(.274-yaw),sunward=cos(.274-yaw),glow=clamp(sunward*2.4-1.4),
 k1=waves[0],k2=waves[1],k3=waves[2],k4=waves[3],k5=waves[4],offset1=(-k1.w*T+k1.phase)*q,offset2=(-k2.w*T+k2.phase)*q,offset3=(-k3.w*T+k3.phase)*q,offset4=(-k4.w*T+k4.phase)*q,offset5=(-k5.w*T+k5.phase)*q;
 mirror.set(pixels);
 const stride=quality===0?2:1,stepX=quality===2?1:2;
 for(let y=hor+1;y<H;y+=stride){
  let a=(y-hor)/F,d=eyeY/a,step=d/F,dx=cy*step*stepX,dz=sy*step*stepX,x=eyeX+d*sy-mid*cy*step,z=eyeZ-d*cy-mid*sy*step;
  let fine=clamp((90-d)*.014),atten=clamp(30/d,.04,1),amp0=intensity*.83*clamp(42/d,.055,1),f1=(k1.kx*x+k1.kz*z)*q+offset1,f2=(k2.kx*x+k2.kz*z)*q+offset2,f3=(k3.kx*x+k3.kz*z)*q+offset3,f4=(k4.kx*x+k4.kz*z)*q+offset4,f5=(k5.kx*x+k5.kz*z)*q+offset5;
  let df1=(k1.kx*dx+k1.kz*dz)*q,df2=(k2.kx*dx+k2.kz*dz)*q,df3=(k3.kx*dx+k3.kz*dz)*q,df4=(k4.kx*dx+k4.kz*dz)*q,df5=(k5.kx*dx+k5.kz*dz)*q;
  for(let j=0,o=y*W;j<W;j+=stepX,o+=stepX,x+=dx,z+=dz,f1+=df1,f2+=df2,f3+=df3,f4+=df4,f5+=df5){
   let X=x-boat.x,Z=z-boat.z,local=X*cs+Z*sn,long=Z*cs-X*sn;
   // Perspective-dependent footprint to avoid aliasing in the distance.
   let uu=(x*33+130000)|0,vv=(z*33+130000)|0,
    i=((uu+sx)&511)+(((vv-sz)&511)<<9),l=(((uu*2.44-sz)&511)<<9)+((vv*2.44+sx)&511);
   let u=sines[f1&4095],v=sines[f2&4095],s=sines[f3&4095],b=sines[f4&4095],e=sines[f5&4095];
   let nx0=(.019*u-.043*v+.007*s+.042*b-.026*e)*amp0+(nx[i]+nz[l]*.62*fine)*amp*atten;
   let nz0=(.038*u+.024*v-.038*s+.015*b+.038*e)*amp0+(nz[i]+nx[l]*.62*fine)*amp*atten;
   let froth=0,shadow=0;
   if(abs(X)<41&&abs(Z)<41){
    let wakeV=wake[(((Z*6+256)|0)<<9)+((X*6+256)|0)];
    let dist=local*local*.36+long*long*.044;
    shadow=clamp(1.36-.88*dist);
    if(dist<1.27)wakeV+=max(0,1-abs(dist-.8)*3.2)*(.29+.06*abs(boat.speed));
    let p=foam[i]*.23+foam[l]*.51+nx[l]*2.8+nz[i]*3.5+.23;
    froth=clamp(wakeV*p*1.18-.095)*(.63+.37*foam[i]);
    let rough=min(1.6,wakeV)*2.47;nx0+=rough*nx[l];nz0+=rough*nz[l];
   }
   let side=(nx0*cy+nz0*sy),front=(nx0*sy-nz0*cy),xray=(j-mid)/F;
   let RX=clamp((j+F*(side*(.17+a*.61)-front*xray*.46))|0,0,W-1),
   RY=clamp((y+front*F*(.49+.52*a)+side*xray*F*.36)|0,hor+1,H-1);
   let r=mirror[RY*W+RX];
   let dot=clamp((a+front*.95+side*xray)*.94/(1+xray*xray*.36)),g=1-dot;
   let fres=clamp(.255+.606*g*g*g*g+.198*front);
   let lum=clamp(.74+front*1.65+nx0*.65+.26*s-.08*e,.1,1.4);
   let darken=.88-.66*shadow;
   let red=(r&255)*fres+2*lum,green=(r>>8&255)*fres+(.92-fres)*(48+lum*66)*darken,blue=(r>>16&255)*fres+(.97-fres)*(62+lum*63)*darken;
   // Sun streak and sparse, high-intensity glints on the windward facets.
   let gl=xray*sunward-wind+side*(a+1.16),gg=a-.347+front*1.87-side*xray;
   let sp=glow/(1+(gl*gl*165+gg*gg*21));
   let hot=sp*sp*(.41+sp*sp*3.8)*(1-shadow);
   let foamLight=froth*230;
   pixels[o]=rgba((red+hot*268)*(1-froth)+foamLight,(green+hot*224)*(1-froth)+foamLight*1.07,(blue+hot*155)*(1-froth)+foamLight*1.09)
  }
  if(stepX===2){
   let end=(y+1)*W;
   for(let i=y*W+1;i<end;i+=2){
    let p=pixels[i-1],q=i+1<end?pixels[i+1]:p;
    pixels[i]=((p&q)+(((p^q)&0xfefefefe)>>>1))|0xff000000
   }
  }
 }

 if(stride===2){
   for(let y=hor+2;y<H;y+=2){
     let start=y*W,end=start+W;
     for(let i=start;i<end;i++){
       let p=pixels[i-W],q=y+1<H?pixels[i+W]:p;
       pixels[i]=((p&q)+(((p^q)&0xfefefefe)>>>1))|0xff000000;
     }
   }
 }
}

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

'use strict';
const boat={},keys=new Map(),panel=$('panel');
let orbit=-.40,targetAngle=-.40,tilt=0,drag=null,paused=false,driven=false,noticeTimer,tipsTimer,last=0,sound=false,soundCtx,audioGain,motor,hiss;
function home(){
 keys.clear();drag=null;
 Object.assign(boat,{x:0,z:160,h:.258,speed:0,lateral:0,steer:0,omega:0,y:0,roll:0,pitch:0,vy:0,vr:0,vp:0});
 orbit=targetAngle=-.40;tilt=0;driven=false;cam=0;trail.length=drops.length=0;lastStamp=-2;
 $('tips').style.opacity=1;clearTimeout(tipsTimer);
}
function toast(t){$('toast').textContent=t;$('toast').style.opacity=1;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('toast').style.opacity=0,1800)}
// Map each physical input to its action so releasing one source leaves the others held.
function holdKey(k,source){
 keys.set(source,k);
 if(!driven&&['w','a','s','d'].includes(k)){driven=true;targetAngle=0;tipsTimer=setTimeout(()=>$('tips').style.opacity=0,4900)}
}
function down(k){
 for(const action of keys.values())if(action===k)return 1;
 return 0;
}
function spring(b,name,v,target,k,dt){
 b[v]+=((target-b[name])*k-b[v]*sqrt(k)*1.55)*dt;b[name]+=b[v]*dt;
}
let lastColl=-4;
function respond(dx,dz,over){
 let b=boat,d=hypot(dx,dz)||1;b.x+=over*dx/d;b.z+=over*dz/d;
 let vel=b.speed*(dx*sin(b.h)-dz*cos(b.h))/d;
 if(vel<-.01){b.speed*=abs(vel)>.45*abs(b.speed)?-.12:.74;b.lateral=0}
 if(T-lastColl>2.8){lastColl=T;toast('Shallow water · steer away')}
}
function collision(){
 let b=boat,r=hypot(b.x,b.z),bound=border(Math.atan2(b.x,b.z))-7;
 if(r>bound)respond(-b.x,-b.z,r-bound);
 for(let i=0;i<islands.length;i++){
 let x=b.x-islands[i][0],z=b.z-islands[i][1],d=hypot(x,z);
 if(d>islands[i][2]*1.25+9)continue;
 let edge=radius(i,Math.atan2(x,z))+6.9;if(d<edge)respond(x,z,edge-d)
 }
 for(let ob of vessels){let x=b.x-ob.x,z=b.z-ob.z,d=hypot(x,z),r=ob.t?4.15:8.7;if(d<r)respond(x,z,r-d)}
 let x=b.x-clamp(b.x,-61,-40),z=b.z-clamp(b.z,83,101),d=hypot(x,z);
 if(d<5)respond(x,z,5-d)
}
function update(dt){
 let b=boat;T+=dt;intensity=mix(intensity,.095+chop*2.17,dt*1.7);
 let thrust=down('w')-down('s'),rudder=down('d')-down('a'),v=b.speed;
 let force=thrust*(thrust*v<0?9:thrust>0?6.75:2.7);
 let drag=v*(.047+.0072*abs(v)+.012*abs(b.steer)+.018*chop);
 v+=dt*(force-drag);
 if(!thrust||down(' '))v=Math.sign(v)*max(0,abs(v)-(down(' ')?14:.36)*dt);
 b.speed=clamp(v,-5.1,25.6);
 b.steer=mix(b.steer,rudder,dt*4.15);
 let turn=b.steer*(.31+min(abs(v)*.091,.48))*(v<-.1?-1:1);
 b.omega=mix(b.omega,turn,dt*3.95);
 b.h+=b.omega*dt;b.lateral=mix(b.lateral,-b.omega*v*.27,dt*2.4);
 let s=sin(b.h),c=cos(b.h);
 b.x+=(s*v+c*b.lateral)*dt;b.z+=(-c*v+s*b.lateral)*dt;
 collision();
 let p=level(b.x+s*3.38,b.z-c*3.38),q=level(b.x-s*3.18,b.z+c*3.18),
 r=level(b.x+c*1.36,b.z+s*1.36),l=level(b.x-c*1.36,b.z-s*1.36),center=level(b.x,b.z);
 let plane=clamp(abs(v)/13);
 spring(b,'y','vy',(p+q+r+l+center*2)/6+.049*plane,73,dt);
 spring(b,'roll','vr',(r-l)/2.72-.011*b.omega*v,40,dt);
 spring(b,'pitch','vp',(p-q)/6.56+.052*plane+.042*thrust*clamp(1-abs(v)/19),46,dt);
 if(!dragging()){tilt*=Math.exp(-dt*3.4);orbit+=ang(targetAngle-orbit)*(1-Math.exp(-dt*2.4))}
}
function clearSight(x,z){
 for(let i=0;i<islands.length;i++){
  let a=x-islands[i][0],b=z-islands[i][1];if(a*a+b*b<(islands[i][2]*1.23+6)**2&&hypot(a,b)<radius(i,Math.atan2(a,b))+3.75)return false}
 return hypot(x,z)<border(Math.atan2(x,z))-6
}
function camera(){
 let b=boat,A=W/H,small=clamp((1.18-A)*1.25),v=abs(b.speed)/25;
 yaw=b.h+orbit-b.omega*.17;cy=cos(yaw);sy=sin(yaw);
 F=H*(.938-.14*small-.075*v);
 hor=round(H*(.369-.027*small-tilt*.147));
 let dist=11.56+3.4*small+v*1.64,height=4.06+.7*small+tilt*2.12;
 if(cam===2){dist=19+3*small;height=9.5+tilt*3;hor=round(H*(.176-tilt*.12));F*=.95}
 if(cam===1){yaw=b.h+clamp(orbit,-1.34,1.34);cy=cos(yaw);sy=sin(yaw);F*=.65;
  eyeX=b.x+.61*cos(b.h)-.09*sin(b.h);eyeZ=b.z+.61*sin(b.h)+.09*cos(b.h);eyeY=b.y+1.80+b.roll*.61;
  hor=round(H*(.347+b.pitch*.56+tilt*.18));return}
 let k=1;
 while(k>.51&&!clearSight(b.x-dist*sy*k,b.z+dist*cy*k))k-=.05;
 eyeX=b.x-dist*sy*k;eyeZ=b.z+dist*cy*k;eyeY=height*k+b.y*.21*(gpu?1:clamp(abs(b.speed)));
 F*=.5+.5*k
}
// Cache only stationary scenery. Wave shading, the boat, buoys, sailboats and spray stay live.
let stillLake=null;
function fixedScene(invert){
 flip=invert?-1:1;depth.fill(0);
 for(let i=0;i<islands.length;i++)draw(world[i]);
 if(!invert&&quality)stoneDetail();
 for(let i=islands.length;i<world.length;i++)draw(world[i]);
 renderTrees()
}
function stoneDetail(){
 // Reconstruct visible shore coordinates from reciprocal depth, with a tiled granite grain.
 for(let y=max(0,hor-round(F*.47));y<min(H,hor+round(F*.53));y++){
  const yy=(hor-y)/F;
  for(let x=0,o=y*W;x<W;x++,o++){
   if(depth[o]<.0046)continue;
   const d=1/depth[o],dx=(x-mid)*d/F,px=eyeX+cy*dx+sy*d,pz=eyeZ+sy*dx-cy*d,py=eyeY+yy*d;
   let i=floor((px+.77*pz)*29)&511,j=floor((py-.42*pz+.37*px)*32)&511,n=(j<<9)+i;
   let lum=.88+nx[n]*1.64+nz[n]*1.46+foam[n]*.2+.11*sines[((px+py*4.5+pz)*740)&4095];
   let wet=.54+.46*clamp(py*.74);
   pixels[o]=shade(pixels[o],mix(lum*wet,1,clamp((d-101)*.01)))
  }
 }
}
function trafficScene(invert){
 flip=invert?-1:1;
 for(let ob of vessels)draw(ob.m,ob.x,level(ob.x,ob.z)*.8,ob.z,.38,.035*sin(T*1.32+ob.x),.039*cos(T*1.67+ob.x),true);
 let b=boat;
 draw(launch,b.x,b.y,b.z,b.h,b.pitch,b.roll,true);
 if(cam!==1)draw(driver,b.x,b.y,b.z,b.h,b.pitch,b.roll,true)
}
function tone(){
 if(light===1){
 for(let i=0;i<pixels.length;i++){
 let v=pixels[i],r=v&255,g=v>>8&255,b=v>>16&255;
 pixels[i]=rgba(r*.94+g*.28+10,g*.69+r*.126,b*.56+36)
 }
 }else if(light===2){
 for(let i=0;i<pixels.length;i++){
 let v=pixels[i],g=v>>8&255;
 let fog=i<hor*W?.64:.095+.46*max(0,1-(i/W-hor)*5/H);
 if(depth[i]>0)fog=clamp(.019/depth[i],0,.73);
 pixels[i]=blend(blend(v,rgba(g,g,g),.51),0xffd5cfc4,fog)
 }}
}
function software(){
 let fixed=cam!==1&&!dragging()&&abs(boat.speed)<.03&&abs(boat.lateral)<.01&&abs(boat.omega)<.001&&abs(targetAngle-orbit)<.001;
 let key=fixed?[W,H,hor,cam,quality,round(eyeX*16),round(eyeZ*16),round(eyeY*8),round(yaw*2000)].join('/'):null;
 if(!fixed)stillLake=null;
 if(fixed&&stillLake?.key===key){
  pixels.set(stillLake.mirror);depth.set(stillLake.backZ)
 }else{
  backdrop();fixedScene(true);
  if(fixed)stillLake={key,mirror:pixels.slice(),backZ:depth.slice()}
 }
 trafficScene(true);water();
 if(fixed&&stillLake.front){
  depth.set(stillLake.frontZ);
  const col=stillLake.front;
  for(let i=0;i<pixels.length;i++)if(depth[i])pixels[i]=col[i]
 }else{
  fixedScene(false);
  if(fixed){stillLake.front=pixels.slice();stillLake.frontZ=depth.slice()}
 }
 trafficScene(false);tone();if(quality)softEdges();
 ctx.putImageData(frame,0,0);spray()
}
function render(){
 camera();stamp();
 if(gpu)gpu.paint();
 else software()
 instruments();if(sound)audioTick()
}
function tick(now){
 let raw=(now-last)/1000;last=now;
 if(!paused){
 let t=min(.38,max(0,raw)),steps=Math.ceil(t*70);
 for(let i=0;i<steps;i++)update(t/steps);
 if(gpu)gpu.adapt(raw);
  render() }
 requestAnimationFrame(tick)
}
function toggleSound(){
 if(!soundCtx){
  try{soundCtx=new (window.AudioContext||window.webkitAudioContext)()}catch(e){toast('Audio unavailable');return}
  audioGain=soundCtx.createGain();audioGain.gain.value=0;audioGain.connect(soundCtx.destination);
  motor=soundCtx.createOscillator();motor.type='triangle';let volume=soundCtx.createGain();volume.gain.value=.18;motor.connect(volume).connect(audioGain);motor.start();
  let buf=soundCtx.createBuffer(1,3*soundCtx.sampleRate,soundCtx.sampleRate),data=buf.getChannelData(0);
  for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
  let noise=soundCtx.createBufferSource(),filter=soundCtx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=1420;
  noise.buffer=buf;noise.loop=true;hiss=soundCtx.createGain();noise.connect(filter).connect(hiss).connect(audioGain);noise.start()
 }
 sound=!sound;if(sound)soundCtx.resume();$('audio').setAttribute('aria-pressed',sound);
 $('audio').querySelector('use').setAttribute('href',sound?'#sound':'#mute');loudness()
}
function loudness(){if(audioGain)audioGain.gain.setTargetAtTime(sound&&!paused&&!document.hidden?.64:0,soundCtx.currentTime,.05)}
function audioTick(){let t=soundCtx.currentTime,v=abs(boat.speed);motor.frequency.setTargetAtTime(31+v*3.44+2.5*sin(T*3)+down('w')*19,t,.12);hiss.gain.setTargetAtTime(.067+v*.012+.028*sin(T*1.6),t,.19)}
function dragEnd(){drag=null;if(driven||cam===1)targetAngle=0;else targetAngle=-.40}
function dragging(){return drag!==null}
screenCanvas.onpointerdown=e=>{screenCanvas.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,a:orbit,t:tilt,id:e.pointerId}};
screenCanvas.onpointermove=e=>{if(drag&&drag.id===e.pointerId){orbit=drag.a-(e.clientX-drag.x)/innerWidth*5.4;tilt=clamp(drag.t+(e.clientY-drag.y)/innerHeight*1.7,-.53,.86)}};
screenCanvas.onlostpointercapture=dragEnd;
function switchCam(c=(cam+1)%3){cam=c;tilt=orbit=targetAngle=0;toast(['Chase camera','At the helm','Wide camera'][c]);if(paused)render()}
function dialogMode(mode){
 if(!mode){panel.close();paused=false;loudness();return}
 keys.clear();paused=true;loudness();
 for(let option of ['options','menu','mapview'])$(option).hidden=mode!==option;
 $('paneltitle').textContent={menu:'Paused',options:'Settings',mapview:'Lake Vela'}[mode];
 $('reset').hidden=mode==='mapview';
 if(mode==='mapview')mapDraw(true);
 if(mode==='options'){pick('quality',quality);pick('light',light);pick('cameras',cam)}
 if(!panel.open)panel.showModal();
 else if(mode==='options')$('waves').focus()
}
function pick(id,active){Array.from($(id).children).forEach((el,i)=>{el.classList.toggle('picked',i===active);el.setAttribute('aria-pressed',i===active)})}
function choices(id,fn){Array.from($(id).children).forEach((el,i)=>el.onclick=()=>{pick(id,i);fn(i)})}
choices('quality',i=>{quality=i;size();render()});
choices('light',i=>{light=i;render()});choices('cameras',switchCam);
$('waves').oninput=()=>{chop=Number($('waves').value)/100;$('waveText').textContent=chop<.2?'Calm':chop<.6?'Gentle':chop<.82?'Choppy':'Rough'};$('waves').oninput();
$('hold').onclick=()=>dialogMode('menu');$('view').onclick=()=>switchCam();$('tune').onclick=$('opts').onclick=()=>dialogMode('options');$('chart').onclick=()=>dialogMode('mapview');
$('audio').onclick=toggleSound;$('resume').onclick=$('exit').onclick=()=>dialogMode();
panel.oncancel=e=>{e.preventDefault();dialogMode()};$('reset').onclick=()=>{home();dialogMode();toast('Returned to Vela Point')};
panel.onclick=e=>{if(e.target===panel){let r=panel.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialogMode()}};
const keySource=e=>e.code||e.key.toLowerCase();
function code(e){return ({ArrowUp:'w',ArrowDown:'s',ArrowLeft:'a',ArrowRight:'d'}[e.key]||e.key.toLowerCase())}
window.addEventListener('keydown',e=>{
 if(e.defaultPrevented||e.isComposing||e.ctrlKey||e.metaKey||e.altKey)return;
 if(e.target?.closest?.('input,textarea,select,[contenteditable="true"]'))return;
 let k=code(e);
 if(k===' '&&e.target?.closest?.('button,a'))return;
 if(paused){if(k==='p'&&!e.repeat)dialogMode();return}
 if(['w','a','s','d',' '].includes(k)){e.preventDefault();if(!e.repeat)holdKey(k,keySource(e));return}
 if(e.repeat)return;
 if(k==='h'){
  const hud=$('hud');
  hud.inert=hud.classList.toggle('hidden');
 }
 if(k==='c')switchCam();if(k==='m')toggleSound();
 if(k==='r'){home();toast('Returned to Vela Point')}
 if(k==='p'||k==='escape'){e.preventDefault();dialogMode('menu')}
 if(k==='l'){e.preventDefault();dialogMode('mapview')}
});
window.addEventListener('keyup',e=>keys.delete(keySource(e)));
window.addEventListener('blur',()=>{keys.clear();dragEnd()});
document.addEventListener('visibilitychange',()=>{if(document.hidden){keys.clear();dragEnd()}last=performance.now();loudness()});
for(let b of document.querySelectorAll('[data-key]')){
 b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);holdKey(b.dataset.key,e.pointerId)};
 b.onlostpointercapture=e=>keys.delete(e.pointerId)}
window.onresize=()=>{size();if(sky)render()};

const goldHud='#ffa04c',whiteHud='#f4ffff';
function disk(g,x,y,r,c,stroke,width=1){g.beginPath();g.arc(x,y,r,0,TAU);if(c){g.fillStyle=c;g.fill()}if(stroke){g.strokeStyle=stroke;g.lineWidth=width;g.stroke()}}
function path(g,pts,c,fill=null,w=2){g.beginPath();for(let i=0;i<pts.length;i++){let p=pts[i];if(i===0)g.moveTo(...p);else g.lineTo(...p)}
 if(fill){g.closePath();g.fillStyle=fill;g.fill()}if(c){g.strokeStyle=c;g.lineWidth=w;g.stroke()}}
let prevMap=0;
function mapDraw(big=false){
 const g=$(big?'large':'map').getContext('2d'),size=big?800:400,r=size/2,b=boat;
 g.clearRect(0,0,size,size);g.save();g.translate(r,r);
 disk(g,0,0,r-8,'#062532bb','#ffffffb8',2);disk(g,0,0,r-18,'#143f4cc7','#b6d9dc55',2);
 g.beginPath();g.arc(0,0,r-19,0,TAU);g.clip();
 g.save();
 let scale=big?.55:1.08;
 g.scale(scale,scale);
 if(!big){g.rotate(-b.h);g.translate(-b.x,-b.z)}
 for(let x=-720;x<=720;x+=50){
 path(g,[[x,-720],[x,720]],'#b1ebf21d',null,1.4);path(g,[[-720,x],[720,x]],'#b1ebf21d',null,1.4)}
 let pts=[];
 for(let k=0;k<=144;k++){let a=k*TAU/144;pts.push([sin(a)*border(a),cos(a)*border(a)])}
 g.beginPath();g.moveTo(...pts[0]);for(let p of pts)g.lineTo(...p);g.closePath();g.strokeStyle='#cbd3a9';g.lineWidth=3;g.stroke();g.rect(-820,-820,1640,1640);g.fillStyle='#738e74';g.fill('evenodd');
 for(let i=0;i<islands.length;i++){
 let [x,z]=islands[i];
 if(!big&&hypot(b.x-x,b.z-z)>200+islands[i][2])continue;
 for(let l=3;l>=0;l--){
 let ring=[];
 for(let k=0;k<=48;k++){let a=k*TAU/48,d=radius(i,a)+l*6;
 ring.push([x+sin(a)*d,z+cos(a)*d])}
 path(g,ring,l?'#8bc2b74d':'#bed2ab',l?'#36898b33':'#829f7b',l?1.4:2.5)
 }}
 for(let v of vessels)disk(g,v.x,v.z,big?5:3.2,v.t?goldHud:whiteHud);
 let s=big?13:8;path(g,[[-49,71-s],[-49+s,71],[-49,71+s],[-49-s,71]],whiteHud,goldHud,1.7);
 g.restore();
 if(big){g.translate(b.x*scale,b.z*scale);g.rotate(b.h)}
 else{
 disk(g,0,0,87,null,'#ffffff38',1.5);
 g.save();g.rotate(-b.h);g.fillStyle=whiteHud;g.font='bold 30px Mono';g.textAlign='center';g.translate(0,-145);g.rotate(b.h);g.fillText('N',0,10);g.restore()
 }
 let grad=g.createLinearGradient(0,0,0,-104);grad.addColorStop(0,'#fff3b967');grad.addColorStop(1,'#ffffff00');path(g,[[0,0],[-48,-104],[48,-104]],null,grad);
 path(g,[[0,-27],[18,21],[0,13],[-18,21]],'#fffef0','#ff8b32',3);g.restore();
 if(!big){g.save();g.translate(r,r);for(let i=0;i<72;i++){g.rotate(TAU/72);path(g,[[0,-191],[0,i%9===0?-177:-185]],'#ffffffac',null,i%9===0?4:1.4)}g.restore()}
}
function instruments(){
 let b=boat,kn=abs(b.speed)*1.94384;
 if(T-prevMap>.066||prevMap===0){mapDraw();prevMap=T}
 $('reading').textContent=String(round(kn)).padStart(2,'0');$('gear').textContent=kn<.42?'N':b.speed>0?'D':'R';
 let g=$('gauge').getContext('2d');
 g.clearRect(0,0,430,380);g.save();g.translate(215,201);
 let begin=-PI*.25,end=PI*1.25;
 let grad=g.createRadialGradient(0,0,4,0,0,182);grad.addColorStop(0,'#09212e17');grad.addColorStop(.9,'#031d2a4f');grad.addColorStop(1,'#031d2a00');disk(g,0,0,182,grad);
 function arc(rad,p,color,w){g.beginPath();g.arc(0,0,rad,PI+begin,PI+begin+(end-begin)*p);g.strokeStyle=color;g.lineWidth=w;g.stroke()}
 arc(177,1,'#ffffff96',3);arc(178,max(.015,kn/50),goldHud,8);
 for(let i=0;i<=50;i++){
 let a=mix(begin,end,i/50),x=-cos(a),y=-sin(a),r=i%5===0?141:154;
 path(g,[[x*r,y*r],[x*165,y*165]],(i<=kn||i>=46)?goldHud:whiteHud,null,i%5?2.4:4.3);
 }
 g.restore();g=$('compass').getContext('2d');g.clearRect(0,0,720,125);
 let bearing=((b.h*180/PI%360)+360)%360;
 g.save();g.textAlign='center';g.fillStyle=whiteHud;g.font='bold 27px Mono';
 for(let i=-18;i<=18;i++){
  let degree=i*5+floor(bearing/5)*5,x=360+(degree-bearing)*4.44;
  g.globalAlpha=clamp((358-abs(x-360))/98);
  path(g,[[x,32],[x,degree%15===0?53:42]],whiteHud,null,degree%15===0?3:2);
  if(degree%45===0)g.fillText(['N','NE','E','SE','S','SW','W','NW'][(degree/45+8)%8],x,24)
 }
 g.restore();path(g,[[360,54],[350,69],[370,69]],null,goldHud);g.font='bold 30px Mono';g.fillStyle=whiteHud;g.textAlign='center';g.fillText(String(round(bearing)%360).padStart(3,'0')+'°',360,107)
}
async function boot(){
 let img=new Image();img.src='range.jpg';
 size();home();await img.decode();getSky(img);makeWorld();spectrum();
 try{gpu=startGPU();if(gpu)size()}catch(e){console.warn('Using CPU renderer',e);$('ocean')?.remove();gpu=null;size()}
 document.fonts.load('16px Mono');render();last=performance.now();
 $('boot').style.opacity=0;setTimeout(()=>$('boot').remove(),700);
 requestAnimationFrame(tick)
}
boot().catch(err=>{$('bootmsg').textContent=err.message;console.error(err)})


})();
