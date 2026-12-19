vec2 route(float z){
 return vec2(1.26*sin(z*.153)+.45*cos(.32*z),1.35*sin(z*.212));
}
vec3 tunnel(vec2 uv,float tm){
 float v=tm-6.;
 float zcam=8.*v+3.*v*v+8.*pow(v/2.25,6.);
 float roll=.68*v+.58*sin(v*3.);
 vec2 st=rot(roll)*uv*(1.26+.18*sin(3.6*v));
 vec2 pos=route(zcam);
 vec2 aim=(route(zcam+3.6)-pos)/3.6;
 vec2 ray=st+aim;
 vec3 c=vec3(0.);
 float depth=0.;
 vec3 light=vec3(0.);
 float peak=S(1.57,2.25,v);
 for(int i=0;i<90;i++){
 float id=floor(zcam/.285)+1.+float(i);
 float z=id*.285;
 float d=z-zcam;
 vec2 p=pos+d*ray-route(z);
 float l=length(p);
 float a=atan(p.y,p.x)+z*.59-.94*tm+.45*sin(z*.5);
 float x=fract(a*1.9098593);
 float seed=hash(vec2(id,floor(a*1.9098593)));
 float r=1.42+.14*sin(3.*a-z)+.32*x+.086*cos(6.*a+tm)+.08*sin(id*.94);
 float w=l-r;
 vec3 tint=mod(id,9.)<3.?gold:ice;
 float f=exp(-.115*d)*S(0.,.3,d);
 float on=S(.01,.06,x)*S(1.,.985,x);
 if(mod(id,5.)<1.){
 light+=f*tint*(.19*exp(-abs(w)*8.)+2.25*exp(-abs(w)*155.))*on;
 }
 if(w>0.&&on>.05){
 float m=sin(6.*a+z-.43*tm)*.5+.5;
 vec3 rim=mix(ice,whiteHot,m);
 vec3 base=rim*(.004+.056*pow(m,8.)+.04*seed)*(.32+.68*x);
 base+=tint*exp(-w*56.)*(.34+seed);
 base+=ice*.4*S(.014,.001,abs(w-.06));
 base+=rim*1.4*S(.01,.002,abs(w-.018));
 base+=gold*4.*S(.022,.006,abs(w-.114))*S(.33,.36,seed);
 base+=rim*.43*S(.03,.008,abs(x-.9));
 base*=.32+.68*S(.02,.15,x);
 c=base*f;depth=d;break;
 }
 }
 float l=length(st);
 c+=light+(.003+peak*peak*.19)*gold/(.004+l*l);
 c+=whiteHot*(.001+peak*peak*.049)/(.0003+l*l);
 c+=ice*.004;
 for(int i=0;i<4;i++){
 float layer=float(i);
 float a=(atan(st.y,st.x)/TAU+.5)*63.+layer*4.3;
 float seed=hash(vec2(floor(a),layer));
 float z=fract(seed*13.+v*(.72+layer*.18)+.4*v*v);
 float lambda=.086+z*z*z;
 float w=abs(fract(a)-.5)*l;
 c+=mix(ice,whiteHot,seed)*3.1*exp(-w*152.-abs(l-lambda)*19.)*S(.29,.54,seed)*S(0.,.45,z);
 }
 return c;
}
