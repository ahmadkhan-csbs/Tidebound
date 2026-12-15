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
