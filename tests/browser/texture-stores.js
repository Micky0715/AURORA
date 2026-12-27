// Test-page instrumentation. A lower bound for the immutable texture
// stores only, excluding transient buffers and driver padding/compression.
(()=>{
 const proto=WebGL2RenderingContext.prototype,stores=new Map();
 const units=new Map([
  [0x8229,1],[0x822a,2],[0x822b,2],[0x8051,3],[0x8058,4],[0x8c43,4],[0x8c41,3],
  [0x881a,8],[0x881b,6],[0x8814,16],[0x8815,12],[0x8c3a,4],[0x8c3d,4],
  [0x81a5,2],[0x81a6,3],[0x8cac,4],[0x88f0,4],[0x822d,2],[0x822e,4],[0x822f,4],[0x8230,8]]);
 const bind=new Map([[0x0de1,0x8069],[0x806f,0x806a],[0x8c1a,0x8c1d],[0x8513,0x8514]]);
 for(const op of ['texStorage2D','texStorage3D','deleteTexture']){
   const fn=proto[op];
   proto[op]=function(...a){
     const ret=fn.apply(this,a);
     if(op==='deleteTexture')stores.delete(a[0]);
     else if(bind.has(a[0])){
      const texture=this.getParameter(bind.get(a[0]));
      if(texture){
       const [target,levels,format,w,h,d=1]=a;
       let px=0;
       for(let i=0;i<levels;i++)px+=Math.max(1,w>>i)*Math.max(1,h>>i)*(target===0x8513?6:target===0x806f?Math.max(1,d>>i):d);
       stores.set(texture,[px*(units.get(format)??0),format]);
      }
     }
     return ret;
   };
 }
 window.stores=()=>({count:stores.size,bytes:[...stores.values()].reduce((v,r)=>v+r[0],0),
   unknown:[...new Set([...stores.values()].filter(r=>!r[0]).map(r=>r[1]))]});
})();
