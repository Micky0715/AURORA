import * as T from 'three';
const inventory:Record<string,[string,string]>={
 doorL:['主驾车门','前铰链连接门体，侧窗和外后视镜随门开启。'],
 doorR:['副驾车门','与主驾门独立开合，玻璃可单独升降。'],
 windowL:['主驾侧窗','玻璃沿门内的倾斜导向降下，开度可单独调节。'],
 windowR:['副驾侧窗','侧窗可独立控制，也可以跟随主驾侧窗开度。'],
 front:['前备箱盖','抬起盖板，观察前部行李舱开口和边缘结构。'],
 engine:['动力舱盖','后方的玻璃与外框一同翻起，露出动力舱。'],
 seat:['座椅','靠背与两侧支撑包裹驾驶者，座面和饰条可以单独选色。'],
 rim:['轮毂','观察辐条、轮圈和制动盘之间的间隙。可在选配中更换造型。'],
 wheel:['车轮','轮胎围绕轮轴滚动。轮毂与制动组件在拆解中分层展开。'],
 brakes:['制动组件','制动钳固定在车轮内侧，隔着辐条可以看到制动盘。'],
 glass:['风挡与灯罩','观察固定透明件的曲率，以及它们和车身之间的配合。'],
 lights:['灯组','照明与转向发光区域均来自车辆原有的灯体。'],
 body:['车身结构','外部覆盖件、座舱与前后舱沿原有空间关系展开。']
};
export function partLight(meshes:T.Mesh[],car:T.Group,refresh:()=>void){
 let selected='',label=false;
 const info=document.getElementById('partInfo')!;
 const overlays=new Map<string,T.Mesh[]>();
 const glow=new T.ShaderMaterial({
  transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,side:T.DoubleSide,
  vertexShader:`varying float vRim;
   void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);
    vRim=1.-abs(dot(normalize(normalMatrix*normal),normalize(p.xyz)));
    gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:`varying float vRim; void main(){
    gl_FragColor=vec4(.95,.69,.35,.095+.45*vRim*vRim);
  }`
 });
 const normalize=(key:string)=>key==='fixed'?'body':key;
 const items=meshes.filter(m=>!m.userData.proxy);
 car.traverse(node=>{
   const tag=node.userData.assembly;
   if(!tag)return;
   node.traverse(m=>{
     if(!(m instanceof T.Mesh)||m.userData.overlay||items.includes(m))return;
     m.userData.part=tag;items.push(m);
   });
 });
 for(const m of items){
   if(m.userData.proxy)continue;
   const id=normalize(m.userData.part);
   if(!inventory[id])continue;
   const edge=new T.Mesh(m.geometry,glow);
   edge.name='selected-'+m.name;edge.renderOrder=42;edge.visible=false;
   edge.userData.overlay=true;
   m.add(edge);
   if(!overlays.has(id))overlays.set(id,[]);
   overlays.get(id)!.push(edge);
 }
 function mark(key:string,show=true){
   key=normalize(key);
   if(selected===key&&label===show)return !!selected;
   if(key&&!overlays.has(key))return false;
   for(const m of overlays.get(selected)??[])m.visible=false;
   selected=key;label=show;
   for(const m of overlays.get(key)??[])m.visible=true;
   if(key&&show){
     info.querySelector('b')!.textContent=inventory[key][0];
     info.querySelector('p')!.textContent=inventory[key][1];
   }
   info.hidden=!show||!key;refresh();return !!key;
 }
 info.querySelector('button')!.onclick=()=>mark('');
 function hit(ray:T.Raycaster){
   const result=ray.intersectObjects(items,false).find(h=>{
    let item:T.Object3D|null=h.object;
    while(item){if(!item.visible)return false;item=item.parent;}
    return true;
   });
   return result?normalize(result.object.userData.part):'';
 }
 return {mark,hit,get key(){return selected;},can:(id:string)=>overlays.has(normalize(id))};
}
