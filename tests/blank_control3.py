"""Check the effect of Playwright's own action handlers on Edge listener counts.
Use an isolated page with native HTML and no project scripts, assets or requests.
"""
from playwright.sync_api import sync_playwright
from pathlib import Path
import json
import argparse
cli=argparse.ArgumentParser()
cli.add_argument('output',type=Path)
args=cli.parse_args()
args.output.mkdir(parents=True,exist_ok=True)
target=args.output/'empty-page-controls.json'
out={}
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='msedge',args=['--use-fake-device-for-media-stream'])
 try:
  out['browser']=b.version
  for kind in ('locator first','keyboard first'):
   p=b.new_page(viewport={'width':1920,'height':1080})
   p.goto("data:text/html,<!doctype html><title>Control</title><button id='test'>Open</button><input id='input'>")
   p.wait_for_function("document.readyState==='complete'")
   p.evaluate("()=>{window.hits=0;document.getElementById('test').onclick=()=>{window.hits++}}")
   cd=p.context.new_cdp_session(p)
   record=[]
   def measure(phase):
    cd.send('HeapProfiler.collectGarbage')
    p.wait_for_timeout(180)
    cd.send('HeapProfiler.collectGarbage')
    row=cd.send('Memory.getDOMCounters');row.update(phase=phase,hits=p.evaluate('window.hits'))
    print(kind,phase,row['jsEventListeners'],row['nodes'])
    record.append(row)
   measure('loaded')
   if kind=='keyboard first':
    p.keyboard.press('Tab')
    p.fill('#input','3')
    measure('keyboard and fill')
   for j in range(3):
    p.click('#test');p.locator('button').count();measure('click '+str(j+1))
   assert record[-1]['hits']==3
   out[kind]=record
   p.close()
 finally:b.close()
target.write_text(json.dumps(out,indent=1),'utf8')
