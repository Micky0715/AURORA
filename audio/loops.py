"""Make phase-matched engine loops with numpy, scipy and soundfile.
Pass the directory holding the two CC0 previews as 370278.mp3 and 857147.mp3.
The approximate pitch guides describe the recordings, not a measured SF90.
"""
import sys
from pathlib import Path
import numpy as np
import soundfile as sf
from scipy.signal import butter,sosfiltfilt,correlate
out=Path(__file__).resolve().parent.parent/'public'/'assets'
def make(name,file,start,stop,frequencies,target):
 samples,rate=sf.read(Path(sys.argv[1])/(str(file)+'.mp3'),start=round(start*48000),stop=round(stop*48000))
 assert rate==48000
 y=sosfiltfilt(butter(3,47,fs=rate,btype='highpass',output='sos'),samples.mean(axis=1))
 # Integrate a frequency guide and resample on a constant cycle grid.
 # Engine pitch will come from the live tachometer instead of repeating sweeps.
 x=np.arange(len(y))
 phase=np.cumsum(np.interp(x,np.linspace(0,len(y)-1,len(frequencies)),frequencies)/target)
 y=np.interp(np.arange(phase[-1]),phase,y)
 level=np.sqrt(np.maximum(1e-6,sosfiltfilt(butter(2,6,fs=rate,output='sos'),y*y)))
 y=y/np.maximum(level,np.median(level)*.64)
 l=int(.101*rate)
 z=correlate(y[-l-4400:],y[:l],mode='valid')
 k=len(y)-l-4400+z.argmax()
 w=.5-.5*np.cos(np.pi*np.linspace(0,1,l))
 y[:l]=y[:l]*w+y[k:k+l]*(1-w)
 y=y[:k];y=np.tanh(.21*y)
 sf.write(out/('motor-'+name+'.wav'),y,rate)
 print(name,round(len(y)/rate,3),round(np.std(y),3))
make('idle',857147,29,35.2,[71],71)
make('low',370278,.16,.98,[120,115,110,107,104,101,99],109)
make('mid',370278,23.94,25.08,[185,182,182,182,183,184],182)
make('pull',370278,9.14,10.79,[279,285,295,314,337,371,401,446,473,494,525,547],302)
make('high',370278,11,12.18,[458,462,467,476,492,505,523,530,545],482)
make('coast',370278,20.36,21.99,[185,182,181,178,176,174,171,169,167,166],175)
