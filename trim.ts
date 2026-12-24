import {startBrightness,ignitionLegend} from './instruments';
import * as T from 'three';

// Attribute is frozen in the measured, unhinged model. Grain must follow
// the actual surfaces during steering, door motion and exploded inspection.
const density=new Uint8Array(256*256*4);
let seed=0x3a29;
for(let i=0;i<density.length;i++){
 seed=(Math.imul(seed,1664525)+1013904223)>>>0;density[i]=seed>>>24;
}
const pores=new T.DataTexture(density,256,256);
pores.magFilter=T.LinearFilter;pores.minFilter=T.LinearMipmapLinearFilter;
pores.wrapS=pores.wrapT=T.RepeatWrapping;pores.generateMipmaps=true;pores.needsUpdate=true;

const legend=ignitionLegend();
export function cockpitTrim(mesh:T.Mesh,part:string,id:string){
 const m=mesh.material as T.MeshStandardMaterial;
 const door=part==='doorL'||part==='doorR';
 const wheel=id==='15',weave=id==='2',trim=id==='16';
 if(!(door||part==='fixed')||!(wheel||weave||trim))return;
 mesh.geometry.setAttribute('upholstery',mesh.geometry.getAttribute('position').clone());
 const hook=m.onBeforeCompile.bind(m),prior=m.customProgramCacheKey();
 m.customProgramCacheKey=()=>prior+'-cabin-'+id+(door?'door':'');
 if(wheel){m.metalness=.055;m.roughness=.49;}
 if(trim){m.metalness=.065;m.roughness=.575;}
 m.onBeforeCompile=(s,r)=>{
  hook(s,r);s.uniforms.grainAtlas={value:pores};
  s.vertexShader='attribute vec3 upholstery;varying vec3 chair;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nchair=upholstery;');
  s.fragmentShader='uniform sampler2D grainAtlas;varying vec3 chair;\n'+s.fragmentShader
   .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    vec2 panelUV=`+(door?'chair.zy+vec2(.21,.44)*abs(chair.x);':'chair.xy+vec2(.47,.75)*chair.z;')+`
    float visibleGrain=1.-smoothstep(.0012,.0039,length(fwidth(panelUV)));
    float cabinSkin=step(.41,chair.y)*(1.-smoothstep(.92,1.24,abs(chair.z)))*(1.-smoothstep(.73,.82,abs(chair.x)));
    vec3 fibre=texture2D(grainAtlas,panelUV*3.06).rgb-.5;
    float leather=cabinSkin*visibleGrain;
    float grainV=texture2D(grainAtlas,panelUV*.49).b-.5;
    `+(weave?`
     float twist=sin((panelUV.x+panelUV.y)*1340.)*sin((panelUV.x-panelUV.y)*1190.);
     diffuseColor.rgb*=1.+leather*(twist*.19+fibre.x*.12);
     roughnessFactor=clamp(roughnessFactor+leather*(twist*.069+fibre.r*.06),.15,.74);
    `:`
     vec3 albedo=diffuseColor.rgb;
     float redPanel=step(.14,albedo.r-albedo.g)*cabinSkin;
     float wear=smoothstep(.03,.22,albedo.g)*(1.-redPanel)*cabinSkin;
     diffuseColor.rgb=mix(albedo,albedo*.84+vec3(.009,.0093,.0104),cabinSkin);
     diffuseColor.rgb*=1.+leather*(fibre.b*.27+grainV*.088);
     roughnessFactor=clamp(roughnessFactor+leather*(fibre.g*.22+grainV*.096)-.132*wear,.29,.86);
    `+(door?`
     float threadDist=abs(chair.y-(.713+.027*chair.z-.085*chair.z*chair.z));
     float stitch=.48+.52*cos(chair.z*1348.);
     float seam=(1.-smoothstep(.00048,.00134,threadDist))*redPanel*visibleGrain;
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.17,.095),.89*seam*smoothstep(.12,.58,stitch));
     diffuseColor.rgb*=1.-.32*redPanel*(1.-smoothstep(.0007,.002,abs(threadDist-.002)));
    `:`
     vec3 hubBox=(chair-vec3(.343,.723,.354))/vec3(.202,.185,.111);
     float handRest=1.-smoothstep(.08,.32,abs(hubBox.y));
     float padding=handRest*smoothstep(.45,.81,abs(hubBox.x))*(1.-smoothstep(.9,1.17,length(hubBox)));
     diffuseColor.rgb*=1.-.24*padding;
     roughnessFactor-=.09*padding;
    `)))
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
     vec3 grainDir=vec3(fibre.xy,.0);
     grainDir-=normal*dot(normal,grainDir);
     normal=normalize(normal+grainDir*leather*.11);`);
  if(trim&&!door){
   s.uniforms.startLevel=startBrightness;s.uniforms.startMask={value:legend};
   s.fragmentShader='uniform float startLevel;uniform sampler2D startMask;\n'+s.fragmentShader
    .replace('#include <color_fragment>',`#include <color_fragment>
     vec2 pad=vec2((.343-chair.x)/.030,(chair.y-.644)/.017);
     float pwm=(1.-smoothstep(.008,.022,abs(chair.z-.338)))*(1.-smoothstep(.44,.52,max(abs(pad.x),abs(pad.y))));
     float ink=texture2D(startMask,clamp(pad+.5,vec2(0.),vec2(1.))).a*pwm;
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.006,.007,.009),pwm*.78);
     diffuseColor.rgb+=ink*vec3(.12,.045,.046);`)
    .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
     totalEmissiveRadiance+=startLevel*(ink*vec3(3.45,.182,.095)+pwm*vec3(.068,.005,.003));`);
  }
 };
}
// A narrow inside-facing panel shares the OEM paint batch. Use rest
// coordinates after subdivision so a hinged door retains the same stitching.
export function doorInsert(mesh:T.Mesh){
 const m=mesh.material as T.MeshPhysicalMaterial;
 const old=m.onBeforeCompile.bind(m),key=m.customProgramCacheKey();
 mesh.geometry.setAttribute('insertRest',mesh.geometry.getAttribute('position').clone());
 m.customProgramCacheKey=()=>key+'-insert';
 m.onBeforeCompile=(s,r)=>{
  old(s,r);s.uniforms.trimAtlas={value:pores};
  s.vertexShader='attribute vec3 insertRest; varying vec3 innerTrim;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n innerTrim=insertRest;');
  s.fragmentShader='uniform sampler2D trimAtlas; varying vec3 innerTrim;\n'+s.fragmentShader
   .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
     float insetMask=(1.-smoothstep(.755,.79,abs(innerTrim.x)))*smoothstep(.5,.565,innerTrim.y)*(1.-smoothstep(.768,.805,innerTrim.y))*(1.-smoothstep(.44,.54,abs(innerTrim.z)));
     vec2 skinUV=innerTrim.zy+abs(innerTrim.x)*vec2(.71,.37);
     vec3 nappaPore=texture2D(trimAtlas,skinUV*2.46).rgb-.5;
     float skinDetail=1.-smoothstep(.0009,.003,length(fwidth(skinUV)));
     float piping=abs(innerTrim.y-(.698+.036*innerTrim.z-.14*innerTrim.z*innerTrim.z));
     float groove=1.-smoothstep(.0004,.002,piping);
     float yarn=(1.-smoothstep(.0002,.00123,abs(piping-.0025)))*smoothstep(-.28,.12,cos(innerTrim.z*1320.));
     vec3 hide=diffuseColor.rgb*vec3(.62,.41,.41)*(.9+.225*nappaPore.r*skinDetail-.55*groove);
     hide=mix(hide,vec3(.38,.114,.074),.53*yarn*skinDetail);
     diffuseColor.rgb=mix(diffuseColor.rgb,hide,insetMask);
     roughnessFactor=mix(roughnessFactor,.61+.22*nappaPore.g*skinDetail,insetMask);`)
   .replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
     metalnessFactor*=1.-.96*insetMask;`)
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
     normal=normalize(normal+insetMask*skinDetail*.14*(nappaPore-normal*dot(normal,nappaPore)));`)
   .replace('#include <lights_physical_fragment>',`#include <lights_physical_fragment>
     material.clearcoat*=1.-.966*insetMask;`);
 };
}
