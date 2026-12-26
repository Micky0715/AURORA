import * as T from 'three';

// The source canopy consists of independent, double-sided alpha-cut cards.
// Area compensate the retained cards for intermediate views. Different
// triangles keep their own pigment, normal, bend direction and UVs.
export function sparseCanopy(source:T.BufferGeometry){
 const g=new T.BufferGeometry(),n=source.attributes.position.count;
 const indices:number[]=[];
 for(let i=0;i<n;i+=6){
  const first=i+(i+5<n&&((i/6*747+57)%29)<14?3:0);
  indices.push(first,first+1,first+2);
 }
 for(const [name,attrib] of Object.entries(source.attributes)){
  const k=attrib.itemSize,a=new Float32Array(indices.length*k);
  for(const [i,v] of indices.entries())for(let j=0;j<k;j++)a[i*k+j]=attrib.getComponent(v,j);
  if(name==='position')for(let i=0;i<a.length;i+=9)for(let j=0;j<3;j++){
   const mid=(a[i+j]+a[i+3+j]+a[i+6+j])/3;
   for(const q of [i+j,i+3+j,i+6+j])a[q]=mid+(a[q]-mid)*1.342;
  }
  g.setAttribute(name,new T.BufferAttribute(a,k));
 }
 return g;
}

/** Use one placement stream. Split it by viewing distance and spatial
 * region so main, shadow and mirror cameras can cull independently. The
 * main and shadow cameras share silhouettes. The small reflection maps
 * can use lighter branches with exactly the same transforms and pigments. */
export function groveDraws(parent:T.Group,source:T.InstancedMesh,capacity:number,tinted=false,mid?:T.BufferGeometry,metres=56,reflected?:T.BufferGeometry){
 const copies=new Map<T.InstancedMesh,T.InstancedMesh>();
 if(reflected)source.layers.disable(0);
 const instances=source.instanceMatrix.count;
 const order=new Uint16Array(instances),keys=new Float64Array(instances);
 const world=new T.Matrix4(),tint=new T.Color();
 parent.remove(source);
 const levels=(mid?[source.geometry,mid]:[source.geometry]).map((geometry,level)=>{
  const size=capacity*(1+level);
  return Array.from({length:Math.ceil(instances/size)},(_,i)=>{
   const o=new T.InstancedMesh(geometry,source.material,size);
   o.name=(level?'Grove mid ':'Grove ')+i;
   if(!reflected)o.layers=source.layers;
   o.castShadow=source.castShadow;o.receiveShadow=source.receiveShadow;
   o.instanceMatrix.setUsage(T.DynamicDrawUsage);
   if(tinted){o.setColorAt(0,tint);o.instanceColor!.setUsage(T.DynamicDrawUsage);}
   o.visible=false;o.count=0;parent.add(o);
   if(reflected){
    const echo=new T.InstancedMesh(reflected,source.material,0);
    echo.name='Grove reflection '+i;
    echo.layers=source.layers;echo.visible=false;
    echo.instanceMatrix=o.instanceMatrix;echo.instanceColor=o.instanceColor;
    echo.receiveShadow=o.receiveShadow;
    copies.set(o,echo);parent.add(echo);
   }
   return o;
  });
 });
 const compare=(a:number,b:number)=>keys[a]-keys[b];
 return (eye:T.Vector3)=>{
   const count=Math.min(instances,source.count);
   const data=source.instanceMatrix.array;
   let close=0;
   for(let i=0;i<count;i++){
    const x=data[i*16+12],z=data[i*16+14];
    const beyond=mid&&(x-eye.x)**2+(z-eye.z)**2>metres*metres;
    if(!beyond)close++;
    // Adjacent longitudinal groups stay close around bends. Reverse every
    // second row to keep the ends of the row next to the next batch.
    const row=Math.floor(x/27);
    keys[i]=(beyond?1e7:0)+row*4096+(row%2?z:-z);
    order[i]=i;
   }
   order.subarray(0,count).sort(compare);
   let cursor=0;
   for(const [level,batches] of levels.entries()){
    const end=level?count:close;
    for(const batch of batches){
     batch.count=Math.min(batch.instanceMatrix.count,end-cursor);
     batch.visible=batch.count!==0;
     const echo=copies.get(batch);
     if(echo){echo.visible=batch.visible;echo.count=batch.count;}
     if(!batch.visible)continue;
     for(let i=0;i<batch.count;i++){
      const from=order[cursor++];
      source.getMatrixAt(from,world);batch.setMatrixAt(i,world);
      if(tinted){source.getColorAt(from,tint);batch.setColorAt(i,tint);}
     }
     batch.instanceMatrix.needsUpdate=true;
     if(tinted)batch.instanceColor!.needsUpdate=true;
     batch.computeBoundingSphere();
     // Allow for the few centimetres of wind in the vertex shader.
     batch.boundingSphere!.radius+=.43;
     if(echo)echo.boundingSphere=batch.boundingSphere;
    }
   }
 };
}
