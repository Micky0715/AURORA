"""Prepare the layered sound bank for AURORA. Python, NumPy, SciPy, FFmpeg.
Usage: python audio/traction.py <CC0 370278.mp3> <Sound ev.wav> [ffmpeg].
The band splits approximate intake and structure-borne body radiation. They
are edits of a field recording, not independently placed microphones.
"""
from pathlib import Path
from scipy import signal
from scipy.io import wavfile
import subprocess, sys, numpy as np, json
root=Path(__file__).resolve().parents[1]
out=root/'public/assets/acoustics/traction'
out.mkdir(exist_ok=True,parents=True)
rate=48000
stats={}
def decode(p):
    ff=sys.argv[3] if len(sys.argv)>3 else 'ffmpeg'
    return np.frombuffer(subprocess.check_output([ff,'-v','error','-i',p,'-ac','1',
                             '-ar',str(rate),'-f','f32le','-']),'<f4').astype(float)
def lp(x,f):
    return signal.sosfiltfilt(signal.butter(3,f,fs=rate,output='sos'),x)
def condition(x,low,high):
    y=lp(x,high)-lp(x,low)
    # Limit slow torque swells while keeping acoustic roughness.
    rms=np.sqrt(np.maximum(1e-9,lp(y*y,4.8)))
    norm=np.median(rms)
    return y/np.maximum(.68*norm,.15*norm+.85*rms)
def warp(x,t0,hz,anchor,low,high):
    centers=t0+np.arange(len(hz))*.1
    j=np.arange(round(centers[0]*rate),round(centers[-1]*rate))
    phase=np.cumsum(np.interp(j/rate,centers,hz)/anchor)
    y=np.interp(np.arange(phase[-1]),phase,x[j])
    return condition(y,low,high)
def join(a,b,ms,wrap=False):
    # Pick the most similar firing phase *and* normalize the crossfade at
    # that measured correlation. A pure equal-power curve adds 3 dB at r=1.
    m=round(ms*.001*rate)
    arc=min(int(.093*rate),len(a)-2*m-1)
    tail=a[-m-arc:]
    rho=signal.correlate(tail,b[:m],mode='valid')/np.sqrt(
        signal.convolve(tail*tail,np.ones(m),mode='valid')*sum(b[:m]**2))
    peak=int(np.argmax(rho));k=len(a)-m-arc+peak
    v=.5-.5*np.cos(np.linspace(0,np.pi,m))
    bridge=(a[k:k+m]*(1-v)+b[:m]*v)/np.sqrt(1-2*(1-rho[peak])*v*(1-v))
    if wrap:return np.r_[bridge,a[m:k]]
    return np.r_[a[:k],bridge,b[m:]]
def save(name,y,rms=.18):
    y=join(y,y,165,True)
    y-=y.mean()
    # Centre the file boundary on a low-slope sample, retaining the original
    # continuous cycle. No window, fade-out or added silence at the seam.
    diff=abs(np.diff(y))
    i=np.argmin(diff[:rate//4])+1
    y=np.roll(y,-i)
    y=np.tanh(y*rms/y.std())
    stats[name]=dict(seconds=round(len(y)/rate,4),rms=round(y.std(),5),
        peak=round(abs(y).max(),5),seam=round(abs(y[-1]-y[0]),8),
        withinP95=round(float(np.percentile(abs(np.diff(y)),95)),7))
    assert stats[name]['peak']<.99 and stats[name]['seam'] < stats[name]['withinP95']
    wavfile.write(out/(name+'.wav'),rate,np.round(y*32767).astype('<i2'))
x=decode(sys.argv[1])
assert len(x)>=171*rate
# Match firing-order guides in this exact preview. The changing time grid
# removes the baked-in run-up. Pitch then follows the simulation in real time.
a=warp(x,114.05,[103,100,99,98,97,96,97,96,95,95,94,95,94,92,92,95,94,91,92,92,92,90,91,93,92,90,91,91,90],109,58,6800)
b=warp(x,117.15,[101,98,98,100,99,100,99,100,99,100,98,97,95,94,92,90,90,90,90,92,91,93,92,92,92,93],109,60,6800)
save('low',join(a,b,122))
save('mid',warp(x,23.45,[192,192,188,187,185,185,184,183,183,182,182,182,182,182,182,183,184,185,186,187,187,189,190,192,195,196,198,201,201,205,206,206,210,211,212,214,216],182,59,9200))
save('roll',warp(x,157.35,[215,217,221,219,217,213,216,216,214,213,212,210,209,207,207,206,204,205,202,201,204,204,205,204,204,205,206,207,207,209,210,211,213,213,216,218,220,222,224],176,51,4030),.161)
a=warp(x,11.05,[458,457,463,467,473,480,492,505,516,523,532,545],478,78,11900)
b=warp(x,145.55,[426,434,436,441,453,457,460,469,471,476,485,489,496,498,502,507],478,78,11900)
save('high',join(a,b,129),.181)
a=warp(x,143.05,[454,468,478,488,500,518,532,548,544],357,1160,9820)
b=warp(x,143.95,[451,441,453,458,467,482,485,499,504,514,533,535,541,547,548],357,1160,9820)
save('induction',join(a,b,125),.117)
# Solid-borne impact from an existing body closure, limited to its first tap.
_,z=wavfile.read(out.parent/'thunk.wav')
if z.ndim>1:z=z.mean(1)
z=z.astype(float);j=abs(z).argmax()
z=signal.resample_poly(z[max(0,j-round(_*.012)):j+round(_*.127)],rate,_)
z=lp(z,650);z=z/abs(z).max()*np.r_[np.linspace(0,1,85),np.linspace(1,0,len(z)-85)**2]
wavfile.write(out/'joint.wav',rate,np.int16(z*24500))
save('rotor',condition(decode(sys.argv[2])[rate//5:-rate//5],59,2300),.134)
print(json.dumps(stats))
(root/'docs/v3/loops.json').write_text(json.dumps(stats,indent=2)+'\n',encoding='utf8')
