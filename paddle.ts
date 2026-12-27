import * as T from 'three';

// Machined inner return on the two column-mounted paddles. Dimensions in
// millimetres, relative to the measured steering axis. This return lies on
// the driver's side of the original blade. Its pad-facing surface is unaltered.
export function paddleReturns(rig:T.Group){
 const edge=new T.Shape();
 edge.moveTo(91,79);
 edge.bezierCurveTo(105,78,123,73,145,60);
 edge.lineTo(156,65);edge.lineTo(146,85);
 edge.bezierCurveTo(135,100,117,106,100,107);
 edge.bezierCurveTo(95,107,90,96,89,86);
 edge.quadraticCurveTo(88,81,91,79);
 const piece=new T.ExtrudeGeometry(edge,{depth:3.35,bevelSegments:3,bevelSize:1.1,bevelThickness:1.1,curveSegments:13});
 const p=piece.attributes.position;
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i);
  p.setZ(i,p.getZ(i)+44+.004*(x-105)**2+.07*(y-87));
 }
 piece.scale(.001,.001,.001);piece.computeVertexNormals();
 const edges=[1,-1].map(side=>{
  const trim=new T.MeshStandardMaterial({color:0x595b60,metalness:.67,roughness:.31});
  trim.customProgramCacheKey=()=>side>0?'bladeL':'bladeR';
  trim.onBeforeCompile=s=>{
   s.vertexShader='varying vec3 fin;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfin=position*1000.;');
   s.fragmentShader='varying vec3 fin;\n'+s.fragmentShader.replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    vec2 v=abs(fin.xy-vec2(107.,91.));
    float width=clamp(.6*fwidth(v.y),.15,1.5);
    float dist=max(v.x-6.,v.y-1.);
    ${side<0?'dist=min(dist,max(v.y-6.,v.x-1.));':''}
    float mark=1.-smoothstep(-width,width,dist);
    float stripe=1.-smoothstep(.6,1.55,abs(fin.y-103.5+.115*(fin.x-101.)));
    stripe*=1.-smoothstep(113.,128.,fin.x);
    float milling=sin(8.8*fin.y+fin.x*.55)/(1.+15.*fwidth(fin.y));
    roughnessFactor+=.07*milling;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.63,.027,.014),stripe);
    totalEmissiveRadiance+=vec3(.69,.72,.77)*mark+vec3(.27,.012,.006)*stripe;
   `);
  };
  const hinge=new T.Group();hinge.position.set(side*.068,0,.107);
  const blade=new T.Mesh(piece,trim);blade.scale.x=side;
  blade.name=side===1?'Minus':'Plus';blade.position.copy(hinge.position).multiplyScalar(-1);
  hinge.add(blade);rig.add(hinge);
  return {side,hinge};
 });
 return (side:number,amount:number)=>{
  for(const part of edges)part.hinge.rotation.y=part.side===side?part.side*amount*.117:0;
 };
}
