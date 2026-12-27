import {PartRegistry} from './part-registry';
import {startBrightness} from './instruments';
import {level as qualityName,quality,setupQuality,shadowSize,resolution} from './quality';
import {partLight} from './inspection';
import {CameraDirector} from './cinema';
import {Assistant,type Feedback} from './assistant';
import {beltLine,optics,addPolishedEdge,lampRig} from './glass';
import {immersion} from './driver';
import {cockpitTrim,doorInsert} from './trim';
import {Soundstage} from './sound';
import {exhibition} from './tour';
import {refineHull,panelReflections,windowBuffer} from './optics';
import {stillPass} from './refine';
import {EXRLoader} from 'three/addons/loaders/EXRLoader.js';
import {livePhoto} from './plate';
import {fairPanels,photography,loadCavity,glazing} from './photography';
import {explosion} from './explode';
import {surfaceDetail,installDesigns} from './designs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {testDrive} from './drive';
import {installStage} from './stage';

const $ = (id:string) => document.getElementById(id)!;
const canvas = document.querySelector('canvas')!;
const V = T.Vector3;
import {Vehicle,shutParts,keys,partNames as labels,partAction,action,configDefaults,movingPanels,type Part,type Action,type Reply} from './vehicle';
const options = [
 ['车身漆面','paint',['赛车红 · Rosso Corsa','经典黄','冰川白','海湾蓝','石墨灰','曜石黑','钛银'],['ce0b09','ffc400','f4f6f8','1654bb','687280','15161a','c3c7cd']],
 ['轮毂涂装','rim',['锻造银','钛灰','哑光黑','香槟金'],['a2a7ac','62666b','222329','ac8851']],
 ['制动卡钳','brakes',['摩德纳黄','赛道红','深灰','蓝色'],['ffbc00','e82129','45474b','247eed']],
 ['座椅内饰','seat',['炭黑','酒红','干邑棕','珍珠白'],['343539','871829','96542e','d7d0bf']],
 ['缝线与束带','detail',['赛车红','亮黄','银白','深灰'],['bf1019','e8b00a','e0ddd4','313238']],
 ['空气动力套件','accent',['熔岩橙','车身同色','碳黑','亮黄'],['ff5116','cf0610','181a1b','ffcf00']]
] as const;
const views = {
 face:[[0,.94,7.32],[0,.603,0],20.6],
 back:[[0,.98,-7.48],[0,.603,0],20.6],
 front:[[4.112,.978,6.344],[-.246,.561,.118],20.16],
 wheel:[[2.37,.52,1.47],[.88,.36,1.17],37],
 seats:[[.016,.91,.487],[.07,.595,-.24],82],
 side:[[7.1,1.29,0],[0,.59,0],31],
 rear:[[4.8,1.85,-5.65],[0,.65,0],31],
 inside:[[.342,.967,-.13],[.34,.792,.72],68],
 cabin:[[-.39,1.012,-.21],[.22,.64,.43],83]
} as const;
const photos=$('photosPanel') as HTMLDialogElement;
const still=$('still') as HTMLImageElement;
const stills=document.querySelectorAll<HTMLButtonElement>('[data-still]');
stills.forEach(btn=>btn.onclick=()=>{
 const url='./renders/'+btn.dataset.still+'.png';
 still.src=url;still.alt=btn.textContent+'渲染图';
 ($('saveStill') as HTMLAnchorElement).href=url;
 stills.forEach(b=>b.setAttribute('aria-pressed',String(b===btn)));
});
$('photos').onclick=()=>{stills[0].click();photos.showModal();};
$('closePhoto').onclick=()=>photos.close();
async function setup(){
 // Discover the loopback recognizers before the road textures fill the
 // origin's request queue. No audio input is requested during setup.
 const voiceURL=new URL('./voice-control.js',document.baseURI).href;
 const audio=new Soundstage();
 const speechModule=import(/* @vite-ignore */ voiceURL);
 void speechModule.then(api=>api.localProviders()).catch(()=>{});
 // A queued tour or drive during shader warm-up could otherwise change the
 // camera or start audio before there is a first frame.
 const protectKeys=(e:KeyboardEvent)=>{
   if(!e.ctrlKey&&!e.metaKey&&!e.altKey)e.stopImmediatePropagation();
 };
 window.addEventListener('keydown',protectKeys,true);
 for(const node of document.querySelectorAll<HTMLElement>('header,#dock,.assembly'))node.inert=true;
 const renderer=new T.WebGLRenderer({canvas,antialias:true});
 renderer.setPixelRatio(resolution(canvas.clientWidth,canvas.clientHeight));
 renderer.toneMapping=T.NeutralToneMapping;
 renderer.toneMappingExposure=.76;
 renderer.localClippingEnabled=true;
 renderer.shadowMap.enabled=true;
 renderer.shadowMap.type=T.PCFShadowMap;
 const scene=new T.Scene();
 scene.background=new T.Color(0x24262a);
 const camera=new T.PerspectiveCamera(30,1,.015,85);
 const controls=new OrbitControls(camera,canvas);
 controls.enablePan=false;
 let dirty=true, view='front', inside=false,wordmark=true;
 // Rectangular studio softboxes, baked once in linear HDR for moving highlights.
 const probe=new EXRLoader().loadAsync('./assets/Noir.exr').catch(()=>null);
 const normals=fairPanels().catch(()=>null);
 const localMaps=Promise.all(['Nose','Tail'].map(async name=>{
  const t=await new EXRLoader().loadAsync('./assets/Probe'+name+'.exr');
  t.wrapS=T.RepeatWrapping;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;
  return t;
 })).catch(()=>null);
 const cavityRequest=loadCavity().catch(()=>null);
 const studio=new T.Scene();
 studio.background=new T.Color(.105,.115,.14);
 const loader=new GLTFLoader();
 const [{scene:car},{scene:kit},{scene:gallery},{scene:route},{scene:finish},{scene:biome},{scene:meadow},{scene:grip},{scene:arbor}]=await Promise.all(
   ['Berlinetta','Atelier','Gallery','Bosco','Silk','Grove','Meadow','Corsa3','Branch'].map(name=>loader.loadAsync('./assets/'+name+'.glb')));
 biome.add(meadow,arbor);
 const geo=(name:string)=>(gallery.getObjectByName(name) as T.Mesh).geometry;
 const flat=(name:string)=>geo(name).clone().rotateX(Math.PI/2);
 const cavity=await cavityRequest;
 const plane=flat('Softbox');
 function panel(x:number,y:number,z:number,w:number,h:number,power:number,color:number){
   const mesh=new T.Mesh(plane,new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(power),side:T.DoubleSide}));
   mesh.position.set(x,y,z);mesh.scale.set(w,h,1);mesh.lookAt(0,0,0);studio.add(mesh);
 }
 panel(0,6,0,7,11,2.8,0xfff8ee);
 panel(4,4.8,0,11,.64,11,0xfff9f4);
 panel(-4,3.8,0,12,1.25,10,0xdceaff);
 panel(0,2.65,-6,10,.54,13,0xdbe9ff);
 panel(0,3.6,6,9,1.6,5,0xfff2e1);
 panel(5,2.2,0,9,.14,6,0xfff8ef);
 panel(5,.75,0,12,.18,4,0xdce6ff);
 panel(-5,.75,0,12,.18,4,0xdce6ff);
 panel(0,-5,0,18,18,.17,0xbcc1ce);
 const pm=new T.PMREMGenerator(renderer);
 const hdr=await probe;
 scene.environment=(hdr?pm.fromEquirectangular(hdr):pm.fromScene(studio,.008)).texture;
 hdr?.dispose();
 scene.environmentIntensity=.22;
 studio.children.forEach(m=>(m as T.Mesh<T.PlaneGeometry,T.MeshBasicMaterial>).material.dispose());
 plane.dispose();pm.dispose();
 const reflection=installStage(scene,flat,geo('Cyclorama'));
 const contact=new T.TextureLoader().load('./assets/contact.png',()=>{dirty=true;});
 contact.flipY=false;
 const shadow=new T.Mesh(flat('Contact'),new T.MeshBasicMaterial({map:contact,transparent:true,opacity:.99,depthWrite:false}));
 shadow.rotation.x=-Math.PI/2;shadow.position.y=.004;scene.add(shadow);
 const key=new T.DirectionalLight(0xffefe4,.38);key.position.set(3,7,3);key.castShadow=true;
 Object.assign(key.shadow.camera,{left:-3.6,right:3.6,top:3.6,bottom:-3.6,near:.1,far:17});
 key.shadow.camera.updateProjectionMatrix();key.shadow.mapSize.set(quality.shadow,quality.shadow);key.shadow.normalBias=.009;key.shadow.bias=-.00015;scene.add(key);
 const rim=new T.DirectionalLight(0xcbdfff,.31);rim.position.set(-4,2,-4);scene.add(rim);
 const bounce=new T.HemisphereLight(0xf0f5ff,0xc7b9aa,.47);scene.add(bounce);
 const maps=await localMaps;
 const windows=windowBuffer(renderer,camera);
 const lampLevel={value:0};
 const lamps=lampRig(scene);
 const rig=photography(maps,{...windows.uniforms,lampLevel,...optics});
 let extraVertices=0,surfaces=0;
 const fair=await normals;
 let polished=0;
 // A screen-aligned wordmark at virtual depth behind the car. Preserve the real body silhouette.
 const labelSheet=document.createElement('canvas');labelSheet.width=3072;labelSheet.height=512;
 const labelInk=labelSheet.getContext('2d')!;
 // Wide cut, drawn locally so the model lettering stays consistent on every machine.
 const ink=labelInk.createLinearGradient(0,40,0,450);
 ink.addColorStop(0,'#535357');ink.addColorStop(1,'#19191d');labelInk.fillStyle=ink;
 labelInk.translate(217,49);labelInk.transform(.976,0,-.385,1,0,0);
 const fields=[
 [0,'M417 0H114Q0 0 0 113V150Q0 242 105 242H265Q290 242 290 266Q290 301 253 301H8L0 405H302Q420 405 420 290V250Q420 147 308 147H151Q127 147 127 125Q127 102 158 102H410Z'],
 [452,'M0 0H412L402 106H139V166H383V267H139V405H0Z'],
 [880,'M148 0H335Q449 0 449 119V280Q449 405 310 405H12L19 304H274Q314 304 314 250H130Q0 250 0 147V112Q0 0 148 0ZM174 93Q136 93 136 130Q136 161 173 161H314V123Q314 93 276 93Z'],
 [1361,'M145 0H324Q462 0 462 136V266Q462 405 317 405H137Q0 405 0 277V143Q0 0 145 0ZM195 104Q138 104 138 162V250Q138 302 190 302H273Q324 302 324 246V156Q324 104 270 104Z']
 ] as const;
 for(const [x,path] of fields){labelInk.save();labelInk.translate(x,0);labelInk.fill(new Path2D(path),'evenodd');labelInk.restore()}
 for(const x of [1934,2466]){
  labelInk.save();labelInk.translate(x,0);
  labelInk.fill(new Path2D('M0 0H160L235 116L328 0H487L310 201L464 405H300L221 282L122 405H-40L145 195Z'));
  labelInk.restore();
 }
 const logoMap=new T.CanvasTexture(labelSheet);
 const logo=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  depthWrite:false,transparent:true,uniforms:{ink:{value:logoMap},height:{value:.235},top:{value:.418}},
  vertexShader:`varying vec2 coord;uniform float height,top;void main(){
   coord=uv;vec4 z=projectionMatrix*vec4(0.,0.,-12.,1.);
   gl_Position=vec4(position.x*.976,top+position.y*height,z.z/z.w,1.);}`,
  fragmentShader:`varying vec2 coord;uniform sampler2D ink;
    void main(){vec4 t=texture2D(ink,coord);gl_FragColor=vec4(t.rgb,t.a*.84);}`
 }));
 logo.frustumCulled=false;logo.renderOrder=-5;scene.add(logo);
 const showroom=scene.children.filter(o=>!(o instanceof T.Light));

 scene.add(car);
 const panesAndLenses:T.MeshPhysicalMaterial[]=[];
 const registry=new PartRegistry(car);
 const {parts,meshes:occluders}=registry;
 const colors:Record<string,T.MeshStandardMaterial[]>={paint:[],accent:[],rim:[],seat:[],brakes:[],detail:[]};
 const lenses:T.MeshStandardMaterial[]=[];
 const panes:T.Mesh[]=[];

 for(const obj of [...car.children]){
  if(!(obj instanceof T.Mesh))continue;
  const [part,id]=obj.name.split('_');
  const material=id==='2'&&part!=='seat'
   ?T.MeshStandardMaterial.prototype.copy.call(new T.MeshPhysicalMaterial(),obj.material)
   :obj.material.clone();
  obj.material=material;
  obj.userData.part=part;
  // The front badge belongs to the fixed nose (z=2.26 to 2.32 m), beyond
  // the 2.16 m lid edge. It has no separate mechanical action.

  if(id==='21'||id==='22'){
   const paint=new T.MeshPhysicalMaterial({metalness:.24,roughness:.265,clearcoat:.85,clearcoatRoughness:.106,side:T.DoubleSide});
   if(id==='21'){if(fair?.(obj))polished++;surfaceDetail(paint,'paint');}
   rig.coat(paint,false,part);obj.material=paint;colors[id==='21'?'paint':'accent'].push(paint);
  } else if(part==='seat'||part==='rim'||part==='brakes'){
   material.vertexColors=false;
   material.map=null;
   material.metalness=part==='seat'?.03:part==='rim'?.9:.58;
   material.roughness=part==='seat'?.59:part==='rim'?.38:.29;
   if(part==='seat')surfaceDetail(material,'hide');
   colors[part].push(material);
  }
  if(id==='2'&&part!=='seat'){material.roughness=.32;material.metalness=.33;material.clearcoat=.63;material.clearcoatRoughness=.095;surfaceDetail(material,'weave');}
  if(id==='16'&&part!=='seat'){
   // Moulded trim on the dash should retain diffuse colour in the shade.
   material.metalness=.14;material.roughness=.54;
  }
  if(id==='3'){material.roughness=part==='fixed'?.29:.46;material.metalness=.24;}
  // The narrow rear reflector in Berlinetta is backed by the bumper. The
  // imported solid transmission material would redraw the whole world for
  // this 18 mm strip whenever a new camera sees it, even in the window inset.
  if(material.name==='RED_GLASS'&&material.isMeshPhysicalMaterial){
   material.transmission=0;
   material.color.setHex(0x980412);
   material.roughness=.24;material.clearcoat=.92;material.clearcoatRoughness=.1;
   material.transparent=false;material.opacity=1;material.depthWrite=true;
   material.emissive.setHex(0x290005);
  }
  if(part==='wheel'){material.metalness=.035;material.roughness=.61;surfaceDetail(material,'rubber');}
  if(id==='23'){
   obj.material=glazing(part.startsWith('window'));rig.coat(obj.material,true,part);
   windows.attach(obj);
   obj.material.userData.galleryOpacity=obj.material.opacity;
   panesAndLenses.push(obj.material);
   if(part.startsWith('window')){
    panes.push(obj);
   }
  }else obj.castShadow=true;
  if(id==='6'||id==='8')rig.grille(obj,material);
  if(part==='wheel')rig.fill(material,'tire');
  else if(part==='rim')rig.fill(material,'alloy');
  else if((id==='2'||id==='3')&&part!=='seat')rig.fill(material,'carbon');
  if(part==='fixed'&&(id==='15'||id==='16'||id==='2'))rig.cockpit(material);
  if(part==='fixed'&&!['21','22','23'].includes(id)&&material.isMeshStandardMaterial)rig.service(material);
  cockpitTrim(obj,part,id);
  if(id!=='23'&&obj.material.isMeshStandardMaterial)cavity?.apply(obj,obj.material);
  if(part==='lights'){
   material.emissiveMap=material.map;lenses.push(material);
   // Headlamps and tail lamps share one atlas and one imported material.
   // Classify the lens at rest so its emitter colour follows disassembly.
   obj.geometry.setAttribute('emitterRest',obj.geometry.getAttribute('position').clone());
   const previous=material.onBeforeCompile.bind(material);
   const key=material.customProgramCacheKey();
   material.customProgramCacheKey=()=>key+'-lamps';
   material.onBeforeCompile=(s,r)=>{
    previous(s,r);
    Object.assign(s.uniforms,optics,{lampLevel});
    s.vertexShader='attribute vec3 emitterRest; varying vec3 lampP;\n'+s.vertexShader.replace('#include <begin_vertex>',
     '#include <begin_vertex>\nlampP=emitterRest;');
    s.fragmentShader='varying vec3 lampP;uniform float tailLevel,lampBrake,lampLevel,dayLevel,welcome;uniform vec2 signals;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>',`
     #include <emissivemap_fragment>
     float isTail=1.-step(-1.86,lampP.z);
     float wink=(lampP.x>0.?signals.x:signals.y)*smoothstep(.60,.746,abs(lampP.x));
     vec3 head=vec3(.786,.922,1.)*(3.2*lampLevel+.4*dayLevel*(welcome>.001?smoothstep(.0,.28,welcome-(lampP.x<0.?.27:0.)):1.));
     vec3 rear=vec3(2.5,.012,.001)*(.63*tailLevel+1.6*lampBrake);
     totalEmissiveRadiance=mix(mix(head,rear,isTail),vec3(3.1,.54,.016),wink)*max(vec3(.026),totalEmissiveRadiance);
    `);
   };
  }
  const panel=finish.getObjectByName('Silk'+obj.name) as T.Mesh|undefined;
  if(panel){
   const src=obj.geometry,dst=panel.geometry,pair=dst.getAttribute('_pair');
   const ao=src.getAttribute('cavity'),norm=src.getAttribute('normal'),out=dst.getAttribute('normal');
   const ambient=new Float32Array(pair.count),a=new V(),b=new V();
   for(let i=0;i<pair.count;i++){
    const j=pair.getX(i),k=pair.getY(i);
    if(j>=norm.count||k>=norm.count)throw Error('Surface source mismatch');
    if(ao)ambient[i]=(ao.getX(j)+ao.getX(k))*.5;
    if(id==='21'){
     a.fromBufferAttribute(norm,j).add(b.fromBufferAttribute(norm,k)).normalize();
     b.fromBufferAttribute(out,i).lerp(a,.54).normalize();
     out.setXYZ(i,b.x,b.y,b.z);
    }
   }
   if(ao)dst.setAttribute('cavity',new T.BufferAttribute(ambient,1));
   dst.deleteAttribute('_pair');
   extraVertices+=pair.count-norm.count;surfaces++;
   obj.geometry=dst;
  }else if(id==='21')extraVertices+=refineHull(obj);
  if(id==='23')obj.geometry.setAttribute('lensRest',obj.geometry.getAttribute('position').clone());
  if(part.startsWith('door')&&id==='21')doorInsert(obj);
  registry.bind(obj);
 }
 const atlas=panelReflections(renderer,parts);
 rig.link(atlas.uniforms);
 // Keep a pick surface at the closed glass position when the window is down.
 panes.forEach(pane=>{
  const proxy=new T.Mesh(pane.geometry,new T.MeshBasicMaterial({colorWrite:false,depthWrite:false,side:T.DoubleSide}));
  proxy.userData.part=pane.userData.part;
  proxy.userData.proxy=true;
  addPolishedEdge(pane);
  pane.parent!.parent!.attach(proxy);
  occluders.push(proxy);

 });
 const vehicle=new Vehicle();
 const {positions,targets,selected}=vehicle;
 const sliders=new Map<string,HTMLInputElement>();
 const switches=new Map<string,HTMLButtonElement>();
 let cancelVoice=()=>{};
 let toastUntil=0;
 function notice(text:string){
  const msg=$('notice');
  msg.textContent=text;msg.hidden=false;
  clearTimeout(toastUntil);toastUntil=window.setTimeout(()=>msg.hidden=true,2600);
 }
 let feedback=(f:Feedback)=>{if(f.source!=='demo'&&f.state!=='EXECUTING'&&f.state!=='UNDERSTANDING')notice(f.message);};
 const assistant=new Assistant(vehicle,f=>feedback(f));
 let onManual=()=>{assistant.cancel();};
 function dispatch(actions:Action|Action[],snap=false){
  onManual();
  const result=Array.isArray(actions)?vehicle.sequence(actions,{source:'ui',snap}):vehicle.execute(actions,{source:'ui',snap});
  void result.then((r:Reply)=>{if(!r.ok&&!r.cancelled)notice(r.message);});
  return result;
 }
 function command(part:Part,value:number){
   if(!keys.includes(part)||!Number.isFinite(value)||value<0||value>1)return;
   return dispatch(partAction(part,value));
 }
 const switchView=(view:string)=>dispatch(action('set_camera',{view}));
 const configure=(key:string,index:number)=>{audio.event('select',key,index);return dispatch(action('configure',{key,index}));};
 for(const k of keys){
  const button=document.createElement('button');
  button.innerHTML=labels[k]+'<span></span>';button.onclick=()=>command(k,targets[k]?0:1);
  $('switches').append(button);switches.set(k,button);
  if (k.startsWith('window')) {
   const slider=document.createElement('input');
   slider.type='range';slider.min='0';slider.max='100';slider.value='0';
   slider.setAttribute('aria-label',labels[k]+'开度');
   slider.oninput=()=>command(k,Number(slider.value)/100);
   sliders.set(k,slider);$('switches').append(slider);
  }
 }
 const closeAll=()=>{
  onManual();
  return Promise.all(shutParts().map(op=>vehicle.execute(op,{source:'ui'}))).then(results=>{
   const failed=results.find(r=>!r.ok&&!r.cancelled);
   if(failed)notice(failed.message);
  });
 };
 $('shut').onclick=closeAll;
 function updateParts(){
  registry.apply(positions,spread);
  if(!spread)fill.intensity=.62*Math.max(positions.front,positions.engine);
  for(const k of keys){
   const amount=positions[k],button=switches.get(k)!;
   button.classList.toggle('active',amount>0);
   button.querySelector('span')!.textContent=amount===0?'已关闭':amount===1?'已打开':Math.round(amount*100)+'%';
   const group=parts.get(k);
   if(k==='lights'){
    lampLevel.value=amount;
    optics.dayLevel.value=positions.day;
    optics.tailLevel.value=positions.tail;
    optics.signals.value.set(vehicle.signalOn?positions.signalL:0,vehicle.signalOn?positions.signalR:0);
    for(const lens of lenses){lens.emissive.set(0xffffff);lens.emissiveMap=lens.map;lens.emissiveIntensity=1;}
   }else if(!group){continue;}
   else if(k.startsWith('window')){
    const glass=group!.children.find(o=>o instanceof T.Mesh) as T.Mesh|undefined;
    if(glass)for(const e of glass.children)if(!e.userData.overlay)(e as T.Mesh<T.BufferGeometry,T.MeshPhysicalMaterial>).material.opacity=.17+.615*T.MathUtils.smoothstep(amount,0,.12);
    if(sliders.has(k)&&document.activeElement!==sliders.get(k))sliders.get(k)!.value=String(Math.round(amount*100));
    if(k==='windowL')$('liveWindow').textContent=targets[k]===1?'主驾关窗':'主驾开窗';
    $(k+'Quick').textContent=(k==='windowL'?'主驾':'副驾')+(targets[k]===1?'关窗':'开窗');
   }
  }
 }
 const applyDesigns=installDesigns(car,kit,gallery,colors);
 rig.fill(colors.rim[colors.rim.length-1],'alloy');

 function designButtons(id:string,title:string,items:string[],parent:HTMLElement,view:string) {
  const section=document.createElement('section');
  section.className='option';section.id=id;
  section.innerHTML='<div class="row">'+title+'</div><div class="styles"></div>';
  items.forEach((name,index)=>{
   const button=document.createElement('button');
   button.textContent=name;
   button.onclick=()=>{configure(id,index);switchView(view);};
   section.lastElementChild!.append(button);
  });
  parent.append(section);
 }
 designButtons('seatDesign','座椅结构',['原车桶椅','横纹软垫','赛车束带'],$('interior'),'seats');
 let paintFade=1;
 const lastColors=new Map<T.MeshStandardMaterial,[T.Color,T.Color]>();
 function choose(key:string,index:number,snap=false){
  const blend=key==='paint'&&selected.paint!==index&&!snap&&
    !matchMedia('(prefers-reduced-motion: reduce)').matches&&!$('startTour').hasAttribute('disabled');
  lastColors.clear();paintFade=blend?0:1;
  selected[key]=index;
  applyDesigns(selected.wheelDesign,selected.seatDesign);
  if($('detail'))$('detail').hidden=selected.seatDesign===0;
  for (const id of ['wheelDesign','seatDesign']){
    $(id).querySelectorAll('button').forEach((b,i)=>{
      b.classList.toggle('active',selected[id]===i);
      b.setAttribute('aria-pressed',String(selected[id]===i));
    });
  }
  for(const [,id,names,palette] of options){
   const n=selected[id]||0;
   const color=id==='accent'&&n===1?options[0][3][selected.paint||0]:palette[n];
   colors[id].forEach(m=>{
     if(blend&&(id==='paint'||id==='accent'&&n===1))lastColors.set(m,[m.color.clone(),new T.Color('#'+color)]);
     else m.color.set('#'+color);
     if(id==='paint'){
       const paint=m as T.MeshPhysicalMaterial;
       paint.metalness=[.224,.17,.31,.52,.63,.35,.81][n];
       paint.roughness=[.335,.34,.31,.29,.32,.26,.264][n];
       paint.specularIntensity=n===0?.185:n===6?.66:.34;
       paint.clearcoat=n===2?.78:.94;
       paint.clearcoatRoughness=n===4?.128:n===0?.108:n===5?.096:n===6?.143:.107;
       paint.envMapIntensity=n===0?.415:n===6?.88:.72;
     }
   });
   const group=$(id);
   if(group){
    group.querySelector('span')!.textContent=names[n];
    group.querySelectorAll('button').forEach((b,i)=>{b.classList.toggle('active',n===i);b.setAttribute('aria-pressed',String(n===i));});
   }
  }
  atlas.mark();renderer.shadowMap.needsUpdate=true;dirty=true;
 }
 for(const [label,id,names,palette] of options){
  const block=document.createElement('div');block.className='option';block.id=id;
  block.innerHTML='<div class="row">'+label+'<span></span></div><div class="palette"></div>';
  palette.forEach((color,i)=>{
    const b=document.createElement('button');b.title=names[i];b.className='chip';b.setAttribute('aria-label',label+names[i]);
    b.style.setProperty('--color','#'+color);b.onclick=()=>configure(id,i);block.lastElementChild!.append(b);
  });
  $(id==='seat'||id==='detail'?'interior':'spec').append(block);
  if(id==='paint')designButtons('wheelDesign','轮毂造型',['原车五辐','双叉 Y 辐','旋流十二辐','锻造七弦'],$('spec'),'wheel');
 }
 choose('paint',0);
 document.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach(b=>b.onclick=()=>{
  document.querySelectorAll('[data-tab]').forEach(t=>t.classList.toggle('active',t===b));
  for(const name of ['spec','parts','interior'])$(name).hidden=name!==b.dataset.tab;
  if(b.dataset.tab==='interior')shot('seats');
  if(b.dataset.tab==='spec'&&inside)shot('front');
 });
 const explode=$('explode') as HTMLInputElement;
 const assembly=explosion(car,occluders);
 const inspect=partLight(occluders,car,()=>dirty=true);
 const director=new CameraDirector(camera,occluders,parts);
 const fill=new T.HemisphereLight(0xeef4ff,0xffe1cd,0);
 scene.add(fill);
 let spread=0;
 let orbiting=false,show=false;
 let flight:((dt:number)=>boolean)|undefined;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 function orbit(on:boolean){
   orbiting=on;
   $('orbit').textContent=on?'Ⅱ　停止环绕':'↻　自动环绕';
   $('orbit').setAttribute('aria-pressed',String(on));
 }
 function stopMotion(){flight=undefined;orbit(false);}
 controls.addEventListener('start',stopMotion);
 canvas.addEventListener('pointerdown',stopMotion,{capture:true});
 $('orbit').onclick=()=>{
   if(inside||view==='wheel')shot('front',false);
   orbit(!orbiting);
 };
 function present(value:boolean){
   show=value;document.body.classList.toggle('presenting',value);
   $('liveMessage').hidden=true;
   if(value)cancelVoice();
   if(value)window.scrollTo(0,0);
   $('present').setAttribute('aria-pressed',String(value));
   if(!value)orbit(false);
   frame();
 }
 let studioFull=false;
 function fullscreen(value:boolean){
  present(value);
  if(value&&document.fullscreenEnabled&&!document.fullscreenElement){
    studioFull=true;void document.documentElement.requestFullscreen().catch(()=>studioFull=false);
  }else if(!value&&studioFull&&document.fullscreenElement){
    studioFull=false;void document.exitFullscreen().catch(()=>{});
  }
 }
 document.addEventListener('fullscreenchange',()=>{
  if(studioFull&&!document.fullscreenElement){studioFull=false;if(show&&!drive.active)present(false);}
 });
 $('leaveShow').onclick=()=>fullscreen(false);
 $('present').onclick=()=>fullscreen(true);
 $('liveDrive').onclick=()=>$('drive').click();
 $('livePause').onclick=()=>$('pause').click();
 $('liveWindow').onclick=()=>$('windowLQuick').click();
 let voice=()=>{};
 $('liveVoice').onclick=()=>voice();
 window.addEventListener('keydown',e=>{
   if(document.querySelector('dialog[open]')||e.repeat||e.metaKey||e.ctrlKey||e.altKey||e.target instanceof HTMLSelectElement)return;
   if(drive.active||tour.running||e.target instanceof HTMLInputElement||e.target instanceof HTMLTextAreaElement)return;
   if(e.code==='KeyF')fullscreen(!show);
   else if(e.code==='Escape'&&show&&!drive.active)fullscreen(false);
   else if(!drive.active&&e.code==='KeyR')$('orbit').click();

 });
 ($('present') as HTMLButtonElement).disabled=false;
 const frontOffset=new V().fromArray(views.front[0]).sub(new V().fromArray(views.front[1]));
 const expandedOffset=new V(11.55,10.5,12.49).sub(new V(0,.96,0));
 type Bookmark={name:string,position:T.Vector3,focus:T.Vector3,selected:Record<string,number>,fov:number};
 let bookmark:Bookmark|undefined,spreadStart=frontOffset.clone(),spreadAim=new V();
 let lastOrbit=new V(),lastFrame=new V(),lastFov=20;
 function setSpread(value:number){
  if(value===spread)return;
  if(!spread){
   bookmark={name:view,position:camera.position.clone(),focus:controls.target.clone(),selected:{...selected},fov:camera.fov};
   vehicle.resetParts();
   updateParts();stopMotion();
   if(inside||view==='wheel')shot('front',false);
   spreadStart.copy(camera.position).sub(controls.target);
   spreadAim.copy(controls.target);
   lastFov=camera.fov;
   view='front';
   lastOrbit.copy(spreadStart);lastFrame.copy(spreadStart);
   document.body.classList.add('exploring');
  }
  const relative=camera.position.clone().sub(controls.target);
  if(lastFrame.distanceToSquared(relative)>1e-7){
   // Rebase a deliberate zoom or orbit, then ease it out as the user
   // returns to their original camera. Never accumulate mesh transforms.
   offsetDelta.setFromUnitVectors(lastOrbit.clone().normalize(),relative.clone().normalize());
   relativeZoom=relative.length()/lastOrbit.length();
   anchoredAt=Math.max(spread,.01);
  }
  spread=value;
  explode.value=String(Math.round(value*100));
  $('ratio').textContent=explode.value+'%';
  explode.style.setProperty('--spread',explode.value+'%');
  explode.setAttribute('aria-valuetext',explode.value+'%');
  ($('assemble') as HTMLButtonElement).disabled=!value;
  ($('explore') as HTMLButtonElement).disabled=value===1;
  panes.forEach(pane=>pane.children.forEach(edge=>{if(!edge.userData.overlay)edge.visible=value===0;}));
  assembly.apply(value);renderer.shadowMap.needsUpdate=true;
  reflection.visible=value<.87&&!inside;
  (reflection.material as T.ShaderMaterial).uniforms.fade.value=1-T.MathUtils.smoothstep(value,0,.87);
  shadow.material.opacity=.99-.88*value;
  const reach=T.MathUtils.smoothstep(value,0,.88);
  fill.intensity=reach*3.5;
  rim.intensity=1.13+reach*1.28;
  key.intensity=1.45-.33*reach;
  renderer.toneMappingExposure=.79-.093*reach;
  if(value===0){
    document.body.classList.remove('exploring');
    inspect.mark('',false);orbit(false);
    const prev=bookmark;bookmark=undefined;
    offsetDelta.identity();relativeZoom=1;anchoredAt=1;
    if(prev){
     const changed=Object.keys(prev.selected).some(k=>selected[k]!==prev.selected[k]);
     if(changed)change(prev.selected);
     shot(prev.name,false);
     camera.position.copy(prev.position);controls.target.copy(prev.focus);controls.update();frame();
    }else shot('front',false);
    dirty=true;return;
  }
  controls.maxDistance=12+value*16;controls.minDistance=3+reach*3.1;
  controls.target.copy(spreadAim).lerp(new V(0,.96,0),reach);
  // Preserve the observer's side of the car. Only change the elevation,
  // distance and the small amount of azimuth needed to separate the wheels.
  const current=new T.Spherical().setFromVector3(spreadStart),final=new T.Spherical().setFromVector3(expandedOffset);
  const hero=Math.round((current.theta-final.theta)/Math.PI)*Math.PI+final.theta;
  const a=T.MathUtils.clamp(hero-current.theta,-.46,.46);
  const distance=T.MathUtils.lerp(current.radius,final.radius,Math.pow(reach,.69));
  lastOrbit.setFromSphericalCoords(distance,T.MathUtils.lerp(current.phi,final.phi,reach),current.theta+a*reach);
  const influence=T.MathUtils.smoothstep(value,0,anchoredAt);
  lastFrame.copy(lastOrbit).applyQuaternion(new T.Quaternion().slerp(offsetDelta,influence)).multiplyScalar(T.MathUtils.lerp(1,relativeZoom,influence));
  camera.position.copy(controls.target).add(lastFrame);controls.update();
  lastFrame.copy(camera.position).sub(controls.target);
  dirty=true;
 }
 const offsetDelta=new T.Quaternion();let relativeZoom=1,anchoredAt=1;
 explode.disabled=false;
 $('explore').onclick=()=>dispatch([action('stop_engine'),action('set_exploded_view',{amount:1})]);
 explode.oninput=()=>{void dispatch(action('set_exploded_view',{amount:Number(explode.value)/100}),true).then(r=>{if(!r.ok)explode.value=String(Math.round(spread*100));});};
 $('assemble').onclick=()=>dispatch(action('restore_vehicle'));
 const cabinUI=immersion(dispatch);
 const drive=testDrive(scene,camera,renderer,route,biome,flat('Instrument'),occluders,grip,vehicle,audio,dispatch,active=>{
   if(spread)setSpread(0);
   if(active){

    updateParts();
   }
   showroom.forEach(o=>o.visible=!active);
   shadow.visible=true;shadow.material.opacity=active?.83:.99;
   cabinUI.toggle(active);
   controls.enabled=!active;
   if(!active){assembly.controls(0,0,0);assembly.steer(0);assembly.roll(0);}
   key.castShadow=!active;
   for(const mesh of occluders){
    mesh.receiveShadow=active&&mesh.material instanceof T.MeshStandardMaterial&&!mesh.material.transparent;
   }
   $('liveDrive').textContent=active?'返回展厅':'进入试驾';
   shot(active?'inside':'front',false);

 });
 ($('drive') as HTMLButtonElement).disabled=false;
 for(const key of ['windowL','windowR'] as const){
  const button=$(key+'Quick');
  button.onclick=()=>command(key,targets[key]===1?0:1);
 }
 // Horizontal support points from the Berlinetta hull, mirrored about the
 // centreline. Fit the *preset* distance so wheel zoom still works normally.
 const outline=[[.05,2.42],[.28,2.39],[.58,2.24],[.9,2.01],[1.15,.43],
   [.99,-1.79],[.944,-2.05],[.71,-2.32],[.37,-2.41],[.156,-2.42]];
 const radius=frontOffset.length();
 function wideAngle(aspect:number){
  if(spread>0){
    const wide=T.MathUtils.smoothstep(spread,0,.76);
    return T.MathUtils.lerp(lastFov,Math.max(23.1,2*Math.atan(.33/aspect)*180/Math.PI),wide);
  }
  const angle=controls.getAzimuthalAngle(),sn=Math.sin(angle),cs=Math.cos(angle);
  let span=0;
  for(const [px,pz] of outline){
   for(const sign of [-1,1]){
    const x=px*sign-controls.target.x,z=pz-controls.target.z;
    span=Math.max(span,Math.abs(x*cs-z*sn)/(radius-x*sn-z*cs));
   }
  }
  const door=T.MathUtils.smoothstep(Math.max(positions.doorL,positions.doorR),0,1);
  const hood=T.MathUtils.smoothstep(Math.max(positions.front,positions.engine),0,1);
  const safe=Math.max(.281,span/.914)*(1+Math.max(.156*door,.105*hood));
  const width=T.MathUtils.lerp(safe,.281,T.MathUtils.smoothstep(spread,0,.25));
  return Math.max(views.front[2],2*Math.atan(width/aspect)*180/Math.PI);
 }
 function frame(){
  if(!canvas.clientWidth||!canvas.clientHeight)return;
  const aspect=canvas.clientWidth/canvas.clientHeight;
  logo.material.uniforms.height.value=Math.min(.235,.16*aspect);logo.material.uniforms.top.value=Math.min(.474,.325*aspect);
  const ratio=resolution(canvas.clientWidth,canvas.clientHeight);
  if(ratio!==renderer.getPixelRatio())renderer.setPixelRatio(ratio);
  if(canvas.width!==Math.floor(canvas.clientWidth*ratio)||canvas.height!==Math.floor(canvas.clientHeight*ratio)){
   renderer.setSize(canvas.clientWidth,canvas.clientHeight,false);
  }
  camera.aspect=aspect;
  camera.fov=drive.active?camera.fov:inside?views[view][2]:view==='front'?wideAngle(aspect):Math.max(views[view][2],2*Math.atan((view==='wheel'?.31:.414)/aspect)*180/Math.PI);
  camera.updateProjectionMatrix();dirty=true;
 }
 function shot(name:string,animate=true){
  const canGlide=animate&&!inside&&!spread&&!drive.active&&!reduced.matches&&!['inside','cabin','seats'].includes(name);
  stopMotion();
  const startPoint=camera.position.clone(),origin=controls.target.clone(),start=new T.Spherical().setFromVector3(camera.position.clone().sub(origin));
  const oldFov=camera.fov;
  if(spread)setSpread(0);
  document.querySelector<HTMLElement>('.title')!.hidden=['wheel','seats','cabin','inside'].includes(name);
  view=name;inside=['inside','cabin','seats'].includes(name);
  renderer.shadowMap.needsUpdate=true;
  rig.visibility.value=inside?0:maps?.87:hdr?.69:1;
  for(const pane of panesAndLenses){
   pane.opacity=drive.active?pane.userData.galleryOpacity*.47:pane.userData.galleryOpacity;
  }
  key.intensity=drive.active?.48:inside?1.86:1.45;
  rim.intensity=drive.active?.42:inside?2.25:1.13;
  bounce.intensity=drive.active?1.18:inside?1.42:.34;
  scene.environmentIntensity=drive.active?.82:inside?.93:hdr?.36:.74;
  renderer.toneMappingExposure=drive.active?.9:inside?.76:.79;
  reflection.visible=!inside;
  const [from,to]=views[name];
  camera.position.fromArray(from);controls.target.fromArray(to);
  controls.minDistance=name==='wheel'?.95:3;controls.maxDistance=inside?1.1:12;
  controls.maxPolarAngle=inside?Math.PI-.15:Math.PI*.49;
  controls.minPolarAngle=inside?.1:.2;
  if(inside){
   controls.target.copy(camera.position).add(new V().fromArray(to).sub(camera.position).normalize().multiplyScalar(.015));
   controls.minDistance=controls.maxDistance=.015;
  }
  controls.rotateSpeed=inside?-.52:.7;controls.enableZoom=!inside;
  controls.update();frame();
  if(canGlide){
   const finishPoint=camera.position.clone(),end=controls.target.clone(),finish=new T.Spherical().setFromVector3(camera.position.clone().sub(end));
   const angle=finish.theta-start.theta;
   const turn=Math.atan2(Math.sin(angle),Math.cos(angle));
   const fov=camera.fov;
   let elapsed=0;
   const duration=500+180*Math.abs(turn);
   flight=(dt:number)=>{
     elapsed+=dt;
     const x=Math.min(1,elapsed/duration),u=x*x*(3-2*x);
     director.glide(startPoint,origin,finishPoint,end,u,controls.target);
camera.fov=T.MathUtils.lerp(oldFov,fov,u);camera.updateProjectionMatrix();
     camera.lookAt(controls.target);dirty=true;
     if(x===1){controls.update();frame();}
     return x<1;
   };
   flight(0);
  }
  document.querySelectorAll<HTMLButtonElement>('[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===view));
 }
 document.querySelectorAll<HTMLButtonElement>('[data-view]').forEach(b=>b.onclick=()=>switchView(b.dataset.view!));
 controls.addEventListener('change',()=>dirty=true);
 ($('goDrive') as HTMLButtonElement).disabled=false;
 const studioBody=document.body;
 const menu=(id:string)=>{
  if(drive.active||show)id='';
  if(id)cancelVoice();
  studioBody.dataset.tool=studioBody.dataset.tool===id?'':id;
  document.querySelectorAll('[data-menu]').forEach(b=>b.setAttribute('aria-expanded',String(b.getAttribute('data-menu')===studioBody.dataset.tool)));
  frame();
 };
 for(const button of document.querySelectorAll<HTMLButtonElement>('[data-menu]')){
   if(button.dataset.menu==='voice')button.title='语音控制 · V     文字控车 · /';
   button.onclick=()=>{const id=button.dataset.menu!;if(id==='voice')voice();else menu(id);};
 }
 $('closeTools').onclick=()=>menu('');
 $('goDrive').onclick=()=>{menu('');$('drive').click()};
 $('backHome').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();$('backHome').click()}};
 $('backHome').onclick=()=>{if(!drive.active){menu('');shot('front')}};
 document.querySelectorAll('[data-view]').forEach(b=>b.addEventListener('click',()=>menu('')));
 

 document.querySelector('.camera')!.append($('orbit'),$('photos'));
 $('actions').append($('reset'));
 $('info').append(...document.querySelectorAll('footer a'));
 window.addEventListener('keydown',e=>{
   if(e.code==='Escape'&&!photos.open)menu('');
 });
 new MutationObserver(()=>{if((show||drive.active)&&studioBody.dataset.tool)menu('')}).observe(studioBody,{attributes:true,attributeFilter:['class']});

 new ResizeObserver(frame).observe(canvas);shot('front',false);
 $('reset').onclick=()=>{vehicle.cancel();setSpread(0);vehicle.restorePower(false);void closeAll();change(configDefaults);document.querySelector<HTMLButtonElement>('[data-tab=spec]')!.click();shot('front');};
 const ray=new T.Raycaster();
 function pick(e:PointerEvent){
  if(drive.active)return;
  const box=canvas.getBoundingClientRect();
  ray.setFromCamera(new T.Vector2((e.clientX-box.left)/box.width*2-1,1-(e.clientY-box.top)/box.height*2),camera);
  if(spread)return inspect.hit(ray);
  const hit=ray.intersectObjects(occluders,false).find(h=>{
   const id=h.object.userData.part;
   if(id==='windowL'||id==='windowR'){
    const side=id==='windowL'?1:-1;
    if(!inside && camera.position.x*side<.15)return false;
    if(h.object.userData.proxy)return positions[id]>.03;
    const p=h.object.worldToLocal(h.point.clone());
    return h.object.parent!.visible&&p.y+h.object.parent!.position.y>beltLine(p.z);
   }
   return true;
  });
  if(hit?.object.userData.part==='glass'&&Math.abs(hit.point.z)>1.55&&!spread)return hit.point.z>0?'lights':'tail';
  return hit?.object.userData.part;
 }
 const plate=livePhoto(canvas,()=>{
  stopMotion();cancelVoice();menu('');frame();dirty=true;
 },()=>tour.running||drive.active||show||!pickingReady);
 let gesture:PointerEvent|null=null,pickingReady=false,tap=0;
 let previousTap={x:0,y:0,at:-1e3};
 canvas.addEventListener('dblclick',e=>{
   if(!pickingReady||drive.active||tour.running||plate.active||e.button!==0)return;
   window.clearTimeout(tap);previousTap.at=-1e3;gesture=null;
   menu('');shot('front');
 });
 canvas.onpointerdown=e=>{gesture=pickingReady&&e.isPrimary&&e.button===0?e:null};
 canvas.onpointermove=e=>{
  if(!pickingReady)return;
  if(gesture&&Math.hypot(gesture.clientX-e.clientX,gesture.clientY-e.clientY)>6)gesture=null;
  if(!e.buttons&&!drive.active)canvas.style.cursor=(spread?!!pick(e):keys.includes(pick(e)))?'pointer':'grab';
 };
 canvas.onpointercancel=()=>gesture=null;
 canvas.onpointerup=e=>{
  if(!gesture||gesture.pointerId!==e.pointerId)return;
  gesture=null;
  if(drive.active||tour.running||plate.active)return;
  const part=pick(e);
  const now=performance.now(),x=e.clientX,y=e.clientY;
  if(now-previousTap.at<288&&Math.hypot(previousTap.x-x,previousTap.y-y)<9){
    window.clearTimeout(tap);previousTap.at=-1e3;menu('');shot('front');return;
  }
  previousTap={at:now,x,y};
  const original=targets[part],state=spread;
  tap=window.setTimeout(()=>{
  if(drive.active||tour.running||plate.active||state!==spread||targets[part]!==original)return;
  if(spread){
    if(part)dispatch(action('focus_component',{part}));else inspect.mark('',false);
    return;
  }
  if(keys.includes(part)){command(part,targets[part]?0:1);document.querySelector<HTMLButtonElement>('[data-tab=parts]')!.click();}
  },290);
 };
 // Snapshot the controls, not just the preset name. A visitor may have
 // orbited, zoomed, set a partial window, or left the car half disassembled.
 const defaultConfig={...selected};
 const change=(settings:Record<string,number>)=>{
  Object.assign(selected,settings);choose('paint',selected.paint);
 };
 const mix=audio.settings;
 const unlock=()=>{if(!audio.ctx||audio.ctx.state==='suspended')void audio.unlock();};
 window.addEventListener('pointerdown',unlock,{capture:true,passive:true});
 window.addEventListener('keydown',unlock,true);
 window.addEventListener('keydown',e=>{
  if(!drive.active&&!document.body.classList.contains('touring')&&!e.repeat&&e.code==='KeyM'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!(e.target instanceof HTMLInputElement))audio.mute();
 });
 document.querySelectorAll<HTMLInputElement>('[data-mix]').forEach(input=>{
  const channel=input.dataset.mix!;
  input.value=String(Math.round(mix[channel]*100));
  input.oninput=()=>void dispatch(action('set_volume',{channel,value:Number(input.value)/100}));
 });
 document.querySelectorAll<HTMLElement>('[data-mute]').forEach(b=>b.onclick=()=>audio.mute());
 $('power').onclick=()=>dispatch(action(vehicle.ready?'stop_engine':'start_engine'));
 $('blip').onclick=()=>dispatch([action('start_engine'),action('rev_engine')]);

 drive.direct(()=>{if(director.cue)director.apply();});
 const currentView=()=>drive.active?drive.view:view;
 vehicle.connect({
  motion:drive.motion,paddle:drive.paddle,shifting:drive.shifting,view:currentView,settled:()=>!flight,stopCamera:stopMotion,
  camera:(id,snap)=>{if(drive.active)drive.camera(id);else shot(id,!snap);},
  spread:()=>spread,explode:setSpread,focus:name=>inspect.mark(name,true),paint:choose,paintDone:()=>paintFade===1,
  part:(k,to)=>{
   const slider=sliders.get(k);
   if(slider)slider.value=String(Math.round(to*100));
   dirty=true;
  },
  drive:drive.toggle,brake:drive.brake,
  volume:audio.volume,
  getVolume:k=>mix[k],
  event:(e,k,v)=>{
   audio.event(e,k,v);
   if(e==='move'&&k.startsWith('window'))drive.showWindow(k);
  }
 });
 let drivingTask:AbortController|undefined;
 async function switchDrive(){
  if(!drive.active)cabinUI.fullscreen(true);
  drivingTask?.abort();
  const abort=drivingTask=new AbortController();
  onManual();
  const steps:Action[]=drive.active?[action('stop_vehicle'),action('return_showroom'),action('stop_engine')]:[
   ...(spread?[action('restore_vehicle')]:[]),
   ...movingPanels.filter(k=>positions[k]||targets[k]).map(k=>partAction(k,0)),
   action('start_engine'),action('start_test_drive')];
  const result=await vehicle.sequence(steps,{source:'ui',signal:abort.signal});
  if(!result.ok&&!result.cancelled)notice(result.message);
  if(drivingTask===abort)drivingTask=undefined;
 }
 $('drive').onclick=switchDrive;
 drive.exit(()=>void switchDrive());
 const tour=exhibition({
  drive,camera:director,audio,vehicle,assistant,notice,refresh:()=>{updateParts();frame();},
  photo:on=>plate.showcase(on),
  highlight:name=>{inspect.mark(name,false);},
  light:(level,scan,brand,day)=>{
   rig.sweep.value=scan;wordmark=brand;optics.welcome.value=day;
   if(!drive.active){
    renderer.toneMappingExposure=(inside?.76:.79)*level;
    if(!inside)rig.visibility.value=(maps?.87:hdr?.69:1)*Math.min(1.3,level);
   }
   dirty=true;
  },
  save(){
   const origin=bookmark;
   const saved={road:{...vehicle.road},power:vehicle.ready,config:{...selected},targets:{...targets},view,spread,orbiting,show,
    camera:camera.position.clone(),focus:controls.target.clone(),menu:studioBody.dataset.tool};
   drivingTask?.abort();cancelVoice();stopMotion();inspect.mark('',false);
   if(show)present(false);
   menu('');
   return ()=>{
    stopMotion();setSpread(0);change(saved.config);shot(saved.view,false);
    vehicle.cancel();Object.assign(vehicle.road,saved.road);vehicle.resetParts(saved.targets);vehicle.restorePower(saved.power);
    updateParts();setSpread(saved.spread);
    if(saved.spread&&origin)bookmark=origin;
    if(saved.show)present(true);
    else if(saved.menu&&saved.menu!=='voice')menu(saved.menu);
    camera.position.copy(saved.camera);controls.target.copy(saved.focus);controls.update();
    frame();orbit(saved.orbiting);
   };
  },
  reset(){
   stopMotion();setSpread(0);change(defaultConfig);
   vehicle.cancel();vehicle.resetParts();vehicle.restorePower(false);
   updateParts();shot('front',false);
  }
 });
 setupQuality(()=>{
   shadowSize(key);
   reflection.getRenderTarget().setSize(quality.reflector,Math.round(quality.reflector*.625));
   drive.quality();renderer.shadowMap.needsUpdate=true;frame();
 });
 const still=stillPass(renderer,camera,scene);
 const refreshMirror=reflection.onBeforeRender;
 let refining=false;
 reflection.onBeforeRender=function(...args){if(!refining)refreshMirror.apply(this,args);};

 // Queue the vehicle shaders together instead of stalling on each material
 // at first draw. The linear floor pass and the display use different variants.
 $('loading').textContent='正在准备车漆、玻璃与灯光…';
 const target=renderer.getRenderTarget();
 try{
  renderer.setRenderTarget(reflection.getRenderTarget());
  const floorPrograms=renderer.compileAsync(car,camera,scene);
  renderer.setRenderTarget(target);
  const paintReady=renderer.compileAsync(car,camera,scene);
  await Promise.all([floorPrograms,paintReady]);
 }finally{renderer.setRenderTarget(target)}
 // Display a real frame of the car while the remaining road programs and
 // audio finish. Keep the controls locked until the offscreen pass is over.
 frame();updateParts();windows.begin(true);
 renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
 renderer.render(scene,camera);
 // Keep orbit/zoom live during asynchronous road compilation. Picking
 // and commands remain locked until the offscreen rehearsal has restored
 // the scene. Save the last visitor pose across that synchronous swap.
 const orbitEye=camera.position.clone(),orbitTarget=controls.target.clone();
 let previewFrame=0,rehearsing=false;
 const preview=()=>{
  if(previewFrame)return;
  previewFrame=requestAnimationFrame(()=>{
   previewFrame=0;
   frame();windows.begin(true);renderer.render(scene,camera);
  });
 };
 const inspectNow=()=>{
  if(rehearsing||drive.active)return;
  orbitEye.copy(camera.position);orbitTarget.copy(controls.target);
  preview();
 };
 controls.addEventListener('change',inspectNow);
 $('loading').textContent='可拖动查看　·　正在准备试驾与音效';
 $('loading').classList.add('preview');
 performance.mark('aurora-preview');
 await new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));
 try{await Promise.all([drive.prime(()=>{rehearsing=true;}).finally(()=>{
    camera.position.copy(orbitEye);controls.target.copy(orbitTarget);controls.update();frame();
    rehearsing=false;
   }),tour.ready,audio.ready]);
 }catch(error){console.warn('Road warm-up deferred',error)}
 controls.removeEventListener('change',inspectNow);
 if(previewFrame)cancelAnimationFrame(previewFrame);
 camera.position.copy(orbitEye);controls.target.copy(orbitTarget);controls.update();frame();
 let last=performance.now();
 let lastInput=last,rest=0,arc=0,decelerate=0;
 const wake=()=>{
   lastInput=performance.now();
   if(rest){
    decelerate=.26;
    rest=arc=0;
    studioBody.classList.remove('resting');
   }
 };
 for(const type of ['pointerdown','pointermove','wheel','keydown','focusin','touchstart'])window.addEventListener(type,wake,{passive:true,capture:true});
 document.addEventListener('visibilitychange',wake);
 function standby(now:number,dt:number){
   if(tour.running||drive.active){lastInput=now;rest=arc=decelerate=0;studioBody.classList.remove('resting');return;}
   if(plate.active||spread||inside||view!=='front'||orbiting||flight||gesture||reduced.matches||
     document.hidden||studioBody.dataset.tool||show||photos.open||assistant.busy||vehicle.data.pending||
     !$('speech').hidden||!$('cutList').hidden||controls.getDistance()<6.2){
     lastInput=now;
     if(rest)wake();
   }
   if(now-lastInput>12000){
     if(!rest)studioBody.classList.add('resting');
     rest+=dt*.001;
     const easeIn=T.MathUtils.smoothstep(rest,0,1.35);
     const delta=.095*Math.sin(rest*.152)*easeIn;
     camera.position.sub(controls.target).applyAxisAngle(camera.up,delta-arc).add(controls.target);
     arc=delta;
     controls.update();dirty=true;
     // A low-energy sweep does not alter the vehicle state or play an effect.
     rig.sweep.value=-(rest%19)/19;
   }else if(decelerate>0){
     decelerate=Math.max(0,decelerate-dt*.001);
     if(!decelerate)rig.sweep.value=0;
     dirty=true;
   }
 }

 let rumbleTime=0,column=0;
 updateParts();
 renderer.setAnimationLoop(now=>{
  const wall=Math.max(0,now-last);last=now;const elapsed=Math.min(100,wall);
  tour.tick(elapsed);
  if(tour.paused&&!dirty)return;
  const dt=tour.paused?0:elapsed;
  const moving=vehicle.step(dt);
  if(paintFade<1){
   paintFade=Math.min(1,paintFade+dt/208);
   for(const [mat,[from,to]] of lastColors)mat.color.lerpColors(from,to,T.MathUtils.smoothstep(paintFade,0,1));
   if(paintFade===1){lastColors.clear();atlas.mark();}
   dirty=true;
  }
  standby(now,dt);
  const powerButton=$('power') as HTMLButtonElement;
  if(powerButton.dataset.state!==vehicle.power){
   powerButton.dataset.state=vehicle.power;
   powerButton.disabled=['starting','stopping'].includes(vehicle.power);
   powerButton.textContent={starting:'正在启动…',on:'熄火',off:'启动发动机',stopping:'正在熄火…'}[vehicle.power];
  }
  if(flight&&!flight(dt))flight=undefined;
  if(dt&&orbiting&&!flight&&!drive.active&&!photos.open){
    if(tour.running){
     const delta=new V(0,.58,0).sub(controls.target).multiplyScalar(1-Math.exp(-dt*.003));
     camera.position.add(delta);controls.target.add(delta);
    }
    camera.position.sub(controls.target).applyAxisAngle(camera.up,dt*(tour.running?Math.PI*2/15000:.00024)).add(controls.target);
    controls.update();dirty=true;
  }
  if(!flight&&view==='front'&&(moving||dirty)){
   const fov=wideAngle(camera.aspect);
   if(Math.abs(camera.fov-fov)>.00001){camera.fov=fov;camera.updateProjectionMatrix();}
  }
  logo.visible=wordmark&&!plate.active&&!drive.active&&!inside&&view!=='wheel'&&spread<.02;
  logo.material.uniforms.top.value=Math.min(.474,.325*camera.aspect);

  if(drive.dashboard(inside&&!spread,dt/1000,positions.lights,view==='inside',column))dirty=true;
  const cranking=vehicle.power==='starting';
  const button=cranking?1:vehicle.ready?.46:vehicle.power==='stopping'?.22:0;
  if(button!==startBrightness.value){startBrightness.value=button;dirty=true;}
  if(!drive.active&&!spread){
   rumbleTime+=dt*.001;
   const amplitude=inside&&(cranking||vehicle.ready)&&drive.motionEnabled?
    (cranking?.0041:vehicle.revving?.0018:.00043):0;
   const tremor=amplitude*(.71*Math.sin(rumbleTime*65)+.29*Math.sin(rumbleTime*37));
   if(column!==tremor){column=tremor;assembly.steer(column);dirty=true;}
  }
  if(drive.update(dt/1000,positions.windowL,positions.lights,positions.windowR)){
   // The showroom bounce is a useful fill in open daylight, but it must not
   // light a dark forest or shine through metres of rock above the tunnel.
   const c=drive.climate;
   const skyFill=(1-c.dark)*(1-.75*c.dawn)*(1-.64*c.rainIntensity);
   key.intensity=.48*skyFill;
   rim.intensity=.42*skyFill+.037*c.dark;
   bounce.intensity=1.18*skyFill+.064*c.dark;
   fill.intensity=0;
   assembly.steer(drive.wheelAngle);
   assembly.controls(drive.sim.finger,drive.sim.pull,drive.sim.dial);
   assembly.roll(drive.distance);
   dirty=true;
  }
  if(!tour.paused){
   const motion=drive.motion();
   const cabinNow=motion.active||inside;

   audio.update(vehicle,motion,cabinNow,Math.sin(controls.getAzimuthalAngle())*.44);
  }
  if(director.cue){
    if(!drive.active)director.apply(inside&&drive.motionEnabled&&vehicle.power==='starting'?.00105*Math.sin(tour.elapsed*65):0);
    dirty=true;
  }
  if(!dirty&&!moving){
   if(!drive.active&&!photos.open&&!document.hidden&&!gesture){
    refining=true;
    try{windows.begin(!inside);still.step(now);}finally{refining=false;}
    if(plate.pending){
     if(still.present())plate.capture();
     else if(plate.late){renderer.render(scene,camera);plate.capture();}
    }
   }
   return;
  }
  still.reset(now);
  renderer.shadowMap.autoUpdate=drive.active;
  if(moving)renderer.shadowMap.needsUpdate=true;
  if(moving)updateParts();
  lamps(positions.lights,drive.active,spread,vehicle.road.beam==='high');
  rig.lids.value.set(positions.front*(1-spread),positions.engine*(1-spread),spread);
  if(cavity)cavity.weight.value=(inside?.26:1)*(1-.92*spread)*(1-.34*Math.max(positions.doorL,positions.doorR,positions.front,positions.engine));
  windows.begin(!inside);
  const refreshShadow=renderer.shadowMap.needsUpdate;
  atlas.update(positions,!inside&&!spread);
  renderer.shadowMap.needsUpdate=refreshShadow;
  dirty=false;
  if(drive.active)drive.draw();else renderer.render(scene,camera);
  if(drive.active)drive.inset(renderer,positions.windowL,positions.windowR);
  else if(plate.late)plate.capture();
 });
 pickingReady=true;$('loading').hidden=true;performance.mark('aurora-controls');
 window.removeEventListener('keydown',protectKeys,true);
 for(const node of document.querySelectorAll<HTMLElement>('header,#dock,.assembly'))node.inert=false;
 ($('startTour') as HTMLButtonElement).disabled=false;
 ($('pickCut') as HTMLButtonElement).disabled=false;
 document.querySelectorAll<HTMLButtonElement>('#seat button,#detail button').forEach(b=>b.addEventListener('click',()=>shot('seats')));
 document.querySelectorAll<HTMLButtonElement>('#rim button,#brakes button').forEach(b=>b.addEventListener('click',()=>shot('wheel')));
 document.querySelectorAll<HTMLButtonElement>('#paint button,#accent button').forEach(b=>b.addEventListener('click',()=>{if(inside||view==='wheel')shot('front');}));
 Object.defineProperty(window,'auroraMeasurement',{get:()=>({rest,quality:qualityName,pixels:[canvas.width,canvas.height],pixelRatio:renderer.getPixelRatio(),selectedPart:inspect.key,cinema:{ready:director.ready,id:director.id,collisions:director.collisions},speech:document.getElementById("speech")?.dataset.state,assistant:{busy:assistant.busy,last:assistant.last,context:assistant.context},audio:audio.stats(),vehicle:vehicle.data,tour:tour.stats(),surfaces,extraVertices,atlas:atlas.captures,refractions:windows.copies,polished,probes:maps?.length??0,hdr:!!hdr,samples:still.samples,show,orbiting,gliding:!!flight,azimuth:controls.getAzimuthalAngle(),baked:!!cavity,softboxes:rig.visibility.value>0?8:0,drive:drive.stats(),spread,islands:assembly.islands,parts:{...positions},view,selected:{...selected},openness:positions.windowL})});
 const {bindVoice}=await speechModule;
 const mic=bindVoice({assistant,audio,open:()=>{if(studioBody.dataset.tool)menu('');},blocked:()=>tour.running||photos.open});
 cancelVoice=mic.interrupt;
 onManual=()=>mic.interrupt();
 feedback=mic.feedback;voice=mic.toggle;
}
setup().catch(error=>{console.error(error);$('loading').hidden=false;$('loading').textContent='加载失败 · '+error.message;});
