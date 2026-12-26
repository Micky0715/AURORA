import * as T from 'three';

// Far stands keep the surveyed positions from Bosco. The crown silhouettes and
// baked branch detail come from the three transparent renders in blender/forest.py.
// Compute the horizontal tangent separately for each reflection or main camera.
export function hillsideStands(track:T.Group,seeds:number[],sun:T.Vector3,distantBlend:T.Vector2,loader:T.TextureLoader){
 const wood:T.InstancedMesh[]=[];
 const [crown0,crown1,crown2]=[0,1,2].map(i=>{
  const crown=loader.load('./assets/Forest'+i+'.png');
  crown.colorSpace=T.SRGBColorSpace;
  return {value:crown};
 });
 // The three species share a draw call within each visible terrain sector.
 // A zero-depth card leaves its z scale available to hold a discrete index.
 const cards=new T.ShaderMaterial({
   uniforms:{crown0,crown1,crown2,sun:{value:sun},distantBlend:{value:distantBlend}},
   side:T.DoubleSide,
   vertexShader:`
    varying vec2 tex;
    varying vec3 dye;
    varying float haze,scatter,pattern,kind;
    uniform vec3 sun;
    uniform vec2 distantBlend;
    void main(){
     vec4 base=modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
     vec2 toward=normalize(cameraPosition.xz-base.xz);
     vec3 tangent=vec3(toward.y,0.,-toward.x);
     vec3 sunAxis=mat3(modelMatrix)*sun;
     vec3 delta=base.xyz-cameraPosition;
     vec3 offset=tangent*position.x*instanceMatrix[0].x;
     offset.y=position.y*instanceMatrix[1].y;
     float dist=length(delta);
     // The foreground uses real branching meshes. Ease the low bank
     // cards out of the way before they can meet the camera.
     offset*=smoothstep(distantBlend.x*.77,distantBlend.y,dist);
     vec4 p=base+vec4(offset,0.);
     scatter=pow(max(0.,dot(normalize(delta),sunAxis)),14.);
     haze=min(.85,.055+.61*smoothstep(32.,712.,dist)+.135*exp(-max(p.y,0.)*.045));
     float side=dot(tangent,sunAxis);
     float lit=clamp(.42+side*(uv.x-.5)*.86+uv.y*.48,.25,1.3);
     pattern=fract(sin(dot(instanceMatrix[3].xz,vec2(.237,.103)))*721.57);
     kind=instanceMatrix[2].z-1.;
     tex=vec2(pattern>.5?uv.x:1.-uv.x,uv.y);
     dye=instanceColor*lit;
     gl_Position=projectionMatrix*viewMatrix*p;
    }`,
   fragmentShader:`
    uniform sampler2D crown0,crown1,crown2;
    varying vec2 tex;
    varying vec3 dye;
    varying float haze,scatter,pattern,kind;
    void main(){
     vec2 ux=dFdx(tex),uy=dFdy(tex);
     vec4 sampleTree=kind<.5?textureGrad(crown0,tex,ux,uy):
       kind<1.5?textureGrad(crown1,tex,ux,uy):textureGrad(crown2,tex,ux,uy);
     float spray=sin(tex.x*65.+tex.y*102.+pattern*21.)*sin(tex.y*54.-tex.x*112.);
     if(sampleTree.a<.32+.16*spray)discard;
     float luma=dot(sampleTree.rgb,vec3(.29,.61,.10));
     float shading=(.12+clamp(luma*6.,.0,1.25))*smoothstep(-.2,.73,tex.y);
     vec3 leaf=dye*shading*(.85+.13*spray+.22*pattern);
     leaf*=1.-.42*(1.-smoothstep(.13,.88,tex.y));
     vec3 mist=mix(vec3(.205,.259,.304),vec3(.39,.471,.56),haze);
     vec3 c=mix(leaf,mist,haze)+vec3(.53,.324,.147)*scatter*(.21+haze*.74);
     gl_FragColor=vec4(c,1.);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
    }`
  });
 const groups=new Map<number,number[]>();
 for(let j=0;j<seeds.length;j+=6){
  const [x,y,z,r,angle,t]=seeds.slice(j,j+6);
  if(y<4.2&&j%18!==0)continue;
  const k=Math.floor((Math.atan2(z,x)+Math.PI)*3.6);
  if(!groups.has(k))groups.set(k,[]);
  groups.get(k)!.push(j);
 }
 const plane=new T.PlaneGeometry(1,1).translate(0,.5,0);
 const tint=new T.Color(),mtx=new T.Matrix4();
 for(const ids of groups.values()){
  const trees=new T.InstancedMesh(plane,cards,ids.length);
  for(const [i,j] of ids.entries()){
   const [x,y,z,r,angle,t]=seeds.slice(j,j+6);
   const type=t<.30+.165*Math.sin(x*.069+z*.054)?1:t>.73?2:0;
   const rand=.5+.5*Math.sin(angle*15+x*15+z);
   const width=(type===2?15.5:13.7)*r*(.69+.43*rand);
   const height=(type===1?14.8:14.2)*r*(.62+rand*.58);
   mtx.makeScale(width,height,type+1).setPosition(x,y-1.55*r,z);
   trees.setMatrixAt(i,mtx);
   const patch=.5+.5*Math.sin(x*.12+Math.cos(z*.19)*1.7+.86*rand);
   if(type===1)tint.setHSL(.201+.033*rand,.28,.224+.18*patch,T.SRGBColorSpace);
   else tint.setHSL(.032+.078*patch,.43+.29*rand,.28+.20*rand,T.SRGBColorSpace);
   trees.setColorAt(i,tint);
  }
  trees.computeBoundingSphere();
  trees.boundingSphere!.radius+=10;
  track.add(trees);wood.push(trees);
 }
 return wood;
}
