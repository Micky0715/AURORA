# Run against the already built local web app. No production code changes.
# Requires Python Playwright and an installed Chrome or Edge.
from pathlib import Path
import sys,threading,time,json,tempfile
from functools import partial
from http.server import ThreadingHTTPServer
from playwright.sync_api import sync_playwright
e=Path(__file__).resolve().parent
root=e.parents[1]
sys.path.insert(0,str(root))
import serve
if len(sys.argv)<2 or sys.argv[1] not in ('controls','live','guide','clockcheck','recordtest','after','export'):
 raise SystemExit('python replay.py clockcheck [edge] [reduce] | live | controls [edge] | recordtest | after | export | guide')
label=sys.argv[1]
flags=sys.argv[2:]
d=Path(tempfile.mkdtemp(prefix='Aurora-test-'))
print('Test images and measurements',d)
if 'vosk' in flags:serve.recognition.sherpa_onnx=None
ThreadingHTTPServer.request_queue_size=64
srv=ThreadingHTTPServer(('127.0.0.1',0),partial(serve.StaticFiles,directory=str(serve.ROOT)))
threading.Thread(target=srv.serve_forever,daemon=True).start()
with sync_playwright() as pw:
 exe=r'C:\Program Files\Google\Chrome\Application\chrome.exe' if 'edge' not in flags else r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
 b=pw.chromium.launch(executable_path=exe)
 p=b.new_page(viewport={'width':1440,'height':900},reduced_motion='reduce' if 'reduce' in flags else 'no-preference')
 errors=[];previous=time.time()
 def err(e):
  errors.append(str(e))
  print(ascii(str(e))[:1600])
 p.on('pageerror',err)
 p.on('console',lambda m:err(m.text) if m.type=='error' else None)
 p.goto(f'http://127.0.0.1:{srv.server_port}/')
 print('load',b.version)
 wait=p.wait_for_function
 get=lambda:p.evaluate('auroraMeasurement')
 def snap(n,t=100):
  p.wait_for_timeout(t)
  p.screenshot(path=str(d/(label+'-'+n+'.png')))
  print(n,round(time.time()-previous,1),get()['view'])
 def ready():
  wait('window.auroraMeasurement?.samples===8',timeout=130000)
 ready();snap('home')
 def click(selector):p.click(selector,timeout=50000)
 def view(v):
  click('[data-menu=views]');click('[data-view='+v+']');ready()
 exec((e/(label+'.py')).read_text('utf-8-sig'))
 assert not errors,errors
 b.close()
srv.shutdown()
srv.server_close()
