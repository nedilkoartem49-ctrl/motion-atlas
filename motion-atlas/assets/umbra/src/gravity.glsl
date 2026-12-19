vec4 plasma(vec3 p,float tm,vec3 ro){
 float r=length(p);
 float a=atan(p.z,p.x);
 float flow=tm*1.9*pow(3./r,1.5);
 float u=a-flow-r*.48;
 vec3 q=vec3(r*3.,cos(u),sin(u));
 float g=noise(q*vec3(1.,2.,2.));
 float h=fb(q*vec3(1.7,1.4,1.4)+g*.47);
 float dust=fb(vec3(r*7.,cos(u),sin(u))*2.+.4*h);
 float stream=noise(vec3(19.*r+3.*h,cos(u),sin(u)));
 float edge=S(2.67,3.32,r)*exp(-.26*max(0.,r-3.4))*S(14.,9.,r);
 float f=.14+1.62*sq(1.32*h)*(.4+.94*stream)+.8*dust;
 float doppler=1.-.6*p.x/r;
 float power=edge*f*f*doppler*doppler;
 vec3 color=mix(vec3(1.,.093,.012),vec3(1.,.57,.23),sat(power*.24));
 color=mix(color,vec3(.62,.78,1.),S(2.5,7.,power)*.76);
 float alpha=sat(edge*(.19+.77*f));
 return vec4(color*power*.55,alpha);
}
vec3 gravity(vec2 uv,float tm){
 float v=tm-8.25;
 float zoom=1.34-.71*exp(-v*2.45)-1.01*pow(sat((v-2.36)/1.4),3.);
 vec2 q=rot(.72*exp(-1.43*v)+.18*cos(1.36*v)-.105)*uv;
 q.x+=.37*exp(-v*1.43)-.046*sin(v*1.4);
 q.y-=.09*exp(-v*2.);
 float tilt=.214+.135*sin(v*1.98)+.19*exp(-v*2.4);
 vec3 ro=vec3(0,sin(tilt),cos(tilt));
 vec3 rt=vec3(1,0,0),up=cross(ro,rt);
 vec3 trans=normalize(rt*q.x+up*q.y);
 float R=10.7;
 float u=1./R;
 float du=u/max(.0001,length(q)*zoom);
 float phi=0.;
 vec3 c=vec3(0.);
 float transmit=1.;
 float peak=0.;
 vec3 x=ro;
 float lastU=u;
 for(int i=0;i<194;i++){
 float dt=.047;
 float acc=1.5*u*u-u;
 du+=acc*dt*.5;
 float nu=u+dt*du;
 du+=(1.5*nu*nu-nu)*dt*.5;
 phi+=dt;
 vec3 y=ro*cos(phi)+trans*sin(phi);
 if(x.y*y.y<0.){
 float k=x.y/(x.y-y.y);
 float invR=mix(u,nu,k);
 if(invR>.071&&invR<.4){
 vec3 p=normalize(mix(x,y,k))/invR;
 vec4 disk=plasma(p,tm-8.,ro);
 c+=transmit*disk.rgb;
 transmit*=1.-disk.a;
 }
 }
 peak=max(peak,nu);
 if(nu>1.){transmit=0.;break;}
 if(nu<=0.){x=normalize(mix(x,y,u/(u-nu)));break;}
 x=y;u=nu;
 }
 if(transmit>.001){
 x.xz=rot(.07*tm)*x.xz;
 vec3 bg=sky(x,tm)*.44;
 c+=bg*transmit;
 }
 float rad=length(q)*zoom;
 float critical=1./sqrt(sq(R)/6.75-1.+1./R);
 float dl=rad-critical;
 c+=gold*.057*exp(-abs(dl)*24.);
 c+=whiteHot*.72*exp(-abs(dl)*620.);
 return c;
}
