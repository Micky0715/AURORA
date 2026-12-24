import * as T from 'three';

// A single shared midpoint per edge, projected towards both tangent planes.
// Lock open seams and sharp creases. Leave existing vertex order intact.
export function refineHull(mesh:T.Mesh){
 const g=mesh.geometry as T.BufferGeometry,idx=g.index;
 if(!idx)return 0;
 const p=g.getAttribute('position'),n=g.getAttribute('normal');
 const edges=new Map<number,number>(),pairs:number[][]=[],tri:number[]=[];
 function mid(a:number,b:number){
  if(a>b)[a,b]=[b,a];
  const key=a*p.count+b,hit=edges.get(key);
  if(hit!==undefined){pairs[hit][2]++;return hit+p.count;}
  edges.set(key,pairs.length);pairs.push([a,b,1]);return p.count+pairs.length-1;
 }
 for(let i=0;i<idx.count;i+=3){
  const a=idx.getX(i),b=idx.getX(i+1),c=idx.getX(i+2);
  const ab=mid(a,b),bc=mid(b,c),ca=mid(c,a);
  tri.push(a,ab,ca,ab,b,bc,ca,bc,c,ab,bc,ca);
 }
 const v=new T.Vector3(),na=v.clone(),nb=v.clone(),lift=v.clone();
 for(const [name,a] of Object.entries(g.attributes)){
  const k=a.itemSize,values=new Float32Array((p.count+pairs.length)*k);
  for(let i=0;i<a.count;i++)for(let j=0;j<k;j++)values[i*k+j]=a.getComponent(i,j);
  pairs.forEach(([i,j,count],e)=>{
   const o=(p.count+e)*k;
   for(let c=0;c<k;c++)values[o+c]=(values[i*k+c]+values[j*k+c])*.5;
   if(name==='normal')v.fromArray(values,o).normalize().toArray(values,o);
   if(name!=='position'||count!==2)return;
   na.fromBufferAttribute(n,i);nb.fromBufferAttribute(n,j);
   v.fromBufferAttribute(p,j).sub(lift.fromBufferAttribute(p,i));
   const len=v.length();
   if(len<.002||na.dot(nb)<.73||Math.max(Math.abs(v.dot(na)),Math.abs(v.dot(nb)))>.38*len)return;
   lift.copy(nb).multiplyScalar(v.dot(nb)).addScaledVector(na,-v.dot(na)).multiplyScalar(.125);
   lift.clampLength(0,Math.min(.0035,.055*len));
   v.fromArray(values,o).add(lift).toArray(values,o);
  });
  g.setAttribute(name,new T.BufferAttribute(values,k));
 }
 g.setIndex(tri);g.computeBoundingBox();g.computeBoundingSphere();
 return pairs.length;
}

// A real orthographic capture of each moving panel in its rest frame.
// Ray intersections use its current inverse transform, even mid-animation.
export function panelReflections(renderer:T.WebGLRenderer,parts:Map<string,T.Group>){
 const ids=['doorL','doorR','front','engine'];
 const target=new T.WebGLRenderTarget(768,768,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
 const planes=ids.map(()=>new T.Matrix4()),amount=new T.Vector4();
 const light=new T.DirectionalLight(0xfff8f3,2.4);light.position.set(2,5,2);
 const views=ids.map((id,i)=>{
  const root=parts.get(id)!,stage=new T.Scene();
  stage.add(light.clone(),new T.HemisphereLight(0xffffff,0x989da5,1.55));
  const cam=new T.OrthographicCamera(-.84,.84,.84,-.84,.01,5);
  const center=new T.Vector3(...([[.84,.56,.06],[-.84,.56,.06],[0,.654,1.61],[0,1,-1.24]][i] as [number,number,number]));
  const axis=[new T.Vector3(1,0,0),new T.Vector3(-1,0,0),new T.Vector3(0,1,.22),new T.Vector3(0,1,-.18)][i].normalize();
  if(i>=2)cam.up.set(0,0,-1);
  cam.position.copy(center).addScaledVector(axis,2);cam.lookAt(center);cam.updateMatrixWorld();
  const basis=cam.matrixWorld.clone().setPosition(center).invert();
  const links:{from:T.MeshStandardMaterial,to:T.MeshLambertMaterial}[]=[];
  for(const obj of root.children){
   if(!(obj instanceof T.Mesh)||obj.userData.proxy||obj.material.transparent)continue;
   const to=new T.MeshLambertMaterial({map:obj.material.map,side:T.DoubleSide});
   links.push({from:obj.material,to});stage.add(new T.Mesh(obj.geometry,to));
  }
  return {stage,cam,basis,root,links};
 });
 let dirty=true,captures=0;
 function update(pos:Record<string,number>,enabled:boolean){
  amount.set(0,0,0,0);
  if(!enabled)return;
  views.forEach(({root,basis},i)=>{
   root.updateWorldMatrix(true,false);
   planes[i].makeTranslation(...root.position.toArray()).multiply(root.matrixWorld.clone().invert()).premultiply(basis);
   amount.setComponent(i,T.MathUtils.smoothstep(pos[ids[i]],0,.25));
  });
  if(!dirty)return;
  const clear=renderer.getClearColor(new T.Color()),alpha=renderer.getClearAlpha();
  renderer.setClearColor(0,0);target.scissorTest=true;
  try{
   views.forEach(({stage,cam,links},i)=>{
    links.forEach(({from,to})=>to.color.copy(from.color));
    target.viewport.set((i%2)*384,Math.floor(i/2)*384,384,384);
    target.scissor.copy(target.viewport);renderer.setRenderTarget(target);renderer.render(stage,cam);
   });
   dirty=false;captures++;
  }finally{renderer.setRenderTarget(null);renderer.setClearColor(clear,alpha);}
 }
 return {update,mark:()=>dirty=true,get captures(){return captures;},uniforms:{
   panelAtlas:{value:target.texture},panelFrame:{value:planes},openness:{value:amount}
 }};
}

// Shared undistorted colour buffer. Capture once just before the first window.
export function windowBuffer(renderer:T.WebGLRenderer,main:T.PerspectiveCamera){
 const pixels={value:null as T.FramebufferTexture|null},active={value:0},size={value:new T.Vector2()};
 let copied=false,enabled=false,copies=0;
 function begin(on:boolean){enabled=on;copied=false;}
 function attach(mesh:T.Mesh){
  mesh.renderOrder=3;
  mesh.onBeforeRender=(r,s,c)=>{
   active.value=0;
   if(!enabled||c!==main||r.getRenderTarget())return;
   if(!copied){
    renderer.getDrawingBufferSize(size.value);
    const {x:w,y:h}=size.value;
    if(!pixels.value||pixels.value.image.width!==w||pixels.value.image.height!==h){
     pixels.value?.dispose();pixels.value=new T.FramebufferTexture(w,h);
     pixels.value.minFilter=pixels.value.magFilter=T.LinearFilter;
    }
    renderer.copyFramebufferToTexture(pixels.value);copied=true;copies++;
   }
   active.value=1;
  };
 }
 return {begin,attach,get copies(){return copies;},uniforms:{paneSource:pixels,paneEnabled:active,paneSize:size}};
}
