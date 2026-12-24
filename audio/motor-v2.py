"""Edit two RPM beds from the CC0 HQ preview of Acceleration 1.wav by biholao
(370278). No synthetic audio or runtime preprocessing. Requires NumPy, SciPy and
SoundFile. python audio/motor-v2.py path/to/370278.mp3 [destination]
"""
from pathlib import Path
import sys
import numpy as np
import soundfile as sf
from scipy.signal import butter, sosfiltfilt, correlate, savgol_filter

out = Path(sys.argv[2]) if len(sys.argv)>2 else Path(__file__).resolve().parents[1]/'public/assets/acoustics/road'
out.mkdir(exist_ok=True, parents=True)
x, rate = sf.read(sys.argv[1])
assert rate == 48000 and x.ndim == 2
x = x.mean(axis=1)
def lowpass(x, f):
    return sosfiltfilt(butter(3, f, fs=rate, output='sos'), x)

def stabilise(name, start, frequencies, anchor, boost=1.):
    # Local measurements of the firing order. Refine against several
    # harmonics so a nearby partial does not pull the pitch guide away.
    times = start + .1*np.arange(len(frequencies))
    centers = np.arange(times[0], times[-1]+.003, .01)
    measured = []
    n = 4096
    window = np.hanning(n)
    for t in centers:
        u = round(t*rate)-n//2
        guide = np.interp(t, times, frequencies)
        candidates = np.arange(guide-15, guide+15.01, .2)
        spec = np.abs(np.fft.rfft(window*x[u:u+n], n=rate))
        score = 0
        for order, w in [(1,1),(2,.62),(.5,.39),(1.5,.48),(2.5,.37),(3,.21)]:
            score += w*np.interp(candidates*order, np.arange(1800), spec[:1800])**.62
        measured.append(candidates[np.argmax(score)])
    j = np.arange(int(centers[0]*rate), int(centers[-1]*rate))
    phase = np.cumsum(np.interp(j/rate, centers, savgol_filter(measured,9,2))/anchor)
    track = np.interp(np.arange(phase[-1]), phase, x[j])
    # Only flatten the envelope enough to keep an acceleration present in
    # the original take from repeating at steady torque. Retain microtexture.
    y = np.zeros_like(track)
    prev = lowpass(track,59)
    for freq, gain in [(221,.91),(386,.845),(640,.94),(1370,1.08),(8000,boost)]:
        section = lowpass(track,freq)
        band = section-prev
        level = np.sqrt(np.maximum(1e-7,lowpass(band**2,5.8)))
        reference = np.percentile(level,55)
        y += gain * band * np.clip((reference/level)**.87,.54,1.91)
        prev = section
    y /= np.maximum(np.sqrt(np.maximum(0,lowpass(y*y,7))),np.std(y)*.68)
    # Phase-match the wrap. One copy of the correlated overlap is removed.
    size = int(.117*rate)
    limit = int(.136*rate)
    corr = correlate(y[-size-limit:],y[:size],mode='valid')
    end = len(y)-size-limit+int(corr.argmax())
    fade = .5-.5*np.cos(np.linspace(0,np.pi,size))
    y[:size] = y[:size]*fade + y[end:end+size]*(1-fade)
    y = np.tanh(.202*y[:end])
    print(name,len(y)/rate,np.std(y),np.max(abs(y)),abs(y[0]-y[-1]))
    sf.write(out/(name+'.wav'),y,rate)

stabilise('thrust',169.28,[293,291,292,300,307,312,319,328,335,343,357,370,384,401,414,427],300,1.37)
stabilise('redline',145.58,[430,434,437,444,455,459,461,470,473,478,486,491,499,498,505,507],478,1.37)



stabilise('cruise',157.33,[219,218,218,218,217,216,215,215,214,213,212,211,210,207,206,205,204,203,203,202,202,203,204,205,205,206,207,208,209,210,212,213],300,1.29)
