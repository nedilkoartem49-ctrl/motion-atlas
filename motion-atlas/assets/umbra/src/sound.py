import numpy as np
from scipy import signal
from scipy.io.wavfile import write
sr=48000
N=15*sr
rng=np.random.default_rng(887)
tau=2*np.pi
tvec=lambda d:np.arange(round(d*sr))/sr
hz=lambda m:440*2**((m-69)/12)
def smooth(x):
    x=np.clip(x,0,1)
    return x*x*(3-2*x)
def noise(t,lo,hi):
    n=signal.sosfilt(signal.butter(2,[lo,hi],fs=sr,btype='bandpass',output='sos'),rng.normal(size=len(t)))
    return n/np.std(n)
mix=np.zeros((N,2))
space=mix.copy()
def add(at,x,pan=0,wet=.2):
    i=int(round(at*sr))
    if i>=N:return
    y=x[max(0,-i):N-i,None]*np.sqrt([1-pan,1+pan])
    j=max(i,0)
    mix[j:j+len(y)]+=y
    space[j:j+len(y)]+=wet*y
def chord(at,d,notes,bass,amp):
    t=tvec(d+1.)
    env=smooth(t/.56)*smooth((d+.95-t)/1.2)
    for i,m in enumerate(notes):
        for det in [-.055,0,.067]:
            f=hz(m+det)
            ph=tau*f*t+.16*np.sin(tau*t*.42+rng.random()*tau)+rng.random()*tau
            a=.4+.6*np.sin(1.4*t+rng.random()*3)**2
            h=sum(np.sin(k*ph)/k**1.42 for k in range(1,10))
            add(at-.32,h*env*a*.036*amp,det*12,.62)
    t=tvec(d+.57)
    phase=tau*hz(bass)*t
    env=smooth(t/.16)*smooth((d+.5-t)/.84)
    a=np.sin(phase)+.43*np.sin(phase*2)+.14*np.sin(phase*3+.18*np.sin(4*t))
    add(at,.27*amp*np.tanh(a*1.15)*env,0,.07)
def impact(at,amp,tail):
    t=tvec(tail)
    env=np.exp(-t*4.6/tail)*smooth(t/.003)*smooth((tail-t)/.1)
    ph=tau*(39*t+1.54*(1-np.exp(-t*41))+3.3*(1-np.exp(-t*5)))
    add(at,amp*env*(.56*np.sin(ph)+.18*np.sin(ph*2.01)+.09*np.sin(ph*3.05)+.06*noise(t,42,180)),0,.15)
    add(at,amp*.22*noise(t,350,4300)*np.exp(-t*23)*smooth(t/.003),0,.46)
    for p in [-.7,.7]:
        add(at,amp*env*(.045*noise(t,130,800)+.021*noise(t,1200,9200)),p,.56)
def sweep(at,d,amp,pan=0):
    t=tvec(d+.6)
    env=np.exp(np.minimum((t-d)*5/d,(d-t)*9))*smooth(t/.13)
    for s in [-1,1]:
        a=noise(t,190,1450)*.48+noise(t,1100,7900)*smooth(t/d)**3*.22+noise(t,45,300)*.8
        add(at-d,amp*.095*env*a,s*.63,.55)
    add(at-d,amp*.072*env*np.sin(tau*(43*t+27*t**3/d**2)),pan,.35)
def key(at,m,g,pan=0,long=True):
    t=tvec(3.2 if long else .62)
    f=hz(m)
    attack=.008 if long else .003
    ph=tau*f*t
    k=1 if long else 5
    y=np.zeros_like(t)
    for h,a,l in [(1,1,1.7),(2.002,.47,3.9),(3.009,.24,5.6),(4.019,.15,7.7),(5.05,.08,9.),(7.09,.043,13.)]:
        y+=a*np.sin(h*ph+.46*np.sin(2*ph)*np.exp(-16*t))*np.exp(-l*t*k)
    y+=.15*noise(t,1000,4500)*np.exp(-72*t)
    y*=g*smooth(t/attack)*smooth((t[-1]-t)/.083)
    add(at,y,pan,.8 if long else .33)
    for j in [1,2,3]:
        add(at+.28125*j,y*.36**j,(-1)**j*.66,.37)
