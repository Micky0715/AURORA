"""Use the deployed UI and keyboard to drive, change weather and shift.
No lab probes, pilot, timetable, fake clock, model edits, or microphone.
"""
press=p.keyboard.press
ev=p.evaluate
records=[]


def until(expr,timeout=24000):
    wait("()=>{const m=auroraMeasurement,d=m.drive,v=m.vehicle,c=d.climate,r=v.road;return "+expr+"}",timeout=timeout)


def record(tag):
    m=get()
    dr=m['drive']
    records.append(dict(test=tag,settings=m['vehicle']['road'],actual=dr['climate'],
        rpm=dr['rpm'],speed=dr['speed'],gear=dr['gear'],powertrain=dr['powertrain'],
        lights=m['parts']['lights'],tail=m['parts']['tail'],cycles=dr['rain']['cycles'],
        hits=dr['rain']['hits'],erased=dr['rain']['erased'],sounds=m['audio']['events']))
    (d/(label+'.json')).write_text(json.dumps(records,ensure_ascii=False,indent=1),'utf8')
    print(tag,dr['gear'],round(dr['speed'],1),flush=True)


def say(text,cond):
    press('/')
    p.fill('#sayText',text)
    press('Enter')
    until("m.speech==='SUCCESS'&&("+cond+")")
    record(text)
    press('Escape')


click('#goDrive')
until('d.active&&v.power==="on"')
p.wait_for_timeout(2100)
record('first person')
for k,name in [('2','sport'),('3','race'),('4','wet'),('5','electric'),('6','hybrid'),
               ('7','performance'),('8','qualifying'),('1','comfort')]:
    press(k)
    until("r.mode==='"+name+"'")
    p.wait_for_timeout(530)
    assert get()['vehicle']['speed']==0
    assert not get()['drive']['external']
    if name=='electric':
        until('v.rpm===0&&v.gear===1')
        a=get()['audio']['events'].get('paddle',0)
        press('e')
        p.wait_for_timeout(430)
        assert get()['vehicle']['gear']==1 and get()['audio']['events'].get('paddle',0)==a
    record(name)
press('g')
until("document.body.classList.contains('roadPanel')")
p.select_option('#roadMode','wet')
p.select_option('#roadShift','manual')
p.select_option('#roadWiper','off')
p.locator('#roadRain').press('End')
until('c.rain>.92&&c.time===0&&r.mode==="wet"&&r.transmission==="manual"&&r.wiper==="off"')
record('day, wet, no wiper')
snap('day-rain',0)
p.locator('#roadTime').press('End')
until('c.time===1&&m.parts.lights===1&&m.parts.tail===1')
record('night auto lights')
for key in ['high','off','low']:
    p.select_option('#roadLamp',key)
    until('!m.parts.lights&&!m.parts.tail' if key=='off' else f'm.parts.lights===1&&r.beam==="{key}"')
    record('select lamp '+key)
for k in ['intermittent','low','high','auto']:
    p.select_option('#roadWiper',k)
    count=get()['drive']['rain']['cycles']
    until(f'r.wiper==="{k}"&&d.rain.cycles>{count}')
    record('select wiper '+k)
p.select_option('#roadMode','sport')
click('#roadClose')
for state in ('off','intermittent','low','high','auto'):
    press('r');until(f'r.wiper==="{state}"')
    record('key R '+state)
for name,condition in [('high','r.beam==="high"&&m.parts.lights===1'),('off','!m.parts.lights'),('low','r.beam==="low"&&m.parts.lights===1')]:
    press('l');until(condition);record('key L '+name)
press('m');until('r.transmission==="auto"')
press('m');until('r.transmission==="manual"')
record('key M both ways')
say('切换到黄昏','r.time===.5')
until('c.time===.5')
snap('wet-sunset',0)
say('切换到夜间','r.time===1')
say('停止下雨','r.rain===0')
until('c.rain===0')
wet=get()['drive']['climate']['roadWetness']
assert wet>.2
p.wait_for_timeout(3250)
later=get()['drive']['climate']['roadWetness']
assert 0<later<wet
record('wet road persists')
say('来点雨','r.rain===.4')
say('再大一点','r.rain===.72')
say('雨刮器快一点','r.wiper==="high"')
say('切换自动雨刮','r.wiper==="auto"')
until('c.rain>.65')
p.keyboard.down('w')
try:
    until('v.speed>9&&v.gear===1')
finally:
    p.keyboard.up('w')
a=get()['audio']['events'].get('paddle',0)
for key,gear in [('e',2),('q',1)]:
    press(key)
    until(f'v.gear==={gear}&&!v.pending&&!d.powertrain.shift')
    a+=1
    assert get()['audio']['events']['paddle']==a
    record('real '+key+' shift')
p.keyboard.down('s')
try:
    until('v.speed===0')
finally:
    p.keyboard.up('s')
press('q')
p.wait_for_timeout(400)
assert get()['vehicle']['gear']==1 and get()['audio']['events']['paddle']==a
record('floor rejection without click')
press('Escape')
until('!d.active&&!v.pending&&v.power==="off"&&m.samples===8')
assert not get()['audio']['missing']
print('Driving choices verified',len(records))
