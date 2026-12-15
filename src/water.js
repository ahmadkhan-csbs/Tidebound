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
