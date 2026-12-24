p.on('response',lambda r:print('asr',r.status) if '/api/voice/' in r.url else None)
p.on('console',lambda m:print('warning',ascii(m.text[:135])) if m.type=='warning' and 'Guide' in m.text else None)
print('engines',p.evaluate('Array.from(document.querySelector("#engine").options,o=>o.value)'))
initial=get()
p.evaluate("""()=>{window.framesLog=[];function frame(t){const m=auroraMeasurement;if(m.tour.active)framesLog.push([t,m.tour.id,m.tour.t,m.selected.paint,m.spread,m.parts.windowL,m.drive.speed,m.selected.wheelDesign,m.selected.seatDesign,Object.values(m.parts),m.tour.scorePlaying,m.drive.lens.shutterDistance]);requestAnimationFrame(frame)}requestAnimationFrame(frame)}""")
start=time.perf_counter();click('#startTour')
wait('!auroraMeasurement.tour.active',timeout=45000)
elapsed=time.perf_counter()-start
log=p.evaluate('framesLog');(d/f'{label}.json').write_text(json.dumps(log))
ids=list(dict.fromkeys(x[1] for x in log))
print('elapsed',elapsed,'frames',len(log),'shots',len(ids),'total',get()['tour']['total'])
print('chapters',ids,'longest frames',[(round(a,2),k,round(t,2)) for a,k,t in sorted([(j[0]-i[0],i[1],i[2]) for i,j in zip(log,log[1:])],reverse=True)[:6]])
print('parts',list(map(max,zip(*(x[9] for x in log)))),'selections',[(id,sorted(set(x[n] for x in log if x[1]==id))) for id,n in (('color',3),('wheel',7),('interior',8))])
print('maxSpeed',round(3.6*max(x[6] for x in log),2),'shutter',max(x[11] for x in log),'sound',sum(x[10] for x in log))
for k in ('selected','parts','spread','view'):assert initial[k]==get()[k],k
assert elapsed<30 and len(ids)==13 and max(x[4] for x in log)==1 and min(map(max,zip(*(x[9] for x in log))))==1
for id,n,k in (('color',3,4),('wheel',7,4),('interior',8,3)):assert len(set(x[n] for x in log if x[1]==id))==k
assert sum(x[10] for x in log)>len(log)*.65
assert max(x[11] for x in log)>.3 if not 'reduce' in flags else max(x[11] for x in log)==0
print('clock and playback PASS')
