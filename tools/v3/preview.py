"""Build a 12 s, 15 Hz project thumbnail from two real 60 Hz landscape takes."""
from pathlib import Path
import argparse,json,hashlib
from PIL import Image,features

# Source, first 60 Hz frame, number of output frames. Hard cuts at scene
# boundaries only. Frame durations alternate between 66 and 67 ms.
SHOTS=[
    ('cinematic',308,22), ('cinematic',880,20),
    # Three changes at the exact same camera pose. Keep the full paint
    # transitions and trim the steady poses between them in this thumbnail.
    ('social',602,6), ('social',656,6), ('social',701,6),
    ('social',839,28), ('social',973,18),
    ('cinematic',4170,18), ('social',1382,12),
    ('cinematic',5798,24), ('cinematic',6666,20)
]

def names(args):
    for tag in ('cinematic','social'):
        folder=getattr(args,tag)
        data=json.loads((folder/'take.json').read_text('utf8'))
        assert data['fps']==60 and data['edition']==tag and not data['draft']
    for tag,first,n in SHOTS:
        for offset in range(n):
            yield getattr(args,tag)/'frames'/f'{first+offset*4:05d}.jpg'

def encode(args):
    assert features.check('webp')
    dest=args.out
    dims=args.width,args.width*9//16
    assert dims[0]*9==dims[1]*16
    assert not dest.exists()
    dest.parent.mkdir(exist_ok=True,parents=True)
    pictures=[]
    for path in names(args):
        with Image.open(path) as x:
            assert x.size==(1920,1080) and x.mode=='RGB'
            pictures.append(x.resize(dims,Image.Resampling.LANCZOS))
    durations=[round((i+1)*1000/15)-round(i*1000/15) for i in range(len(pictures))]
    assert sum(durations)==12000
    pictures[0].save(dest,'WEBP',save_all=True,append_images=pictures[1:],loop=0,
                     duration=durations,quality=args.quality,method=5,kmin=14,kmax=24)
    del pictures
    with Image.open(dest) as test:
        assert test.is_animated and test.info['loop']==0 and test.size==dims
        elapsed=0
        for i in range(test.n_frames):
            test.seek(i)
            test.load()
            elapsed+=test.info['duration']
        assert elapsed==12000 and test.n_frames>=175
        print(dest,test.n_frames,test.size,elapsed,'ms',dest.stat().st_size,'bytes',
              hashlib.sha256(dest.read_bytes()).hexdigest())

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    for name in ('cinematic','social','out'):parser.add_argument(name,type=Path)
    parser.add_argument('--width',type=int,default=832)
    parser.add_argument('--quality',type=int,default=84)
    encode(parser.parse_args())
