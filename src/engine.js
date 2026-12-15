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
