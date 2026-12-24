"""Offline sound editorial. Supply the licensed Freesound preview folder and
the project's stereo master files. Runtime only needs public/assets/acoustics.
python session.py INPUT_DIR [FFMPEG_BINARY]
"""
from pathlib import Path
import sys, json, subprocess
import numpy as np
from scipy.signal import butter, sosfiltfilt
from scipy.io.wavfile import write
base=Path(sys.argv[1])
dest=Path(__file__).resolve().parents[1]/'public'/'assets'/'acoustics'
dest.mkdir(exist_ok=True)
ff=sys.argv[2] if len(sys.argv)>2 else 'ffmpeg'
sr=32000
assets=[]
def decode(file,start,length,stereo=False,rate=sr):
 src=base/(str(file)+'.mp3') if isinstance(file,int) else base/file
 samples=subprocess.check_output([ff,'-v','error','-ss',str(start),'-i',str(src),'-t',str(length),'-ac',str(2 if stereo else 1),'-ar',str(rate),'-f','f32le','-'])
 return np.frombuffer(samples,'<f4').reshape(-1,2 if stereo else 1).astype(np.float64)
def add(file,name,mod):
 credit=('OpenAI Sound','../public/assets/CREDITS.txt','AURORA 项目生成音频','保留来源')
 if isinstance(file,int):
  if file==370278:credit=('biholao','https://freesound.org/people/biholao/sounds/370278/','CC0 1.0','否')
  else:
   page=json.loads((base/(str(file)+'.json')).read_text('utf8'))
   assert page['license']=='https://creativecommons.org/publicdomain/zero/1.0/'
   credit=(page['author'],page['source'],'CC0 1.0','否')
 if file=='water.ogg':credit=('Dsw4','https://commons.wikimedia.org/wiki/File:Water_on_Rocks.ogg','[CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)','是')
 assets.append(['acoustics/'+name,*credit,'座舱 / 展厅 / 展示',mod])
def fade(v,seconds,rise=True,rate=sr):
 n=min(round(seconds*rate),len(v))
 if not n:return
 w=.5-.5*np.cos(np.linspace(0,np.pi,n))
 if rise:v[:n]*=w[:,None]
 else:v[-n:]*=w[::-1,None]
def seam(v,seconds,rate=sr):
 n=min(round(seconds*rate),len(v)//3)
 w=(.5-.5*np.cos(np.linspace(0,np.pi,n)))[:,None]
 v[:n]=v[:n]*w+v[-n:]*(1-w)
 return v[:-n]
def clip(name,file,start,duration,loop=0,fadein=.006,fadeout=.035,hp=48,lp=12000,stereo=False,guide=None):
 v=decode(file,start,duration,stereo)
 v=sosfiltfilt(butter(3,[hp,lp],fs=sr,btype='bandpass',output='sos'),v,axis=0)
 if guide:
  target,freq=guide
  phase=np.cumsum(np.interp(np.linspace(0,1,len(v)),np.linspace(0,1,len(freq)),freq)/target)
  v=np.interp(np.arange(phase[-1]),phase,v[:,0])[:,None]
  rms=np.sqrt(np.maximum(1e-12,sosfiltfilt(butter(2,4,fs=sr,output='sos'),v*v,axis=0)))
  v/=np.maximum(np.median(rms)*.72,rms)
 if loop:v=seam(v,loop)
 else:fade(v,fadein);fade(v,fadeout,False)
 v*=min(.144/np.sqrt(np.mean(v*v)+1e-12),.89/(np.max(abs(v))+1e-9))
 write(dest/(name+'.wav'),sr,np.int16(v*32767))
 add(file,name+'.wav','实录截取、滤波、响度修整'+('、无缝交叉' if loop else '') if isinstance(file,int) or file=='water.ogg' else '原创拟音剪辑、滤波、淡化')
 print(name,round(len(v)/sr,3),round(20*np.log10(np.std(v)),1))
# Startup blends into the clean engine bank. Recordings are not identified as SF90.
clip('starter',146832,1.94,1.56,fadein=.07,fadeout=.39,hp=66)
clip('flare',370278,1.01,2.49,fadein=.08,fadeout=.27)
clip('lift',370278,147.15,.67,fadein=.019,fadeout=.17,hp=73,lp=3800)
clip('highRelease',370278,147.83,2.37,.18,hp=61,guide=(425,[470,462,459,449,439,426,414,403,396,390,372,366,351]))
clip('lowRelease',370278,159.25,1.21,.115,hp=61,guide=(212,[209,210,210,214,217,219]))
clip('shiftUp',370278,145.32,.30,fadein=.021,fadeout=.076,hp=90)
clip('shiftDown',370278,150.21,.33,fadein=.025,fadeout=.091,hp=100)
clip('cutout',370278,3.10,.79,hp=51,lp=1850,fadein=.04,fadeout=.39)
clip('exhaust',370278,34.06,1.42,.125,lp=3150,guide=(415,[410,413,415,416,417,420]))
clip('latch',86232,.68,.35,fadein=.005)
clip('unseal',86232,1.14,.59)
clip('thunk',86232,2.85,.47,fadein=.003)
clip('insideClose',689226,1.37,.61,fadein=.005,lp=4800)
clip('unlock',86232,.73,.16)
clip('liftStart',439247,2.353,.192,lp=5700)
clip('liftRun',439247,2.94,1.66,.164,hp=100,lp=8000)
clip('liftEnd',644426,3.74,.298,hp=82)
clip('forest',830370,18,18,1.65,hp=124,stereo=True)
clip('lake','water.ogg',35,15,1.8,stereo=True,hp=130)
clip('tires','foley.wav',10.72,7.55,.9,hp=62,lp=6100,stereo=True)
clip('wind','foley.wav',19.85,6.87,.73,hp=75,lp=7800,stereo=True)
clip('room','foley.wav',28.62,4.8,.75,hp=49,lp=4400,stereo=True)
clip('tick','foley.wav',34.29,.30,lp=6800)
clip('tock','foley.wav',35.31,.29,lp=6800)
clip('buckle','foley.wav',37.10,1.56)
clip('paddle','foley.wav',39.91,.38)
# The shorter edit rearranges sections around a different drive cue.
track=decode('score.wav',0,90,True,48000)
track=track[:90*48000]
def edit(parts):
 rate=48000
 blocks=[]
 for i,(a,b) in enumerate(parts):
  v=track[round(a*rate):round(b*rate)].copy()
  fade(v,.088 if i else .004,True,rate);fade(v,.112 if i!=len(parts)-1 else .28,False,rate)
  blocks.append(v)
 return np.concatenate(blocks)
for label,track2 in [('Score90',track),('Score45',edit([(0,4),(7,19),(34,41),(44,50),(56,61),(63,70),(86,90)]))]:
 print(label,round(len(track2)/48000,3))
 x=track2*min(.938/(np.max(abs(track2))+1e-9),.14/(np.std(track2)+1e-9))
 subprocess.run([ff,'-v','error','-y','-f','f32le','-ar','48000','-ac','2','-i','-','-c:a','libmp3lame','-b:a','192k',str(dest/(label+'.mp3'))],input=x.astype('<f4').tobytes(),check=True)
 add('score.wav',label+'.mp3','项目原创配乐，独立剪辑与响度处理')
(dest/'sources.json').write_text(json.dumps(assets,ensure_ascii=False,indent=1),'utf8')
