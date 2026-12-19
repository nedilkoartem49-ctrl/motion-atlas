uniform sampler2D src,logo,b0,b1,b2,b3,b4,b5,b6;
vec3 grade(vec3 c){
 c=max(vec3(0.),c);
 c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);
 return pow(sat(c),vec3(.4545));}
void main(){
 vec2 p=uv-.5;
 vec2 ca=.003*p*dot(p,p)*3.;
 vec3 c=vec3(texture(src,uv+ca).r,texture(src,uv).g,texture(src,uv-ca).b);
 vec3 bloom=(.05*texture(b0,uv)+.055*texture(b1,uv)+.065*texture(b2,uv)+.09*texture(b3,uv)+.12*texture(b4,uv)+.14*texture(b5,uv)+.14*texture(b6,uv)).rgb;
 vec3 flare=vec3(0.);
 for(int i=-18;i<=18;i++){
 float x=float(i)/18.;
 flare+=texture(b2,uv+vec2(x*.45,0.)).rgb*exp(-abs(x)*4.)*.006;
 }
 c=c*.89+bloom*vec3(.78,.77,.76)+flare;
 c*=1.08-.95*dot(p,p);
 c=grade(c);
 c=.009+.981*c;
 if(t>=12.){
 float a=S(12.5,13.55,t);
 vec2 xy=(p-vec2(0.,-.006))*vec2(1.,3.164)/(.537+.035*(t-12.))+.5;
 if(xy.x>0.&&xy.x<1.&&xy.y>0.&&xy.y<1.)c=mix(c,vec3(1.,.976,.93),texture(logo,xy).r*a*S(0.,.36,a-.32*xy.x));
 }
 c+=(hash(uv*res+fract(t*45.3)*453.)-.5)*.016;
 frag=vec4(c*S(15.,14.36,t),1.);
}
