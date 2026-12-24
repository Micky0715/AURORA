p.evaluate("""()=>{window.states=[];new MutationObserver(()=>{let u=document.querySelector('#speech');const s=[u.dataset.state,vTop.innerText,vDetail.innerText];if(states.at(-1)?.join()!=s.join())states.push(s)}).observe(document.querySelector('#speech'),{attributes:true,subtree:true,childList:true})}""")
def st(s): wait("auroraMeasurement.speech==='"+s+"'",timeout=33000)
click('[data-menu=voice]')
if 'replay' in flags:
 st('LISTENING');snap('listen',1640);snap('interim',860)
 st('SUCCESS');snap('asr',120)
 assert get()['parts']['windowL']==.5
 print('PRERECORDED test input', get()['assistant']['last'])
else:
 st('ERROR');snap('denied',220)
p.keyboard.press('/');snap('text',180)
def command17(s):
 if not p.locator('#sayText').is_visible():p.keyboard.press('/')
 p.locator('#sayText').fill(s);p.keyboard.press('Enter')
command17('把主驾车窗全关上');st('SUCCESS')
command17('主驾车窗开一半');st('EXECUTING');snap('action',340);st('SUCCESS');snap('done',130)
command17('再开大一点');st('SUCCESS');command17('另一边也一样');st('SUCCESS');assert get()['parts']['windowR']==.7
command17('我想看看它的内部结构');st('EXECUTING');p.keyboard.press('Escape');st('CANCELLED');snap('cancel',100);p.wait_for_timeout(1000)
print('After cancel',get()['spread'])
print('preview',p.evaluate("""()=>['把它换成曜石黑。','打开两边的车门。','把两边车窗降下来。','我想看看它的内部结构。','帮我打开车门，我想坐进去。','启动发动机。','让我听听它的声音。','奥罗拉，带我出去兜兜风。','有点闷，把左边车窗打开一半。','主驾车窗开一板','车窗开百分之三十点五'].map(t=>[t,lab.assistant.preview(t)])"""))
p.keyboard.press('/');click('#vPrefs');snap('settings',150)
p.keyboard.press('Escape')
print('states',p.evaluate("states.slice(0,5)"))
(d/(label+'-states.json')).write_text(json.dumps(p.evaluate("states"),ensure_ascii=False,indent=1),'utf8')