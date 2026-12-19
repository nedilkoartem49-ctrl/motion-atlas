import numpy as np, moderngl as gl, sys, time, subprocess as sp, os
from PIL import Image, ImageDraw
ctx=gl.create_standalone_context(require=430)
video='movie' in sys.argv
W=int(os.getenv('WIDTH',1920 if video else 896));H=W*9//16
start=time.time()
def shader(src):
    p=ctx.program(vertex_shader="""#version 430
out vec2 uv;
void main(){uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(uv*2.-1.,0,1);}""",fragment_shader="""#version 430
in vec2 uv;
out vec4 frag;
uniform float t;
uniform vec2 res;
#define PI 3.14159265359
#define TAU 6.28318530718
#define sat(x) clamp(x,0.,1.)
float S(float a,float b,float x){x=sat((x-a)/(b-a));return x*x*(3.-2.*x);}
float hash(vec2 p){
 vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
 p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
"""+src)
    if 'res' in p:p['res'].value=(W,H)
    return p,ctx.vertex_array(p,[])
def target(w,h,kind='f2'):
    tex=ctx.texture((w,h),4,dtype=kind)
    tex.repeat_x=tex.repeat_y=False
    return ctx.framebuffer([tex])
def run(prog,fb,t,inputs={}):
    p,vao=prog
    if 't' in p:p['t'].value=t
    for i,(name,tex) in enumerate(inputs.items()):
        if name in p:
            p[name].value=i
            tex.use(i)
    fb.use()
    vao.render(vertices=3)
rng=np.random.default_rng(352)
r=rng.random((256,256),dtype='f')
nt=ctx.texture((256,256),2,np.stack([r,np.roll(r,(-37,-17),(0,1))],-1).tobytes(),dtype='f4')
def title():
    im=Image.new('L',(3600,640))
    d=ImageDraw.Draw(im)
    for i,letter in enumerate('UMBRA'):
        x=170+700*i
        arc=lambda box:d.arc(tuple(v+(x if i%2==0 else 100) for i,v in enumerate(box)), -90,90,255,width=29)
        line=lambda *pts:d.line([(x+a,100+b) for a,b in pts],fill=255,width=29,joint='curve')
        if letter=='U':
            line((60,0),(60,254)); line((402,254),(402,0))
            d.arc((x+46,167,x+416,537),0,180,255,width=29)
        if letter=='M':line((20,422),(20,0),(232,316),(444,0),(444,422))
        if letter in 'BR':
            line((79,437 if letter=='B' else 422),(79,-14))
            end=230 if letter=='R' else 199
            line((78,0),(261,0));line((78,end),(261,end))
            arc((261-end//2-14,-14,261+end//2+14,end+14))
            if letter=='B':
                line((78,422),(284,422));line((240,199),(284,199))
                arc((159,185,409,436))
            else:line((248,230),(410,422))
        if letter=='A':
            line((10,422),(225,0),(440,422))
            line((103,254),(350,254))
    tex=ctx.texture(im.size,1,im.tobytes());tex.build_mipmaps();return tex
titletex=title()
main=shader(open('film.glsl').read().replace('//extras','\n'.join(open(k+'.glsl').read() for k in ['sculpt','tunnel','gravity'])))
down=shader("""uniform sampler2D src;
void main(){
 vec2 d=.65/textureSize(src,0);
 frag=.25*(texture(src,uv+d)+texture(src,uv-d)+texture(src,uv+vec2(d.x,-d.y))+texture(src,uv-vec2(d.x,-d.y)));
}""")
finish=shader(open('grade.glsl').read())
raw=target(W,H)
pyr=[target(W//2**k,H//2**k) for k in range(1,8)]
out=target(W,H,'f1')
def frame(t,samples=1):
    raw.clear()
    ctx.enable(gl.BLEND)
    ctx.blend_func=gl.ONE,gl.ONE
    main[0]['weight'].value=1/samples
    for j in range(samples):
        run(main,raw,t+((j+.5)/samples-.5)*.0095,{'ns':nt})
    ctx.disable(gl.BLEND)
    last=raw
    for buf in pyr:
        run(down,buf,t,{'src':last.color_attachments[0]})
        last=buf
    run(finish,out,t,dict(src=raw.color_attachments[0],logo=titletex,**{'b'+str(k):b.color_attachments[0] for k,b in enumerate(pyr)}))
    return out.read(components=4)
if video:
    fps=60
    proc=sp.Popen(['ffmpeg','-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgba','-s',f'{W}x{H}','-r',str(fps),'-i','-','-vf','scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-c:v','libx264','-preset','medium','-crf','17','work/hq.mp4'],stdin=sp.PIPE)
    for i in range(900):
        proc.stdin.write(frame((i+.5)/fps, int(os.getenv('SAMPLES','28' if 360<=i<495 else '16' if 180<=i<360 else '9'))))
        if i%30==0:print(i,round(time.time()-start,2),flush=True)
    proc.stdin.close()
    assert proc.wait()==0
else:
    for a in sys.argv[1:]:
        data=frame(float(a))
        Image.frombytes('RGBA',(W,H),data).convert('RGB').save('work/'+a+'.png')
        print(a,round(time.time()-start,2))
