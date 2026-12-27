// Inserted in a temporary Vite lab only. Elapsed CPU includes time blocked
// on the driver. GPU samples are asynchronous; never call gl.finish().
const glLab=renderer.getContext() as WebGL2RenderingContext;
const timer=glLab.getExtension('EXT_disjoint_timer_query_webgl2');
const probes:any[]=[];
const inFlight:any[]=[];
let sampling=0;
function recordFrame(draw:(now:number)=>void){
 return (now:number)=>{
  const t0=performance.now();
  let query=null;
  if(timer){
    const disjoint=glLab.getParameter(timer.GPU_DISJOINT_EXT);
    while(inFlight.length&&(disjoint||glLab.getQueryParameter(inFlight[0].query,glLab.QUERY_RESULT_AVAILABLE))){
      const entry=inFlight.shift();
      if(!disjoint)entry.frame[4]=glLab.getQueryParameter(entry.query,glLab.QUERY_RESULT)/1e6;
      glLab.deleteQuery(entry.query);
    }
    if((sampling++%7)===0&&inFlight.length<8&&!disjoint){
     query=glLab.createQuery();glLab.beginQuery(timer.TIME_ELAPSED_EXT,query!);
    }
  }
  draw(now);
  const ms=performance.now()-t0;
  if(query)glLab.endQuery(timer.TIME_ELAPSED_EXT);
  const i=renderer.info;
  const frame=[now,tour.elapsed,document.body.dataset.chapter||(drive.active?'manual':'gallery'),ms,null,i.render.calls,i.render.triangles,i.memory.textures,i.memory.geometries,i.programs?.length];
  if(frame[5])probes.push(frame);
  if(query)inFlight.push({query,frame});
 };
}
