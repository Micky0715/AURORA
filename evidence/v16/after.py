# Identical W inputs at 60 simulation ticks/s on both production builds.
# Hold presentation between ticks to capture exact poses without pausing physics or the shutter.
click('#goDrive');wait('auroraMeasurement.drive.sky===1 && auroraMeasurement.drive.samples===6',timeout=80000)
p.keyboard.press('f');snap('inside',540);p.keyboard.press('h');snap('lake',510)
p.evaluate("""()=>{
 const raf=window.requestAnimationFrame.bind(window);
 window.frameClock={now:performance.now(),todo:[],next:0};
 window.requestAnimationFrame=cb=>{frameClock.todo.push(cb);return ++frameClock.next};
 window.stepFrame=()=>{const list=frameClock.todo.splice(0);frameClock.now+=1000/60;
    for(const fn of list)fn(frameClock.now);return auroraMeasurement.drive.travel}
}""")
p.wait_for_timeout(200);p.evaluate("stepFrame()")
p.keyboard.down('w')
for tag,n in [('start',98),('curve',104),('bend',56),('cockpit',64)]:
 if tag=='cockpit':p.keyboard.press('h')
 p.evaluate('''async n=>{for(let i=0;i<n;i++){
     stepFrame(); if(i%5===0)await new Promise(resolve=>setTimeout(resolve,8));
 }}''',n)
 m=get()['drive']
 print(tag,m['speed']*3.6, m['travel'],m.get('lens'))
 p.screenshot(path=str(d/f'{label}-{tag}.png'),timeout=26000)
p.keyboard.up('w')
print('matched views ready')
