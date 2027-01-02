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

