float morph,spin,warp,petals;
vec3 transform(vec3 p){
 p.xy=rot(spin)*p.xy;
 p.yz=rot(.57*sin(spin*1.34)+.18)*p.yz;
 p.xz=rot(.67*cos(spin*1.43))*p.xz;
 return p;
}
float sculpture(vec3 p){
 p=transform(p);
 float r=length(p.xy);
 float a=atan(p.y,p.x);
 float u=a+spin*.32+.67*p.z;
 float s=sin(7.*u+1.25*sin(3.*a+spin));
 float rib=sin(18.*u+1.65*cos(5.*a-spin)+3.*p.z);
 vec2 q=vec2(r-.95*morph,p.z);
 q.y+=warp*(.28*cos(4.*a+spin)+.13*sin(7.*a-spin));
 float l=length(q);
 float d=l-(1.-.68*morph);
 float rip=sin(19.*p.z+3.*sin(5.*u)+2.*spin);
 d-=petals*S(.05,.83,r)*(.145*s+.09*rib+.052*rip+.045*sin(33.*u+2.*s+3.*q.y));
 d+=petals*.09*sin(8.*p.x+spin)*sin(7.*p.y-spin)*cos(7.*p.z-spin);
 return d;
}
vec3 metal(vec2 uv,float tm){
 float v=tm-3.;
 spin=.37+v*1.48+S(.66,1.32,v)*.8+S(2.26,3.,v)*1.2;
 petals=S(-.04,.58,v)*(.91+.14*cos(v*8.38))*(1.-.39*S(1.6,2.5,v));
 warp=S(.85,1.8,v);
 morph=S(.59,1.89,v);
 float plunge=pow(S(2.32,3.12,v),2.);
 float cam=3.8-2.42*exp(-3.65*v)+.94*S(1.33,2.08,v)-4.54*plunge;
 vec3 ro=vec3(0.,0.,cam),rd=normalize(vec3(uv*.9,-1.));
 vec3 bg=sky(rd,tm)*.16;
 bg+=ice*.036*exp(-length(uv+vec2(.54,-.27))*3.);
 bg+=gold*.07*exp(-length(uv-vec2(.38,.04))*3.);
 float g=length(uv);
 float core=S(1.25,2.23,v);
 bg+=gold*core*(.005/(.001+g*g)+.39*exp(-abs(uv.y)*165.-abs(uv.x)*4.));
 bg+=whiteHot*core*.00042/(.000018+g*g);
 float mx=30.;
 float seed=-1.;
 for(int i=0;i<152;i++){
 float f=float(i);
 float h=hash(vec2(f,33.));
 float a=f*2.4+spin*(.15+.42*h);
 float radius=(1.18+1.34*hash(vec2(f,1.)))*S(.03,.79,v);
 vec3 p=vec3(radius*vec2(cos(a),sin(a)),.41*sin(4.*a+spin)+.38*(h-.5));
 p.yz=rot(.84*sin(spin*.81)+.5)*p.yz;
 p.xy=rot(.67*spin+.31)*p.xy;
 vec3 oc=ro-p;
 float sz=(.009+.096*pow(h,6.))*S(.05,.79,v);
 float b=dot(rd,oc),disc=b*b-dot(oc,oc)+sz*sz;
 if(disc>0.&&b<0.&&-b-sqrt(disc)<mx){
 mx=-b-sqrt(disc);
 vec3 n=normalize(oc+mx*rd);
 vec3 refl=reflect(rd,n);
 bg=studio(refl,tm)*.69+(gold+ice*.5)*pow(1.+dot(rd,n),3.);
 if(mod(f,5.)<1.)bg=gold*3.+whiteHot*(n.y*.8+.9);
 }
 }
 float z=max(.001,cam-1.95);
 float hit=0.;
 for(int j=0;j<144;j++){
 vec3 p=ro+z*rd;
 if(z>mx||p.z< -1.95)break;
 float d=sculpture(p);
 if(d<.0007){hit=1.;break;}
 z+=d*mix(.85,.276,petals);
 }
 if(hit<.5)return bg;
 vec3 p=ro+z*rd;
 vec2 e=vec2(.001,0.);
 vec3 n=normalize(vec3(sculpture(p+e.xyy)-sculpture(p-e.xyy),sculpture(p+e.yxy)-sculpture(p-e.yxy),sculpture(p+e.yyx)-sculpture(p-e.yyx)));
 vec3 r=reflect(rd,n);
 float fres=pow(1.-sat(-dot(rd,n)),3.);
 vec3 o=transform(p);
 float ao=sat(.32+.68*sculpture(p+.22*n)/.22);
 vec3 c=studio(r,tm)*(.43+.39*fres);
 c+=fres*(.17*ice+.25*gold);
 float seam=abs(cos(8.*o.z+3.*sin(4.*o.x+spin)+3.*cos(4.*o.y-spin)));
 c+=petals*gold*(.19*exp(-seam*9.)+1.85*S(.068,.007,seam));
 c+=(.05+.22*core)*gold*sq(sat(dot(n,normalize(-p))+.09));
 c+=whiteHot*core*exp(-length(cross(p,r))*18.)*2.;
 return c*ao;
}
