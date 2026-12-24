"""Keyboard route through the release UI. No microphone or scripted film."""
actions=[]
press=p.keyboard.press
def until(expr,t=30000):
    wait("()=>{const m=auroraMeasurement;return "+expr+"}",timeout=t)
def say(text,*,outcome='SUCCESS',message='',shot=None,check=None,**targets):
    before=get()
    press('/')
    p.locator('#sayText').fill(text)
    press('Enter')
    until("['SUCCESS','CANCELLED','ERROR'].includes(m.speech)")
    m=get()
    note=p.locator('#vTop').inner_text()
    actual=m['parts']
    ok=m['speech']==outcome and message in note and all(abs(actual[k]-v)<.0001 for k,v in targets.items())
    if outcome!='SUCCESS':
        ok=ok and actual==before['parts'] and m['vehicle']['power']==before['vehicle']['power']
    if check:ok=ok and check(m)
    item=dict(input=text,source='text',expected=targets,status=m['speech'],message=note,
      before=before['parts'],after=actual,power=m['vehicle']['power'],kph=round(m['drive']['speed']*3.6,1),passed=ok)
    actions.append(item)
    (d/(label+'.json')).write_text(json.dumps(actions,indent=1,ensure_ascii=False),'utf8')
    print(text,note,outcome,ok,flush=True)
    assert ok,item
    if shot:snap(shot,30)
say('把副驾驶位车窗降下来',windowL=0,windowR=1,shot='passenger')
say('主驾窗开到三成',windowL=.3,windowR=1)
say('副驾驶座车窗',outcome='ERROR',message='要打开还是关闭',shot='clarify')
say('打开一半',windowL=.3,windowR=.5)
say('关上',windowL=.3,windowR=0)
say('请勿启动发动机',outcome='CANCELLED',message='已取消')
say('我没说要打开车窗',outcome='CANCELLED',message='已取消')
say('他问你能开车窗吗',outcome='ERROR',message='询问')
say('请打开窗帘',outcome='ERROR',message='侧窗')
say('打开主驾车窗右边',outcome='ERROR',message='哪一边')
say('打开转向灯',outcome='ERROR',message='哪一边')
say('右边',signalR=1,signalL=0)
say('关闭转向灯',signalR=0,signalL=0)
say('把左边车窗打开一半',windowL=.5,windowR=0)
say('再开大一点',windowL=.7,windowR=0)
say('另一边也一样',windowL=.7,windowR=.7)
say('全部关上',windowL=0,windowR=0)
say('把车换成黑色，打开车灯，然后让我坐进去。',doorL=1,lights=1,tail=1,shot='compound')
say('带我出去兜兜风',doorL=0,check=lambda m:m['drive']['active'])
press('Escape')
until("m.speech==='IDLE'&&m.drive.active&&m.vehicle.power==='on'")
p.keyboard.down('w')
until('m.drive.speed>22')
p.keyboard.up('w')
say('打开驾驶位车门',outcome='ERROR',message='请先停车',doorL=0,check=lambda m:m['drive']['speed']>0,shot='refuse')
say('那先停车，再帮我打开车门',doorL=1,check=lambda m:m['drive']['speed']==0,shot='brake')
say('带我回到展厅',check=lambda m:not m['drive']['active'] and m['vehicle']['power']=='off')
ready()
assert not errors
print('CONVERSATION PASS',len(actions))
