import * as T from 'three';
import {quality} from './quality';
import {tunnel} from './road-layout';
import type {Conditions} from './conditions';
import {ease} from './powertrain';

// All weather particles occupy 3-D space in the local road frame. The footprint
// rejection happens before the streak is extruded. Keep the far rain at the
// portals so the open world remains visible from under cover and in mirrors.
export function precipitation(parent:T.Group){
 const plane=new T.PlaneGeometry(2,2);
 let seed=62891;
 const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 function particles(n:number){
  const g=new T.InstancedBufferGeometry();
  g.setAttribute('position',plane.attributes.position);g.setIndex(plane.index);
  const a=new Float32Array(n*4);
  for(let j=0;j<a.length;j++)a[j]=random();
  g.setAttribute('start',new T.InstancedBufferAttribute(a,4));g.instanceCount=n;
  return g;
 }
 const weather={value:new T.Vector4()},motion={value:new T.Vector4()},beam={value:new T.Vector4()};
 const count=30800;
 const streaks=new T.Mesh(particles(count),new T.ShaderMaterial({
  uniforms:{weather,motion,beam},depthWrite:false,transparent:true,blending:T.NormalBlending,
  vertexShader:`attribute vec4 start;
   uniform vec4 weather,motion,beam;
   varying vec2 radial;varying vec4 scattering;
   void main(){
    float nearSet=1.-step(.44,start.w);
    vec3 box=mix(vec3(29.,9.,67.),vec3(11.7,5.4,19.6),nearSet);
    float variation=fract(12.12*start.w);
    float speed=7.5+2.97*variation;
    vec3 path=vec3(motion.z,-weather.x*speed,.33*weather.x-motion.x);
    vec3 p=mod(start.xyz*box+path,box)-vec3(.5*box.x,.05,.362*box.z);
    float station=motion.y+p.z;
    float cavity=min(station-${tunnel.start}.,${tunnel.end}.-station);
    float roof=(1.-smoothstep(-1.43,.0,cavity));
    float cabin=max(abs(p.x)/1.16,abs(p.z-.025)/2.73);
    if(roof<.001||cabin<1.&&p.y<1.72){
     gl_Position=vec4(-4.,-4.,0.,1.);return;
    }
    vec4 base=modelViewMatrix*vec4(p,1.);
    float d=length(base.xyz);
    float fade=(1.-smoothstep(.275,.49,abs(p.x)/box.x))*(1.-smoothstep(.22,.477,abs(p.z/box.z-.136)));
    fade*=smoothstep(.054,.77,p.y)*(1.-smoothstep(.7,1.,p.y/box.y))*roof;
    vec3 vel=mat3(modelViewMatrix)*vec3(weather.z,-speed,.33-motion.w);
    vec2 tangent=normalize(vel.xy*max(.1,-base.z)+vel.z*base.xy+vec2(.0001));
    vec2 wide=vec2(tangent.y,-tangent.x);
    float width=max(.00103,.00078*d)*(.72+.574*variation);
    vec3 stretch=vel*(.0026+.00186*variation);
    // Short shutter trails. Oncoming rain mostly moves radially from
    // the vanishing point instead of sliding vertically across the image.
    base.xyz+=position.y*stretch;
    base.xy+=wide*position.x*width;
    gl_Position=projectionMatrix*base;
    radial=position.xy;
    float cone=beam.x*smoothstep(1.876,4.,p.z)*(1.-smoothstep(13.+beam.y*8.,30.+beam.y*21.,p.z));
    cone*=1.-smoothstep(.12,.45,length((p.xy-vec2(0.,.5))*vec2(1.,1.74))/max(2.1,p.z));
    float pole=abs(mod(station-507.+13.5,27.)-13.5);
    float bright=exp(-.043*pole*pole)*step(498.,station)*(1.-step(1703.,station));
    vec3 lit=mix(vec3(.86,.914,1.),vec3(.155,.24,.386)+vec3(.91,.726,.47)*bright,weather.w);
    lit+=vec3(.855,.916,1.)*cone*(.4+weather.w*.7);
    scattering=vec4(lit,fade*(.046+.129*variation)*mix(.428,1.,nearSet)*(.5+.55*weather.y)*(1.+.23*weather.w));
   }`,
  fragmentShader:`varying vec2 radial;varying vec4 scattering;
   void main(){
    float a=(1.-smoothstep(.069,1.,abs(radial.x)))*(1.-smoothstep(.055,1.,abs(radial.y)));
    gl_FragColor=vec4(scattering.rgb,scattering.a*a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 }));
 const spray=new T.Mesh(particles(528),new T.ShaderMaterial({
  uniforms:{weather,motion,beam},transparent:true,depthWrite:false,
  vertexShader:`attribute vec4 start;uniform vec4 weather,motion,beam;
   varying vec2 offset;varying vec4 particle;
   void main(){
    float age=fract(start.x+weather.x*(1.89+.673*start.z));
    float side=sign(start.w-.5);
    float x=side*(.892+.128*start.z+age*(.38+start.y*1.04));
    float y=.038+.4*age*(1.-age)*(.19+start.y*1.34)*beam.z;
    float z=-1.462-age*(.68+motion.w*.331);
    vec4 p=modelViewMatrix*vec4(x,y,z,1.);
    p.xy+=position.xy*(.018+age*.48)*(.74+start.z);
    offset=position.xy;
    gl_Position=projectionMatrix*p;
    vec3 colour=mix(vec3(.625,.662,.713),vec3(.054,.059,.066),weather.w);
    colour+=vec3(.056,.021,.012)*weather.w*exp(-age*9.);
    particle=vec4(colour,beam.z*(.043+.118*start.z)*(1.-age));
   }`,
  fragmentShader:`varying vec2 offset;varying vec4 particle;
   void main(){
    float r=dot(offset,offset);if(r>1.)discard;
    gl_FragColor=vec4(particle.rgb,particle.a*(1.-r)*(1.-r));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 }));
 streaks.name='Outside rain';spray.name='Water displaced by rear tyres';
 for(const m of [streaks,spray]){
  m.frustumCulled=false;m.renderOrder=3;m.layers.enable(7);parent.add(m);
 }
 let drift=0;
 function update(dt:number,c:Conditions,s:number,distance:number,speed:number,lamps:number,high:boolean){
  const scale=quality.msaa===4?1:quality.msaa?.69:.395;
  drift+=dt*c.windStrength*2.03;
  weather.value.set(c.elapsed,c.rainIntensity,c.windStrength*2.03,c.night);
  motion.value.set(distance,s,drift,speed);
  beam.value.set(lamps,+high,ease(2,22,speed)*c.wet,0);
  streaks.geometry.instanceCount=Math.round(count*scale*c.rainIntensity**1.24);
  streaks.visible=streaks.geometry.instanceCount>2&&(s<tunnel.start+26||s>tunnel.end-46);
  spray.geometry.instanceCount=Math.ceil(528*scale);
  spray.visible=beam.value.z>.066;
 }
 return {update,stats:()=>({drops:streaks.visible?streaks.geometry.instanceCount:0,spray:spray.visible?spray.geometry.instanceCount:0})};
}
