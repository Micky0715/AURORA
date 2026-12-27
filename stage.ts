import * as T from 'three';
import {Reflector} from 'three/addons/objects/Reflector.js';

// Brushed, sealed concrete. Keep the roughness and capillary pattern stationary in
// floor space; use mip filtering so the distant grain does not shimmer in motion.
function microSurface(){
 const pixels=new Uint8Array(512*512*4);
 let state=119;
 for(let i=0;i<pixels.length;i++){
  state=(Math.imul(state,1664525)+1013904223)>>>0;
  pixels[i]=state>>>24;
 }
 const texture=new T.DataTexture(pixels,512,512);
 texture.wrapS=texture.wrapT=T.RepeatWrapping;
 texture.generateMipmaps=true;
 texture.magFilter=T.LinearFilter;
 texture.minFilter=T.LinearMipmapLinearFilter;
 texture.anisotropy=4;
 texture.needsUpdate=true;
 return texture;
}

export function installStage(scene:T.Scene,flat:(name:string)=>T.BufferGeometry,wallShape:T.BufferGeometry){
 const floor=new T.Mesh(flat('Slate'),new T.MeshStandardMaterial({
   color:0x17161a,roughness:.69,metalness:.1,envMapIntensity:.025
 }));
 const noise={value:microSurface()},grounding={value:1};
 const surface=`
   uniform sampler2D aggregate;
   varying vec2 slab;
   vec3 brushed(vec2 p){
     vec2 v=p*mat2(.685,.73,-.73,.685);
     vec3 cloud=texture2D(aggregate,p*.017).rgb;
     vec3 pores=texture2D(aggregate,p*.39).rgb;
     vec3 grain=texture2D(aggregate,v*vec2(.041,.64)).rgb;
     vec3 scuff=texture2D(aggregate,v*vec2(.011,.19)).rgb;
     return (pores*.54+grain*.78+scuff*.49+cloud*.19)-1.;
   }
 `;
 floor.material.onBeforeCompile=s=>{
  s.uniforms.aggregate=noise;s.uniforms.grounding=grounding;
  s.vertexShader='varying vec2 slab;\n'+s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nslab=position.xy;');
  s.fragmentShader='uniform float grounding;\n'+surface+s.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 g=brushed(slab);
    float a=length(slab);
    vec2 left=slab-vec2(-1.9,-2.48),right=slab-vec2(2.,2.64);
    float pools=exp(-.29*dot(left,left))+exp(-.30*dot(right,right));
    float wash=.024+.027*exp(-.08*a*a)+.087*pools;
    float side=abs(dot(slab,vec2(.717,.697)));
    wash+=.019*exp(-pow(abs(side-2.67)*1.9,2.));
    outgoingLight=(.26*outgoingLight+vec3(1.,.955,.973)*wash)
                  *max(.38,1.+.285*g.r+.193*g.b);
    // Additional pressure only in the narrow contact patches. The baked
    // map already carries the broad contribution from the whole chassis.
    vec2 footprint=vec2(abs(slab.x)-.854,min(abs(slab.y+1.17),abs(slab.y-1.478)));
    vec2 shadowPt=footprint/vec2(.188,.197);
    float pressure=exp(-dot(shadowPt,shadowPt));
    outgoingLight*=1.-grounding*.74*pressure;
    outgoingLight=mix(outgoingLight,vec3(.044,.044,.046),smoothstep(5.,11.,a));
    #include <opaque_fragment>`);
 };
 floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);

 // One planar capture. A vertically elongated reflection lobe and local changes
 // in slope break up the reflection as the angle approaches grazing incidence.
 const reflection=new Reflector(flat('Mirror').scale(2.45,2.45,1),
   {textureWidth:896,textureHeight:560,multisample:0,clipBias:.001});
 const rt=reflection.getRenderTarget();
 rt.texture.generateMipmaps=true;rt.texture.minFilter=T.LinearMipmapLinearFilter;
 const m=reflection.material as T.ShaderMaterial;
 m.uniforms.aggregate=noise;
 m.uniforms.fade=grounding;
 m.vertexShader='varying vec2 slab;\n'+m.vertexShader.replace('vUv = textureMatrix','slab=position.xy; vUv = textureMatrix');
 m.fragmentShader=surface+`
   uniform sampler2D tDiffuse;
   uniform float fade;
   varying vec4 vUv;
   void main(){
     vec3 g=brushed(slab);
     vec2 uv=vUv.xy/vUv.w;
     vec3 toEye=cameraPosition-vec3(slab.x,0.,-slab.y);
     float grazing=1.-abs(normalize(toEye).y);
     float scatter=clamp(length(toEye)*.082,.3,1.4);
     uv+=g.xy*vec2(.005,.038)*scatter;
     float lod=clamp(1.92+1.06*scatter+.92*g.z,1.,3.7);
     vec2 span=vec2(0.,.021*(1.+g.y*.43)*scatter);
     vec3 gloss=textureLod(tDiffuse,uv,lod).rgb*.24;
     for(int i=1;i<=4;i++){
       vec2 offset=span*float(i);
       float w=(5.-float(i))*.038;
       gloss+=w*(textureLod(tDiffuse,uv-offset,lod).rgb+textureLod(tDiffuse,uv+offset,lod).rgb);
     }
     float visibility=1.-smoothstep(4.,8.5,length(slab));
     float fresnel=.114+.359*pow(grazing,3.);
     gl_FragColor=vec4(gloss*.94,fade*visibility*fresnel*clamp(.9+g.b*.54,.42,1.38));
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
   }`;
 m.transparent=true;m.depthWrite=false;
 reflection.rotation.x=-Math.PI/2;reflection.position.y=.001;reflection.renderOrder=-2;scene.add(reflection);

 const wall=new T.Mesh(wallShape,new T.ShaderMaterial({
   side:T.BackSide,vertexShader:'varying vec3 pos; void main(){pos=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:`varying vec3 pos;void main(){
    float height=max(0.,pos.y+7.);
    float sides=.5+.5*cos(atan(pos.x,pos.z)*6.+.5);
    float glow=exp(-height*height*.71);
    vec3 c=vec3(.028,.028,.029)+vec3(.016,.016,.017)*glow;
    c+=.004*height*exp(-.92*height)*sides;
    gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`}));
 wall.position.y=7;scene.add(wall);
 return reflection;
}