def drum(at,g):
    t=tvec(.38)
    ph=tau*(50*t+1.5*(1-np.exp(-49*t)))
    y=(np.sin(ph)+.25*np.sin(2*ph))*.36*np.exp(-t*13)+.073*noise(t,530,6100)*np.exp(-t*72)
    add(at,g*y*smooth(t/.001)*smooth((.38-t)/.055),0,.12)
def snap(at,g):
    t=tvec(.43)
    a=.24*noise(t,780,9300)*np.exp(-18*t)+.27*np.sin(tau*(176*t+.5*(1-np.exp(-t*50))))*np.exp(-25*t)
    add(at,g*a*smooth(t/.002)*smooth((.43-t)/.05),0,.54)
for event in [(0,3,[50,57,62,65,76],26,.86),(3,3,[46,53,57,62,65],34,.87),(6,2.25,[48,55,62,64,67],36,.9),(8.25,3,[43,50,58,62,69],31,1.13),(11.25,.75,[45,52,57,64,67],33,.76),(12,3,[50,57,62,65,76],26,.91)]:
    chord(*event)
for event in [(0,.91,2.2),(3,1.03,1.46),(6,.92,1.2),(8.25,1.11,2.5),(12,1.04,2.37)]:impact(*event)
for event in [(1.22,1.16,.58),(2.96,1.04,1.1),(4.42,.67,.48),(5.97,.91,.91),(8.2,1.72,1.23),(11.97,1.07,1.05),(12.82,.48,.4)]:sweep(*event)
for at,m,amp in [(0.04,74,.149),(.75,81,.103),(1.5,76,.14),(2.25,77,.126),(3,74,.13),(4.125,69,.12),(4.5,77,.109),(5.25,81,.108),(6,79,.105),(6.75,76,.11),(7.5,74,.088),(8.25,82,.157),(9,81,.103),(9.75,77,.12),(10.875,74,.09),(11.25,76,.14),(12,62,.152),(12.04,69,.117),(12.09,74,.12),(12.75,81,.083),(13.5,76,.082)]:
    key(at,m,amp,rng.uniform(-.35,.35))
for i in range(28):
    m=([46,53,62,65,57,69,65,62] if i<16 else [48,55,64,67,62,72,67,64])[i%8]
    key(3+i*.1875,m,.092 if i%2==0 else .063,.4*np.sin(i),False)
    t=tvec(.15)
    add(3+i*.1875,.049*noise(t,5800,13200)*np.exp(-t*(55 if i%4==2 else 116))*smooth(t/.002),.4*(-1)**i,.23)
for at in [1.5,2.625,3.5625,4.5,5.0625,5.625,6.5625,6.9375,7.5,7.875,9.75,10.3125,11.25]:drum(at,.86)
for at in [3.75,5.25,6.75,7.875,9,10.5]:snap(at,.59)
for s in [-1,1]:
    t=tvec(15)
    add(0,.014*noise(t,280,3400)*(.57+.43*np.cos(4*t)),s*.88,.3)
    t=tvec(6)
    y=noise(t,55,153)+.55*noise(t,480,2400)
    add(4.8,y*.043*smooth(t/3.)*smooth((4.8-t)/1.35)*(.68+.32*np.sin(32*t+5*t*t+s)),s*.87,.35)
for i in range(2):
    t=tvec(3.8)
    ir=(noise(t,230,7400)+.21*noise(t,850,13900))*smooth(t/.04)*np.exp(-t*2.24)
    ir/=np.linalg.norm(ir)
    mix[:,i]+=.68*signal.fftconvolve(space[:,i]*.76+space[:,1-i]*.24,ir)[:N]
mix=signal.sosfilt(signal.butter(2,30,fs=sr,btype='highpass',output='sos'),mix,axis=0)
t=tvec(15)
mix*= (smooth(t/.009)*smooth((15-t)/1.18))[:,None]
mix=.9*np.tanh(mix*1.44)
print('peak',np.max(abs(mix)),'levels',np.round(np.std(mix.reshape(15,-1),axis=1),3))
write('work/score.wav',sr,np.int16(mix*32767))
