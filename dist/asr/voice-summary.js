// Self-reported input categories must stay separate. No transcript or device
// identifier is copied to the aggregate. Keep rejected trials in the raw log.
function latency(values) {
  const times=values.filter(Number.isFinite).sort((a,b)=>a-b);
  const n=times.length;
  const mid=Math.floor(n/2);
  return {
    n,
    medianMs:n?(n%2?times[mid]:(times[mid-1]+times[mid])/2):null,
    p95Ms:n?times[Math.ceil(n*.95)-1]:null
  };
}
export function summarize(trials) {
  const sets=new Map();
  for (const r of trials) {
    const key=JSON.stringify([r.pace,r.engine,r.mode,r.hold]);
    if (!sets.has(key)) sets.set(key,[]);
    sets.get(key).push(r);
  }
  return Array.from(sets.values(),entries=>{
    const {pace,engine,mode,hold}=entries[0];
    const counted=entries.filter(r=>typeof r.matched==='boolean');
    const hits=key=>counted.filter(r=>r[key]===true).length;
    const completed=counted.filter(r=>r.matched);
    return {
      pace,engine,mode,hold,
      input:pace==='预录输入'?'declared-recording':'unverified',
      attempts:entries.length,scored:counted.length,excluded:entries.length-counted.length,
      transcripts:counted.filter(r=>Boolean(r.transcript)).length,
      exact:hits('exactText'),intent:hits('intentMatch'),tools:hits('toolMatch'),
      arguments:hits('argumentMatch'),matched:completed.length,
      needsConfirmation:counted.filter(r=>r.proposal&&!r.matched).length,
      actionsWithoutMatch:counted.filter(r=>!r.matched&&r.actions.length>0).length,
      endpointToText:latency(counted.map(r=>r.endToTranscriptMs)),
      requestToResult:latency(counted.map(r=>r.totalMs)),
      requestToSuccess:latency(completed.map(r=>r.totalMs))
    };
  });
}
