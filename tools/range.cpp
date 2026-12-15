// Cylindrical far-field renderer. Distances and heights below are normalized by range.
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <algorithm>
using namespace std;
double r[1024][1024];
double sat(double x){return clamp(x,0.,1.);}
double sm(double x){return x*x*(3-2*x);}
double lerp(double a,double b,double t){return a+(b-a)*t;}
double N(double x,double y){
 int u=floor(x),v=floor(y); x=sm(x-u); y=sm(y-v);
 int a=u&1023,b=(u+1)&1023,c=v&1023,d=(v+1)&1023;
 return lerp(lerp(r[c][a],r[c][b],x),lerp(r[d][a],r[d][b],x),y);
}
double noise(double x,double y,int k=7,double amp=.51){
 double sum=0,w=.5;
 for(int i=0;i<k;i++){sum+=w*N(x,y);double t=x;x=1.72*x-1.09*y+32.4;y=1.72*y+1.09*t+5.1;w*=amp;}return sum;
}
struct C{double r,g,b;
 C operator+(C a)const{return {r+a.r,g+a.g,b+a.b};}
 C operator*(double a)const{return {r*a,g*a,b*a};}};
C mix(C a,C b,double f){f=sat(f);return a*(1-f)+b*f;}
const int W=8192,H=1100;const double pi=M_PI,scale=W/(pi*2);
unsigned char pic[H][W][3];
void put(int x,int y,C col){int i=0;double d=N(x*57,y*13)*.85;for(double c:{col.r,col.g,col.b})pic[y][x][i++]=int(clamp(c+d,0.,255.));}
double ridge(double x,double y){
 double w=.46,s=0;
 for(int j=0;j<8;j++){double m=abs(N(x,y));s+=w*(.46-m);double t=x;x=x*1.81-y*.99+12.1;y=t*.99+y*1.81-9.5;w*=.52;}return s;
}
double terrain(double x,double z,int k){
 double d=sqrt(x*x+z*z),X=x*5+k*25,Z=z*5;
 double t=N(X*.49,Z*.49),b=noise(X*.71,Z*.71,4);
 double g=0.2*noise(X*1.6,Z*1.6,4);
 double out=0.127+.103*t+.04*b+.181*ridge(X*1.08+g*.5,Z*1.08+b*.12);
 out+=.105*max(0.,1.-abs(x+.19)*4.5-abs(z-.95)*2.)*(k==0);
 out+=.097*max(0.,1.-abs(x-.44)*6-abs(z-.99)*2.)*(k==0);
 if(k==1)out=.085+.074*t+.048*b+.113*ridge(X*1.1+g*.42,Z*1.1);
 if(k==2)out=.041+.037*t+.03*b+.037*ridge(X*1.4,Z*1.4)+.0009*N(x*2200,z*2200);
 return out-(d-1)*(d-1)*1.65;
}
int main(){
 srand(142);for(auto &a:r)for(auto &b:a)b=2.*rand()/RAND_MAX-1;
 #pragma omp parallel for schedule(dynamic,8)
 for(int i=0;i<W;i++){
 double a=(i-W/2)/scale,S=sin(a),Cz=cos(a);
 double glow=pow(max(0.,cos(a-.49)),7.);
 for(int y=0;y<H;y++){
 double h=(H-1-y)/scale;
 double px=S/(h+.055),py=Cz/(h+.055);
 double q=noise(px*.64,py*.64,8,.56);
 double edge=noise(px*1.9+31,py*1.9,7,.58);
 C blue=mix({237,244,234},{36,131,201},1.-exp(-h*4.2));
 blue=mix(blue,{12,84,154},sat((h-.15)*.95));
 double clouds=sat((q+.13*edge-.055)*4.1)*sat(h*10.);
 C sky=mix(blue,mix({195,211,224},{255,255,249},.65+edge*.7+q*.32),clouds);
 sky=mix(sky,{255,249,224},.47*glow*exp(-h*1.85));
 put(i,y,sky);
 }
 for(int k=0;k<3;k++){
 int old=H;
 for(double d=.61;d<1.41;d+=.00041){
 double x=S*d,z=Cz*d,h=terrain(x,z,k);int yy=H-1-int(h*scale/d);
 if(yy>=old||yy<0)continue;
 double dx=(terrain(x+.0011,z,k)-h)/.0011,dz=(terrain(x,z+.0011,k)-h)/.0011;
 double up=1/sqrt(1+dx*dx+dz*dz);
 double lum=max(0.,up*(.52-dx*.77-dz*.38));
 double shade=1.;
 if(lum>0.01)for(double l=.002;l<.22;l*=1.65){
 double fall=h+.53*l-terrain(x+.77*l,z+.38*l,k);
 shade=min(shade,.15+.85*sat(.44+6*fall/l));
 }
 lum*=shade;
 double ta=1.1*noise(x*58,z*58,5)+.38*noise(x*290,z*290,3);
 double rough=.12*N(x*2150,z*2150);
 double snow=sat(((h+.012*ta+.023*up-.134)*42))*sat((up+ta*.22+rough-.20)*5);
 C col=C{39,52,69}+C{144,116,90}*(lum*(1+ta*.42+rough));
 col=mix(col,C{23,57,60}+C{70,76,37}*(lum+ta*.23+rough*1.5),sat((.106-h+.012*ta)*50)*sat(up*2));
 if(k==0)col=mix(col,C{128,162,204}+C{144,116,78}*(lum*1.48+ta*.1),snow);
 if(k==2)col=C{12,42,44}+C{56,66,29}*(lum+ta*.23+rough);
 double fog=(k==0?.23:k==1?.20:.085)+.30*exp(-max(0.,h)*16)+.105*glow;
 col=mix(col,mix({157,200,226},{244,231,202},glow*.68),fog);
 for(int y=yy;y<old;y++)put(i,y,col);
 old=yy;
 }
 }
 }
 printf("P6\n%d %d\n255\n",W,H);fwrite(pic,1,sizeof pic,stdout);
}
