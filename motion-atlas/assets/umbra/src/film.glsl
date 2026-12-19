uniform sampler2D ns;
uniform float weight;
const vec3 ice=vec3(.26,.63,1.);
const vec3 gold=vec3(1.,.235,.038);
const vec3 whiteHot=vec3(1.,.66,.33);
mat2 rot(float x){return mat2(cos(x),sin(x),-sin(x),cos(x));}
float noise(vec3 p){
 vec3 f=fract(p);f=f*f*(3.-2.*f);p=floor(p);
 vec2 v=textureLod(ns,(p.xy+vec2(17,37)*p.z+f.xy+.5)/256.,0.).rg;
 return mix(v.x,v.y,f.z);
}
float fb(vec3 p){
 float f=0.,a=.53;
 for(int i=0;i<6;i++){f+=a*noise(p);p=p.zxy*2.07+12.;a*=.495;}
 return f;
}
float sq(float x){return x*x;}
vec3 stars(vec3 r){
 vec2 u=r.xy/(.25+abs(r.z));
 vec3 c=vec3(0.);
 for(int i=0;i<3;i++){
 vec2 p=u*(i==0?63.:i==1?139.:265.);
 vec2 g=floor(p);
 float h=hash(g);
 vec2 q=fract(p)-.2-.6*vec2(hash(g+.22),hash(g+4.1));
 float l=dot(q,q);
 float d=float(i+1);
 c+=mix(ice,vec3(1.,.83,.69),hash(g+.55))*(exp(-l*340./(d*d))+.09*exp(-l*30.))*pow(h,24.)*2.4/(d*d);
 }
 return c;
}
vec3 sky(vec3 r,float tm){
 vec3 u=normalize(vec3(r.xy,-abs(r.z)));
 u.xy=rot(.48)*u.xy;
 float f=fb(u*4.+5.);
 float band=exp(-abs(u.y+.07+.43*(f-.5))*6.);
 float val=fb(u*10.+2.*f);
 vec3 c=mix(vec3(.002,.006,.018),vec3(.055,.135,.22),sq(val)*band*1.8);
 c+=ice*pow(val,6.)*band*2.;
 c+=stars(r)*(.16+band);
 return c;
}
vec3 sun(vec3 r,float tm,float size){
 vec2 u=(r.xy/max(.01,-r.z)-vec2(0.,.247))/size;
 float l=length(u);
 float a=atan(u.y,u.x);
 vec3 dir=vec3(cos(a),sin(a),0.);
 vec3 pos=dir*3.1+vec3(0,0,l*.95-tm*.25);
 float n=fb(pos*2.);
 float m=fb(pos*vec3(6.,6.,2.)+3.*n);
 float fuzz=.012*sq(n+.25)*m;
 float d=l-1.-fuzz;
 vec3 c=sky(r,tm)*.36;
 float y=abs(r.y);
 float horizon=exp(-y*10.);
 c+=mix(vec3(.07,.14,.26),vec3(1.,.18,.035),exp(-abs(r.x)*4.))*horizon*(.12+.37*sq(fb(vec3(r.x*4.,r.y*55.,tm*.04))));
 vec3 limb=mix(vec3(.98,.104,.012),whiteHot,sq(m));
 float plasma=(.07+.93*n*n)*(.3+1.9*m);
 c+=limb*exp(-max(d,0.)*(3.8-2.4*n))*plasma*.64;
 c+=gold*exp(-max(d,0.)*12.)*plasma;
 c+=gold*exp(-max(d,0.)*34.)*m*3.;
 vec3 dark=vec3(.0006,.001,.0025)+ice*.0015*sq(l)+horizon*vec3(.14,.031,.01);
 c=mix(dark,c,S(-.004,.004,d));
 c+=limb*(1.+2.*n)*exp(-abs(d)*95.);
 c+=vec3(1.,.57,.26)*exp(-abs(d)*360.)*5.;
 float k=tm>=12.?1.25+.47*(tm-12.):2.4-tm*1.09;
 vec2 delta=u-vec2(cos(k),sin(k));
 float h=length(delta);
 c+=whiteHot*(.016/(.001+h*h)+.15*exp(-abs(delta.y)*170.-abs(delta.x)))*S(.1,.4,l);
 return c;
}
vec3 studio(vec3 r,float tm){
 vec3 u=r;
 u.xy=rot(.2*tm-.6)*u.xy;
 u.xz=rot(tm*.7)*u.xz;
 float k=u.y+.22*sin(4.*u.x+tm)*cos(3.*u.z);
 vec3 c=vec3(.0005,.001,.003);
 c+=ice*(1.4*exp(-abs(k-.36)*10.)+.15*exp(-abs(k-.6)*3.))*(.54+.45*u.x);
 c+=vec3(.79,.91,1.)*S(.095,.07,abs(k-.42))*(.12+3.*S(-.55,.8,u.z));
 c+=gold*(.26+sq(u.x+.56))*exp(-abs(k+.23)*8.);
 c+=whiteHot*4.*S(.044,.017,abs(k+.235));
 c+=ice*4.*S(.024,.012,abs(k-.73));
 c+=gold*2.*S(.012,.004,abs(k+.33));
 c+=whiteHot*.16*exp(-sq((u.y+.87)*10.));
 return c;
}
float seaH(vec2 p,float tm,int oct){
 vec2 q=p*vec2(.73,1.);
 float h=0.,a=.19;
 for(int i=0;i<oct;i++){
 float k=noise(vec3(q+vec2(.18,-.36)*tm,tm*.18));
 float j=noise(vec3(q*.89+vec2(-.27,.22)*tm,tm*.24+32.));
 h+=a*(pow(.08+(k+j)*.86,2.)-.85);
 q=rot(1.14)*q*2.13+33.;a*=.355;tm*=1.27;
 }
 if(tm<3.){
 float r=length(p);
 float d=r-.45-1.45*(tm-1.);
 h+=.135*cos(d*16.)*exp(-d*d*3.)*S(.64,1.22,tm)*S(3.,1.36,tm);
 }
 return h;
}
vec3 ocean(vec2 uv,float tm,bool end){
 float v=end?tm-12.:tm;
 float push=end?0.:pow(sat((v-1.8)/1.22),4.);
 float zoom=end?1.21-.942*exp(-v*3.45)-.093*exp(-v*.76):1.24-v*.084-.19*push;
 float pitch=end?.241:.112+.05*tm+.03*push;
 vec3 ro=vec3(0.,end?1.65:.49+.47*S(0.,2.4,tm)+.55*push,end?tm*.45:6.8-1.13*tm-2.67*push);
 vec3 rd=normalize(vec3(rot(end?0.:.082*exp(-1.6*tm)-.025)*uv*zoom,-1.));
 rd.yz=rot(pitch)*rd.yz;
 float size=end?.142:.206+.019*sin(tm);
 vec3 cen=vec3(0.,-.5+2.09*S(.55,2.48,v)+.07*sin(5.*tm),0.);
 float radius=.49;
 vec3 oc=ro-cen;
 float b=dot(rd,oc),disc=b*b-dot(oc,oc)+radius*radius;
 float ball=(!end&&disc>0.&&b<0.)?-b-sqrt(disc):1e4;
 if(ball<1e3&&(ro+ball*rd).y>seaH((ro+ball*rd).xz,tm,6)){
 vec3 p=ro+ball*rd;
 vec3 n=normalize(p-cen);
 vec3 ref=reflect(rd,n);
 float rim=pow(1.-max(0.,dot(n,-rd)),3.);
 vec3 col=studio(ref,tm)*.33+rim*(gold*1.2+ice*.27);
 if(ref.z<-.1)col+=sun(ref,tm,size)*.21;
 return col;
 }
 vec3 c=sun(rd,tm,size);
 if(rd.y>=-.0001)return c;
 float far=min(350.,-(ro.y+.5)/rd.y);
 float near=0.;
 float hn=ro.y,hf=ro.y+far*rd.y-seaH((ro+rd*far).xz,tm,5);
 if(hf>0.)return c;
 vec3 p=ro;
 for(int j=0;j<10;j++){
 float mid=mix(near,far,clamp(hn/(hn-hf),.075,.925));
 p=ro+rd*mid;
 float hm=p.y-seaH(p.xz,tm,5);
 if(hm>0.){near=mid;hn=hm;}else{far=mid;hf=hm;}
 }
 float eps=.004+.0017*far;
 vec2 e=vec2(eps,0);
 vec3 n=normalize(vec3(seaH(p.xz-e,tm,8)-seaH(p.xz+e,tm,8),eps*2.,seaH(p.xz-e.yx,tm,8)-seaH(p.xz+e.yx,tm,8)));
 vec3 r=reflect(rd,n);
 r.y=abs(r.y);
 vec3 refl=sun(r,tm,size);
 if(!end){
 vec3 occ=p-cen;
 float br=dot(r,occ),h=br*br-dot(occ,occ)+radius*radius;
 if(h>0.&&br<0.&&cen.y>-.2){
 vec3 nn=normalize(occ-r*(br+sqrt(h)));
 refl=studio(reflect(r,nn),tm)*.36;
 }
 }
 float fres=.085+.915*pow(1.-sat(-dot(rd,n)),4.);
 vec3 water=min(vec3(3.),refl)*fres+ice*(.003+.009*n.y+.006*p.y);
 water+=gold*.083*exp(-abs(r.x)*6.)*S(-.15,.4,r.y);
 return mix(water,c,sat(1.-exp(-far*.009)));
}
//extras
vec3 scene(vec2 uv,float tm){
 if(tm>=3.&&tm<6.)return metal(uv,tm)*.66;
 if(tm>=6.&&tm<8.25)return tunnel(uv,tm)*.46;
 if(tm>=8.25&&tm<12.)return gravity(uv,tm)*.57;
 return ocean(uv,tm,tm>=12.)*(tm>=12.?.32:.65);
}
void main(){
 vec2 q=(gl_FragCoord.xy-.5*res+vec2(hash(gl_FragCoord.xy+t),hash(gl_FragCoord.yx-t))-.5)/res.y;
 q.y=-q.y;
 float tm=t;
 vec3 c=scene(q,tm);
 float flash=exp(-abs(tm-8.25)*21.)*.85+exp(-abs(tm-6.)*30.)*.38+exp(-abs(tm-3.)*36.)*.22;
 c+=flash*mix(whiteHot,vec3(1.),.4)*exp(-2.*length(q));
 
 frag=vec4(clamp(c,0.,22.)*weight,1.);
}
