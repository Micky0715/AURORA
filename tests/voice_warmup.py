"""Exercise the launcher's real CPU models in a fresh process, using one bundled file."""
from pathlib import Path
from array import array
from concurrent.futures import ThreadPoolExecutor
from functools import partial
from http.server import ThreadingHTTPServer
import argparse,json,sys,threading,time,urllib.request,wave

app=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(app))
import serve
import recognition as engines

def sample():
    with wave.open(str(app/'public/assets/acoustics/voice2/half.wav')) as w:
        assert (w.getsampwidth(),w.getframerate(),w.getnchannels())==(2,24000,1)
        s=array('h',w.readframes(w.getnframes()))
    if sys.byteorder!='little':s.byteswap()
    # Convert the 24 kHz reference to mono 16 kHz in groups of three samples.
    speech=array('h')
    for a,b,c in zip(s[::3],s[1::3],s[2::3]):
        speech.extend((round((2*a+b)/3),round((b+2*c)/3)))
    if sys.byteorder!='little':speech.byteswap()
    return bytes(6400)+speech.tobytes()+bytes(9600)

def exercise(url):
    pcm=sample()
    def post(provider):
        began=time.perf_counter()
        request=urllib.request.Request(url+'/api/voice/'+provider,data=pcm,headers={
            'Origin':url,'Content-Type':'application/octet-stream'})
        with urllib.request.urlopen(request,timeout=60)as response:
            result=json.load(response)
        result['wallMs']=round(1000*(time.perf_counter()-began),1)
        assert result['provider']==provider
        assert '窗'in result['text'] and '一半'in result['text'],result
        return result
    def loaded(name):
        start=time.perf_counter()
        while name not in engines.instances:
            assert time.perf_counter()-start<45,name
            threading.Event().wait(.015)
        return round((time.perf_counter()-start)*1000,1)
    assert not engines.instances
    with urllib.request.urlopen(url+'/api/voice',timeout=10)as r:
        assert set(json.load(r)['engines'])==set(engines.MODELS)
    boot=loaded('sensevoice')
    assert list(engines.instances)==['sensevoice']
    first=post('sensevoice')
    pending='paraformer'in engines._preparing
    # During first use the primary can still decode, without queuing for
    # initialization of the secondary. Multiple warm-up requests must coalesce.
    with ThreadPoolExecutor(max_workers=4)as pool:
        again=pool.submit(post,'sensevoice')
        for future in [pool.submit(engines.prepare_live,'paraformer')for _ in range(5)]:
            future.result()
        ready=loaded('paraformer')
        second=again.result()
    model=engines.instances['paraformer']
    with ThreadPoolExecutor(max_workers=3)as pool:
        decoded=list(pool.map(post,['paraformer','sensevoice','paraformer']))
    assert len(engines.instances)==2 and engines.load('paraformer')is model
    assert first['text']==second['text']==decoded[1]['text']
    assert decoded[0]['text']==decoded[2]['text']
    return dict(input='generated voice2/half.wav, local CPU, HTTP, no microphone',
        primaryBootWaitMs=boot,primaryOnlyOnInitialPage=True,first=first,
        secondaryPreparingWhenFirstResponseReceived=pending,
        secondaryReadyAfterFirstRequestWaitMs=ready,duringPreparation=second,concurrent=decoded,
        secondaryReused=True)

if __name__=='__main__':
    args=argparse.ArgumentParser(description=__doc__)
    args.add_argument('--report',type=Path)
    options=args.parse_args()
    with ThreadingHTTPServer(('127.0.0.1',0),partial(serve.StaticFiles,directory=str(app/'dist')))as http:
        threading.Thread(target=http.serve_forever,daemon=True).start()
        try:
            report=exercise('http://127.0.0.1:'+str(http.server_port))
        finally:
            http.shutdown()
    result=json.dumps(report,ensure_ascii=False,indent=1)
    print(result)
    if options.report:options.report.write_text(result+'\n','utf8')
