"""Repeated visits to every cut in the same production tab, without a capture clock."""
from pathlib import Path
import runpy

# Start with a short clean trailer, use the other variants, then replay it.
# In particular a previously checked clean option must not silently suppress
# the spoken handoff when the user explicitly unchecks it.
playlist=[
 ('first30', {'rain','clean'}),
 ('quick45', {'quick'}),
 ('spoken30', {'rain'}),
 ('full150', set()),
 ('replay30', {'rain','clean'}),
]
assert not ({'quick','rain','clean','audit'} & flags), 'Use playlist without a single-film selection'
record=[]
# Avoid false positives where a reset to defaults happens to match the entry state.
initial=get()
for command in ('把车换成黑色','把左边车窗打开一半'):
    p.keyboard.press('/')
    p.fill('#sayText',command)
    p.keyboard.press('Enter')
    wait('auroraMeasurement.speech==="SUCCESS"',timeout=30000)
    p.keyboard.press('Escape')
    ready()
custom=get()
assert custom['selected']['paint']!=initial['selected']['paint'] and custom['parts']['windowL']==.5
start=p.evaluate('performance.timeOrigin')
env={name:globals()[name] for name in ('p','b','wait','get','ready','click','snap','errors','json','time','adapter','baseline','gpu','preset')}
for stem, options in playlist:
    print('playlist',stem,flush=True)
    site=d/stem
    site.mkdir()
    before=get()
    assert not before['vehicle']['pending'] and not before['drive']['active'] and not before['tour']['running']
    visit=runpy.run_path(str(Path(__file__).with_name('playback.py')),init_globals={
        **env,'d':site,'label':'playback','flags':flags|options,'single_film':True})
    o=visit['o']
    row=o['runs'][0]
    after=get()
    assert p.evaluate('performance.timeOrigin')==start
    assert not o['micCount'] and not o['last']['loop'] and o['last']['clean']==('clean' in options)
    assert after['selected']==custom['selected']==before['selected']
    assert after['parts']==custom['parts']==before['parts'],(after['parts'],before['parts'])
    assert after['vehicle']['power']==before['vehicle']['power'] and after['vehicle']['spread']==before['vehicle']['spread']
    assert after['quality']==preset
    assert not errors,errors
    record.append(dict(cut=stem,wallStartMs=round(row['start'],1),round=row['id'],flags=o['flags'],frames=row['stats'],
        hitches=row['bumps'],chapters=row['chapters'],speech=len(row['speech']),cameraOutside=row['external'],
        waitedOnActions=row['held'],clean=bool(o['last']['clean']),returned=o['backInShowroom'],nodes=row['nodes'],
        firstPartyMicRequests=o['micCount'],partsRestored=True,unchangedNavigation=True,
        selected=after['selected'],windowL=after['parts']['windowL']))
    (d/'playlist.json').write_text(json.dumps(dict(browser=b.version,adapter=adapter,quality=preset,runs=record),
        indent=1,ensure_ascii=False)+'\n','utf8')
assert len(record)==len(playlist)
print('verified full playlist in one tab')
