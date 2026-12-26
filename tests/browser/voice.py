"""Check all live state transitions even when the browser spends longer
encoding a screenshot than a temporary confirmation remains on screen."""
p.evaluate("""()=>{
 window.states=[];window.steps=[];window.transcripts=[];
 const box=document.getElementById('speech');
 box.addEventListener('aurora-transcript',e=>transcripts.push(e.detail));
 new MutationObserver(()=>{
   const m=auroraMeasurement;
   const s=[box.dataset.state,vTop.textContent,vDetail.textContent];
   if(states.at(-1)?.join()!==s.join()){
      states.push(s);steps.push([s[0],m.parts.windowL,m.parts.windowR,performance.now()]);
   }
 }).observe(box,{attributes:true,attributeFilter:['data-state'],childList:true,subtree:true})
}""")
cursor=0
def new_command():
 global cursor
 cursor=p.evaluate("steps.length")
def st(s):
 global cursor
 wait("([i,state])=>steps.slice(i).some(a=>a[0]===state)",arg=[cursor,s],timeout=36000)
 cursor=p.evaluate("([i,state])=>i+steps.slice(i).findIndex(a=>a[0]===state)+1",[cursor,s])
 return p.evaluate("i=>steps[i-1]",cursor)
click('[data-menu=voice]')
if 'replay' in flags:
 st('LISTENING');snap('listen',1640);snap('interim',860)
 assert st('SUCCESS')[1:3]==[.5,0] and p.evaluate('transcripts.length')==1
 snap('asr',120)
 assert get()['parts']['windowL']==.5
 print('PRERECORDED test input', get()['assistant']['last'])
else:
 st('ERROR');assert p.evaluate('transcripts.length')==0
 snap('denied',220)
p.keyboard.press('/');snap('text',180)
def command17(s):
 if not p.locator('#sayText').is_visible():p.keyboard.press('/')
 p.locator('#sayText').fill(s);new_command();p.keyboard.press('Enter')
command17('把主驾车窗全关上');st('SUCCESS')
command17('主驾车窗开一半');st('EXECUTING');snap('action',340)
assert st('SUCCESS')[1:3]==[.5,0] and get()['parts']['windowL']==.5
snap('done',130)
command17('再开大一点');st('SUCCESS');command17('另一边也一样');st('SUCCESS');assert get()['parts']['windowR']==.7
command17('我想看看它的内部结构');st('EXECUTING');p.keyboard.press('Escape');st('CANCELLED');snap('cancel',100);p.wait_for_timeout(1000)
print('After cancel',get()['spread'])
print('preview',p.evaluate("""()=>['把它换成曜石黑。','打开两边的车门。','把两边车窗降下来。','我想看看它的内部结构。','帮我打开车门，我想坐进去。','启动发动机。','让我听听它的声音。','奥罗拉，带我出去兜兜风。','有点闷，把左边车窗打开一半。','主驾车窗开一板','车窗开百分之三十点五'].map(t=>[t,lab.assistant.preview(t)])"""))
p.keyboard.press('/');click('#vPrefs');snap('settings',150)
p.keyboard.press('Escape')
print('states',p.evaluate("states.slice(0,5)"))
(d/(label+'-trace.json')).write_text(json.dumps(p.evaluate("({steps,transcripts})"),ensure_ascii=False,indent=1),'utf8')
(d/(label+'-states.json')).write_text(json.dumps(p.evaluate("states"),ensure_ascii=False,indent=1),'utf8')