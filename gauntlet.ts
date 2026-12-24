import * as T from 'three';

// Grain follows the leather as the steering column turns. A second, woven
// response belongs to the sleeve. Filter fine detail in the small mirror view.
function textile(base:number,roughness:number,cloth=false){
 const m=new T.MeshPhysicalMaterial({color:base,roughness,side:T.DoubleSide,
   sheen:cloth?.36:.15,sheenRoughness:cloth?.84:.58,sheenColor:cloth?0x434149:0xa89f91,
   clearcoat:cloth?0:.086,clearcoatRoughness:.56});
 m.customProgramCacheKey=()=>cloth?'twill':'glove';
 m.onBeforeCompile=s=>{
  s.vertexShader='varying vec3 grain;\n'+s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ngrain=position;');
  s.fragmentShader='varying vec3 grain;\n'+s.fragmentShader.replace('#include <roughnessmap_fragment>',`
   #include <roughnessmap_fragment>
   vec2 at=grain.xy+grain.z*vec2(.39,.67);
   vec2 tile=at*318.;
   float keep=1.-smoothstep(.22,1.5,max(fwidth(tile.x),fwidth(tile.y)));
   vec3 p3=fract(floor(grain*820.)*.1031);
   p3+=dot(p3,p3.yzx+33.33);
   float fleck=fract((p3.x+p3.y)*p3.z)-.5;
   ${cloth?`
    float thread=sin(4.1*(tile.x+tile.y))*sin(3.8*(tile.x-tile.y));
    diffuseColor.rgb*=.89+.18*thread*keep;
    roughnessFactor+=.094*thread*keep;`:`
    tile.x+=.5*mod(floor(tile.y),2.);
    float pores=1.-smoothstep(.06,.26,length(fract(tile)-.5));
    float fold=sin(524.*grain.y+sin(grain.x*172.)*1.3+sin(49.*grain.z));
    float crease=pow(abs(fold),9.)*smoothstep(.033,.083,-grain.z);
    roughnessFactor+=.095*fleck*keep+.14*pores*keep+.063*crease;
    diffuseColor.rgb*=1.-(.61*pores+.12*fleck)*keep-.17*crease;`}
   `);
 };
 return m;
}

export function gloveRig(model:T.Group,parent:T.Group){
 const rig=new T.Group(),hub=new T.Group();
 rig.position.set(.343,.723,.354);rig.rotation.x=Math.atan(.27);
 parent.add(rig);rig.add(hub);
 const hide=textile(0x343338,.57),fabric=textile(0x1a1a1e,.84,true);
 const ruby=textile(0xcf0a1a,.46);
 const pearl=new T.MeshStandardMaterial({color:0xd6c9bd,metalness:.15,roughness:.53,side:T.DoubleSide});
 const trim=textile(0x18171b,.48);
 const pads=textile(0x25252a,.49);
 const thread=textile(0x88807d,.76,true);
 const sleeves:T.Mesh[]=[];
 for(const hand of [1,-1]){
  for(const part of model.children){
   if(!(part instanceof T.Mesh))continue;
   const id=part.name;
   const sleeve=id==='Sleeve';
   const m=sleeve?fabric:id==='Palm'?hide:id.startsWith('Ruby')?ruby:
     id==='Stitch'||id.startsWith('Silver')?pearl:id==='Thread'?thread:id==='Armor'||id==='Knuckle'?pads:trim;
   const o=new T.Mesh(sleeve?part.geometry.clone():part.geometry,m);
   o.scale.x=hand;o.receiveShadow=true;o.castShadow=id==='Palm';o.frustumCulled=false;
   if(sleeve){
    o.userData.bind=o.geometry.attributes.position.array.slice();
    sleeves.push(o);rig.add(o);
   }else hub.add(o);
  }
 }
 const point=new T.Vector3(),rest=point.clone(),column=new T.Vector3(0,0,1);
 function pose(angle:number,scenic:boolean,fit:'compact'|'full'|'none'='compact'){
   rig.visible=!scenic&&fit!=='none';
   if(!rig.visible||Math.abs(hub.rotation.z-angle)<.0001&&rig.userData.ready&&rig.userData.fit===fit)return;
   rig.userData.fit=fit;
   hub.rotation.z=angle;rig.userData.ready=true;
   for(const o of sleeves){
    const g=o.geometry,p=g.attributes.position;
    for(let i=0;i<p.count;i++){
     rest.fromArray(o.userData.bind,i*3);
     point.copy(rest).applyAxisAngle(column,angle*o.scale.x);
     const mix=T.MathUtils.smoothstep(-rest.z,.132,.4);
     // The wrist is fully attached. Only the distant sleeve bends down
     // towards an elbow anchored below the camera and outside the frame.
     point.lerp(rest,mix);
     const bend=T.MathUtils.smoothstep(-rest.z,.119,.295);
     point.y-=(fit==='full'?.049:.099)*bend;
     point.x+=.013*bend;
     p.setXYZ(i,point.x,point.y,point.z);
    }
    p.needsUpdate=true;g.computeVertexNormals();
   }
 }
 return {pose,get visible(){return rig.visible?hub.children.length:0},get angle(){return hub.rotation.z}};
}
