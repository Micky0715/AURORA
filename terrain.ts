import type {BufferGeometry} from 'three';

// Acceleration grid for a vertical ray in the original route coordinate
// system. Store a triangle only in the cells it spans. A strip on a hairpin
// can overlap a second bank, in which case only the topmost face is soil.
// Called at build/inspection time, never as a function of vehicle altitude.
export function surfaceMap(cell=7){
 const cells=new Map<number,number[]>(),data:number[]=[];
 function add(g:BufferGeometry,scale=1){
  const p=g.getAttribute('position'),ix=g.index!;
  for(let f=0;f<ix.count;f+=3){
   const a=ix.getX(f),b=ix.getX(f+1),c=ix.getX(f+2);
   const x=p.getX(a),z=p.getZ(a),y=p.getY(a)*scale;
   const bx=p.getX(b)-x,bz=p.getZ(b)-z,cx=p.getX(c)-x,cz=p.getZ(c)-z;
   const det=bx*cz-bz*cx;
   if(Math.abs(det)<1e-8)continue;
   const key=data.length;
   data.push(x,z,cz/det,-cx/det,-bz/det,bx/det,y,p.getY(b)*scale-y,p.getY(c)*scale-y);
   const minX=Math.floor((x+Math.min(0,bx,cx)-.00001)/cell),maxX=Math.floor((x+Math.max(0,bx,cx)+.00001)/cell);
   const minZ=Math.floor((z+Math.min(0,bz,cz)-.00001)/cell),maxZ=Math.floor((z+Math.max(0,bz,cz)+.00001)/cell);
   for(let i=minX;i<=maxX;i++)for(let j=minZ;j<=maxZ;j++){
    const id=i*4096+j,l=cells.get(id);
    if(l)l.push(key);else cells.set(id,[key]);
   }
  }
 }
 function sample(x:number,z:number){
  const faces=cells.get(Math.floor(x/cell)*4096+Math.floor(z/cell));
  let y=-Infinity;
  if(faces)for(let i=0;i<faces.length;i++){
   const k=faces[i],dx=x-data[k],dz=z-data[k+1];
   const u=dx*data[k+2]+dz*data[k+3],v=dx*data[k+4]+dz*data[k+5];
   if(u>=-.00002&&v>=-.00002&&u+v<=1.00002)y=Math.max(y,data[k+6]+u*data[k+7]+v*data[k+8]);
  }
  return y;
 }
 // The survey is immutable once the plant matrices are baked. Release
 // this temporary index instead of keeping two copies of all terrain.
 function release(){cells.clear();data.length=0;}
 return {add,sample,release,get faces(){return data.length/9;}};
}
