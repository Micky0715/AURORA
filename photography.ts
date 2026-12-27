import {sillGLSL,paneTravel} from './glass';
import * as T from 'three';

// Centre, full dimensions, radiance, temperature tint and aim height in metres.
// Thin strip lights shape the coat. EXR probes provide the rest of the room.
const strips=[
 [ 3.1,4.14, .2,7.6,.302,45,0xfff9f5,.63],
 [-4.2,3.58, 0.,6.6,.188,39,0xfffcf6,.72],
 [-3.8,5.03, .0,7.4,.447,49,0xf4f7ff,.66],
 [ .0,4.64,-3.5,6.5,.26,37,0xffffff,.76],
 [-2.4,1.67,-4.5,5.8,.181,53,0xfff8f2,.73],
 [ 3.3,2.92,-2.7,6.6,.32,41,0xfffbf4,.48],
 [ 2.9,-.08,-1.7,5.8,.51,4.20,0xffe8e2,.4],
 [-3.85,1.68, .85,6.4,.16,56,0xfff5ed,.64]
];
// Normal-only overlay. Retain float attributes for CPU-side assembly transforms.
export async function fairPanels(){
 const response=await fetch('./assets/fair.bin');
 if(!response.ok)throw Error('missing panel normals');
 const bytes=await response.arrayBuffer();
 const size=new DataView(bytes).getUint32(0,true);
 const index=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,4,size)));
 return (obj:T.Mesh)=>{
  const entry=index[obj.name],normal=obj.geometry.getAttribute('normal');
  if(!entry||normal.count!==entry[1])return false;
  const values=new Int16Array(bytes,4+size+entry[0],normal.count*3);
  obj.geometry.setAttribute('normal',new T.BufferAttribute(Float32Array.from(values,x=>x/32767),3));
  return true;
 };
}

export function photography(maps:T.Texture[]|null,paneUniforms:Record<string,T.IUniform>){
 let dynamic:Record<string,T.IUniform>={};
 function link(uniforms:Record<string,T.IUniform>){dynamic=uniforms;}
 const origins:T.Vector3[]=[],axes:T.Matrix3[]=[],sizes:T.Vector2[]=[],powers:T.Vector3[]=[];
 const visibility={value:1},sweep={value:0};
 for(const [x,y,z,w,h,energy,color,target] of strips){
  const pos=new T.Vector3(x,y,z);
  const basis=new T.Matrix4().lookAt(pos,new T.Vector3(0,target,0),new T.Vector3(0,1,0));
  origins.push(pos);axes.push(new T.Matrix3().setFromMatrix4(basis).transpose());
  sizes.push(new T.Vector2(w/2,h/2));powers.push(new T.Vector3().fromArray(new T.Color(color).toArray()).multiplyScalar(energy));
 }
 function coat(mat:T.MeshPhysicalMaterial,glass=false,part=''){
   const self=['doorL','doorR','front','engine'].indexOf(part.replace('window','door'));
   const previous=mat.onBeforeCompile.bind(mat),key=mat.customProgramCacheKey();
   mat.customProgramCacheKey=()=>key+'-studio-'+glass+part.startsWith('window');
   mat.onBeforeCompile=(shader,renderer)=>{
    previous(shader,renderer);
    shader.uniforms.panelSelf={value:self};
    Object.assign(shader.uniforms,dynamic,{roadCapture:paneUniforms.roadCapture,roadGloss:paneUniforms.roadGloss},glass?paneUniforms:{});
    if(maps)Object.assign(shader.uniforms,{noseProbe:{value:maps[0]},tailProbe:{value:maps[1]}});
    Object.assign(shader.uniforms,{panelOrigin:{value:origins},panelAxes:{value:axes},panelSize:{value:sizes},panelPower:{value:powers},panelStrength:visibility,studioSweep:sweep});
    shader.vertexShader='varying vec3 studioPos;\n'+shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nstudioPos=(modelMatrix*vec4(transformed,1.)).xyz;');
    shader.fragmentShader=`
      varying vec3 studioPos;
      uniform vec3 panelOrigin[8], panelPower[8];
      uniform vec2 panelSize[8];
      uniform mat3 panelAxes[8];
      uniform float panelStrength,roadGloss,studioSweep;
      uniform samplerCube roadCapture;
      uniform int panelSelf;
      uniform sampler2D panelAtlas;
      uniform mat4 panelFrame[4];
      uniform vec4 openness;
      uniform sampler2D paneSource;
      uniform float paneEnabled;
      uniform vec2 paneSize;
      uniform mat4 projectionMatrix;
      uniform sampler2D noseProbe,tailProbe;
      // Project onto the studio volume before sampling each displaced capture.
      vec2 probeUV(vec3 d){
        d=normalize(d);
        return vec2(atan(d.z,d.x)*.159154943+.5,asin(clamp(d.y,-1.,1.))*.318309886+.5);
      }
    `+shader.fragmentShader.replace('#include <opaque_fragment>',`
      if(roadGloss>0.001){
        vec3 Rd=inverseTransformDirection(reflect(-geometryViewDir,geometryClearcoatNormal),viewMatrix);
        vec3 Ncoat=inverseTransformDirection(geometryClearcoatNormal,viewMatrix);
        vec3 traffic=textureLod(roadCapture,Rd,1.2+material.clearcoatRoughness*4.).rgb;
        float edge=1.-clamp(dot(geometryViewDir,geometryClearcoatNormal),.0,1.);
        float facet=.042+.56*pow(edge,4.6);
        vec3 spec=traffic/(1.+traffic*.21);
        float skyCover=smoothstep(.16,.85,Rd.y);
        outgoingLight+=roadGloss*(spec*facet*(1.44-.45*skyCover)+.083*diffuseColor.rgb*(1.+Ncoat.y));
      }
      if(panelStrength>0.001){
        vec3 ray=inverseTransformDirection(reflect(-geometryViewDir,geometryClearcoatNormal),viewMatrix);
        vec3 highlight=vec3(0.);
        ${maps?`
        vec3 bounds=mix(vec3(-3.6,-.12,-5.),vec3(3.6,4.6,5.),step(vec3(0.),ray));
        vec3 dist=(bounds-studioPos)/(mix(vec3(-1.),vec3(1.),step(vec3(0.),ray))*max(abs(ray),vec3(.0001)));
        vec3 hitPoint=studioPos+ray*max(0.,min(dist.x,min(dist.y,dist.z)));
        vec3 delta=hitPoint-vec3(0.,.78,0.);
        float flank=smoothstep(.55,.95,abs(ray.x));
        float lod=clamp(2.25+10.*material.clearcoatRoughness+1.25*flank,1.6,5.);
        vec3 nearLight=textureLod(noseProbe,probeUV(delta-vec3(0.,0.,1.52)),lod).rgb;
        vec3 farLight=textureLod(tailProbe,probeUV(delta+vec3(0.,0.,1.52)),lod).rgb;
        vec3 localLight=mix(farLight,nearLight,smoothstep(-1.35,1.35,studioPos.z));
        // The local and analytic lights represent the same studio. Use the
        // local captures for broad gradients and keep one sharp strip family.
        localLight=localLight/(1.+.16*localLight);
        outgoingLight+=panelStrength*Fcc*localLight*${glass?'0.065':'0.13*material.clearcoat'};
        `:''}
        for(int i=0;i<8;i++){
          vec3 localRay=panelAxes[i]*ray;
          if(localRay.z<.03)continue;
          vec3 start=panelAxes[i]*(studioPos-panelOrigin[i]);
          float distanceToLamp=-start.z/localRay.z;
          if(distanceToLamp<0.)continue;
          vec2 hit=start.xy+localRay.xy*distanceToLamp;
          vec2 size=panelSize[i];
          // Filter the reflected rectangle by the angular width of the coat lobe.
          float radius=(i==6?.81:.028)+distanceToLamp*max(.006,2.15*clearcoatRoughness*clearcoatRoughness);
          float edgeWidth=clamp(.43*length(fwidth(hit)),0.,.085);
          radius+=edgeWidth;
          vec2 coverage=1.-smoothstep(size-radius,size+radius,abs(hit));
          vec2 penumbra=1.-smoothstep(size*.49,size+max(4.*radius,.27),abs(hit));
          // Diffusion fabric spills softly beyond the tube. The outer card
          // stays broad at shallow angles. No white rectangle at grazing.
          float spill=exp(-abs(hit.y)*2.9)*smoothstep(0.,.82,1.-min(1.,abs(hit.x)/(size.x*1.54)));
          // A feathered strip with a brighter core and soft longitudinal falloff.
          vec2 uvCard=hit/size;
          coverage*=1.-vec2(.965,.56)*smoothstep(vec2(.38,.31),vec2(1.01,1.07),abs(uvCard));
          // Barn doors on the two tall boxes keep the windscreen strokes
          // from continuing as broad bands down the centre of the bonnet.
          float flag=1.;
          // On the scoops, slit-like reflections of the long boxes would
          // read as white outlines. A broad flag fades them before the fold
          // while retaining the unbroken highlight on the outside of the arch.
          if(i==0||i==2){
            float bow=smoothstep(.88,1.54,studioPos.z)*(1.-smoothstep(.48,.764,abs(studioPos.x)));
            flag-=.966*bow;
          }
          if(i==7)flag*=1.-.72*(1.-smoothstep(.11,.55,studioPos.y));
          if(i==1||i==2){
            float hoodFlag=smoothstep(.61,1.5,studioPos.z)*(1.-smoothstep(.27,.68,abs(studioPos.x)));
            flag*=1.-.992*hoodFlag;
          }
          if(i==5)flag*=${part.startsWith('window')?'.001':'1.-.988*smoothstep(.78,.881,studioPos.y)'};
          float lobe=coverage.x*coverage.y+.101*penumbra.x*penumbra.y+.046*spill;
          highlight+=flag*panelPower[i]*lobe*min(1.,size.y/radius);
        }
        // Broad roll-off below the shoulder, from the low studio wall
        // and polished deck. Keep tinted pigment and clear-coat glare separate.
        float lift=exp(-pow(abs(ray.y+.214)*6.1,2.));
        float sweep=exp(-pow(abs(abs(ray.x)-.74)*6.2,2.));
        float flankFacing=abs(inverseTransformDirection(normal,viewMatrix).x);
        float softReturn=(.27+.73*sweep)*lift*flankFacing;
        vec3 Nw=inverseTransformDirection(normal,viewMatrix);
        float hood=smoothstep(.59,.98,Nw.y)*smoothstep(.37,1.7,studioPos.z);
        outgoingLight*=1.-.19*hood*panelStrength;
        outgoingLight+=panelStrength*softReturn*(vec3(.051,.049,.053)+diffuseColor.rgb*.124);
        float kick=pow(1.-abs(dot(geometryViewDir,geometryClearcoatNormal)),2.);
        float side=flankFacing*(.34+.66*smoothstep(-.2,.36,Nw.y));
        float fade=smoothstep(.18,.81,studioPos.y);
        vec3 lowBox=vec3(1.,.969,.987)*(.042+.055*kick)*side*fade;
        outgoingLight=outgoingLight*(1.-.113*(1.-fade)*flankFacing*panelStrength)
          +panelStrength*(lowBox+diffuseColor.rgb*kick*.042);
        // A tall, feathered side card gently rolls over the arch. The eye
        // sees it through the specular layer only. Keep roof and undertray
        // returns separate from the warmer pigment layer.
        float longSide=exp(-pow(abs(ray.y-.154)*4.52,2.))*smoothstep(.28,.96,abs(ray.x));
        float arch=smoothstep(.18,.58,studioPos.y)*(1.-smoothstep(.86,1.24,studioPos.y));
        float roof=exp(-pow(abs(ray.y-.54)*4.8,2.))*smoothstep(.77,1.2,studioPos.y);
        float kicker=smoothstep(.35,.89,abs(ray.z))*exp(-pow(abs(ray.y-.16)*6.1,2.));
        highlight+=vec3(.86,.927,1.)*(1.6*longSide*arch+1.22*roof+.79*kicker);
        highlight/=1.+.0157*highlight;
        float closest=3.;
        vec4 bounce=vec4(0.);
        for(int k=0;k<4;k++){
          if(k==panelSelf||openness[k]<.001)continue;
          vec3 p=(panelFrame[k]*vec4(studioPos,1.)).xyz;
          vec3 d=mat3(panelFrame[k])*ray;
          if(abs(d.z)<.025)continue;
          float t=-p.z/d.z;
          if(t<.035||t>=closest)continue;
          vec2 uv=(p.xy+t*d.xy)/1.68+.5;
          if(any(greaterThan(abs(uv-.5),vec2(.49))))continue;
          vec4 samplePart=textureLod(panelAtlas,(uv+vec2(k%2,k/2))*.5,1.35+1.6*t);
          if(samplePart.a<.08)continue;
          closest=t;
          bounce=samplePart*openness[k]*(1.-smoothstep(1.25,2.95,t));
        }
        highlight=mix(highlight,vec3(0.),bounce.a);
        outgoingLight+=bounce.rgb*Fcc*.86;
        // The wing mirror shields a small area of the closed door. Keep the
        // soft falloff close to the stem and let it disappear as the door opens.
        float shield=1.-.93*(1.-max(openness.x,openness.y))*(1.-smoothstep(.03,.26,length((vec2(studioPos.y,studioPos.z)-vec2(.74,.44))*vec2(2.6,1.))))*
          smoothstep(.68,.86,abs(studioPos.x))*(1.-smoothstep(.91,1.07,abs(studioPos.x)));
        if(abs(studioSweep)>.0){
          float gainSweep=studioSweep<0.?.18:1.;
          float lineDist=(studioPos.z-(3.7-7.4*abs(studioSweep)))*(1.+.22*abs(studioPos.x));
          float band=exp(-lineDist*lineDist*2.);
          float incidence=.38+max(.0,Nw.y);
          outgoingLight+=gainSweep*band*incidence*(.14*diffuseColor.rgb+.16*Fcc+.075*highlight);
          outgoingLight*=1.-.2*max(sign(studioSweep),0.)*(1.-smoothstep(-2.,.3,lineDist));
        }
        outgoingLight+=shield*highlight*Fcc*panelStrength*${glass?'0.85':'0.84*material.clearcoat'};
      }
      #include <opaque_fragment>
    `);
    if(glass){
     shader.uniforms.dropY=paneTravel[part]??{value:0};
     shader.vertexShader='attribute vec3 lensRest; varying vec3 lensP;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlensP=lensRest;');
     shader.fragmentShader=`varying vec3 lensP;
       uniform float dropY,lampLevel,tailLevel,dayLevel,lampBrake,drivingGlass,welcome;
       uniform vec2 signals;uniform vec3 beam;uniform sampler2D dashScreen;
       ${sillGLSL}
      `+shader.fragmentShader
      .replace('vec3 highlight=vec3(0.);','outgoingLight*=.056; vec3 highlight=vec3(0.);')
      .replace('#include <colorspace_fragment>',`
      #include <colorspace_fragment>
      ${part.startsWith('window')?'if(lensP.y+dropY<belt(lensP.z))discard;':''}
      if(paneEnabled>.5){
       // Parallel glass slab. At exit the ray is parallel to the incident ray.
       vec3 I=-geometryViewDir;
       vec3 N=faceforward(normal,I,normal);
       float cosI=clamp(-dot(I,N),.04,1.);
       vec3 through=refract(I,N,1./1.51);
       float thickness=${part.startsWith('window')?'0.004':'0.0054'};
       vec3 travel=through*thickness/max(.1,-dot(through,N));
       vec3 shifted=-vViewPosition+travel;
       vec2 pixel=gl_FragCoord.xy/paneSize;
       vec2 offset=.5*vec2(projectionMatrix[0][0],projectionMatrix[1][1])*
          (shifted.xy/max(.01,-shifted.z)+vViewPosition.xy/max(.01,vViewPosition.z));
       vec3 backdrop=texture2D(paneSource,clamp(pixel+offset,vec2(.001),vec2(.999))).rgb;
       float fres=.041+.959*pow(1.-cosI,5.);
       vec3 tint=exp(-vec3(1.07,.94,.96)*length(travel)*${part.startsWith('window')?'71.':'58.'});
       float lamp=smoothstep(.52,.94,max(gl_FragColor.r,max(gl_FragColor.g,gl_FragColor.b)));
       float coating=clamp(.097+.59*fres+.42*lamp,.0,.82);
       vec3 neutralGlass=mix(vec3(.049,.076,.098),vec3(.19,.254,.288),smoothstep(.78,1.12,lensP.y));
       float cabinCover=step(abs(lensP.z),1.17)*step(.72,lensP.y);
       gl_FragColor.rgb=mix(gl_FragColor.rgb,min(gl_FragColor.rgb*.75+neutralGlass*.33,vec3(.91)),cabinCover);
       coating*=1.-.29*cabinCover;
       ${part.startsWith('window')?'backdrop=backdrop*vec3(.75,.846,.868)+neutralGlass*.357;':''}
       gl_FragColor=vec4(sqrt(mix(backdrop*backdrop*tint,gl_FragColor.rgb*gl_FragColor.rgb,coating)),1.);
      }
      // Trace the reflected line of sight onto the actual dashboard.
      if(drivingGlass>.5 && lensP.z<1.28 && lensP.z>-.68 && lensP.y>.74){
        vec3 I=normalize(studioPos-cameraPosition);
        vec3 N=normalize(inverseTransformDirection(normal,viewMatrix));
        vec3 rr=reflect(I,N);
        float fresnel=.041+.959*pow(1.-saturate(abs(dot(I,N))),4.8);
        vec3 flare=vec3(1.,.78,.46)*pow(saturate(dot(rr,beam)),240.)*.57;
        if(${part.startsWith('window')?'true':'false'}){
          gl_FragColor.a=clamp(.211+.55*fresnel,.2,.43);
          gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.089,.159,.165),.46)+flare;
        }else if(lensP.z>.12&&lensP.z<1.061){
          float hit=(.763-studioPos.y)/min(-.04,rr.y);
          vec3 fascia=studioPos+rr*hit;
          float dash=(1.-smoothstep(.02,.15,abs(fascia.z-.633)))*step(rr.y,-.12);
          vec2 uv=vec2(.5-(fascia.x-.343)*3.44,.5+(fascia.z-.465)*7.1);
          float screen=step(0.,uv.x)*step(uv.x,1.)*step(0.,uv.y)*step(uv.y,1.);
          vec3 instruments=texture2D(dashScreen,clamp(uv,.01,.99)).rgb*screen;
          gl_FragColor.rgb=.55*gl_FragColor.rgb+flare+vec3(.041,.068,.082)+.096*dash+instruments*.56;
          gl_FragColor.a=clamp(.036+fresnel*.18,.04,.114);
        }
      }
      // Daytime running light guides follow the original lens, including during disassembly.
      if(lensP.z< -2.01 && lensP.y>.715 && lensP.y<.819){
       // Narrow red light guide inside the wraparound rear cover.
       float x=abs(lensP.x);
       float y=.783-.025*smoothstep(.45,.91,x);
       float bar=exp(-abs(lensP.y-y)*123.);
       vec3 emitter=vec3(1.,.021,.009);
       float brake=max(lampBrake,tailLevel*.71);
       float wink=(lensP.x>0.?signals.x:signals.y)*smoothstep(.528,.7,x);
       gl_FragColor.rgb*=mix(vec3(1.),vec3(1.,.14,.11),brake);
       gl_FragColor.rgb+=mix(emitter*(.19+2.48*brake),vec3(1.72,.64,.018),wink)*bar;
       gl_FragColor.a=max(gl_FragColor.a,bar*(.54+.4*max(wink,brake)));
      }
      if(lensP.z>1.56){
       float x=abs(lensP.x);
       float y=lensP.y-.545-.15*(x-.6);
       float d=abs(abs(y)-.0087);
       float width=smoothstep(.55,.61,x)*(1.-smoothstep(.826,.88,x));
       float mask=width*(1.-smoothstep(.0027,.0065,d));
       float stageDay=welcome>.001?smoothstep(.0,.28,welcome-(lensP.x<0.?.27:.0)-.1*width):1.;
       float running=max(dayLevel*stageDay,.72*lampLevel);
       float wink=(lensP.x>0.?signals.x:signals.y)*smoothstep(.64,.736,x);
       vec3 lamp=mix(vec3(.895,.946,1.),vec3(1.33,.477,.015),wink);
       float lit=max(wink,running);
       // Reflector fluting and a split light guide are evaluated on the
       // lens at rest, so the housing retains depth as the car is exploded.
       float flute=cos(445.*x+21.*y);
       float fresnelRib=(1.-smoothstep(.004,.022,d))*width*(.5+.5*flute);
       float stepLine=1.-.38*exp(-650.*abs(x-.747));
       mask*=stepLine;
       gl_FragColor.rgb+=vec3(.047,.061,.079)*fresnelRib*(1.-.84*lit);
       gl_FragColor.rgb+=lamp*width*exp(-d*63.)*(.138+.55*lit);
       gl_FragColor.rgb=mix(gl_FragColor.rgb,lamp*(.57+.85*lit),mask);
       gl_FragColor.a=max(gl_FragColor.a,mask*(.41+.56*lit));
      }`);
    }
    if(!glass)shader.fragmentShader=shader.fragmentShader.replace('#include <aomap_fragment>',`
      // Flag the lower side panels, retaining the independent glossy coat.
      float skirt=1.-smoothstep(.16,.79,studioPos.y);
      float sideFacing=abs(inverseTransformDirection(normal,viewMatrix).x);
      float flag=skirt*sideFacing;
      reflectedLight.indirectDiffuse*=1.-panelStrength*.74*flag;
      reflectedLight.directDiffuse*=1.-panelStrength*.365*flag;
      reflectedLight.directSpecular*=1.-panelStrength*.57;
      clearcoatSpecularDirect*=1.-.81*panelStrength;
      #include <aomap_fragment>`);
    if(maps)shader.fragmentShader=shader.fragmentShader.replace('#include <aomap_fragment>',
      '#include <aomap_fragment>\nclearcoatSpecularIndirect*=1.-1.03*min(.89,panelStrength);');
   };
 }
 // Separate soft grazing cards for rubber, machined spokes and clear resin.
 function fill(mat:T.MeshStandardMaterial,kind:'tire'|'alloy'|'carbon'){
  const previous=mat.onBeforeCompile.bind(mat),key=mat.customProgramCacheKey();
  mat.customProgramCacheKey=()=>key+'-card-'+kind;
  const response={
   tire:'vec3(.082,.081,.086)*(.235+edge*.91+band*.78)',
   alloy:'material.specularColor*vec3(.975,.98,1.)*(.158+band*1.61+.32*edge+.39*stripe)',
   carbon:'vec3(.078,.08,.085)*(.246+band+.63*edge)+vec3(.49)*stripe*edge'
  }[kind];
  mat.onBeforeCompile=(shader,renderer)=>{
   previous(shader,renderer);
   shader.uniforms.cardGain=visibility;
   shader.uniforms.roadLacquer=paneUniforms.roadCapture;
   shader.uniforms.roadFill=paneUniforms.roadGloss;
   shader.fragmentShader='uniform float cardGain,roadFill;uniform samplerCube roadLacquer;\n'+shader.fragmentShader.replace('#include <aomap_fragment>',`
    vec3 cardRay=inverseTransformDirection(reflect(-geometryViewDir,normal),viewMatrix);
    float band=1.-smoothstep(.015,.29,abs(cardRay.y-.23));
    float stripe=1.-smoothstep(.005,.029,abs(cardRay.y-.49));
    float edge=pow(1.-saturate(abs(dot(normal,geometryViewDir))),2.);
    reflectedLight.indirectSpecular*=1.-${kind==='carbon'?'.99':'.37'}*cardGain;
    reflectedLight.directSpecular*=1.-.75*cardGain;
    #ifdef USE_CLEARCOAT
     clearcoatSpecularDirect*=1.-.94*cardGain;
     clearcoatSpecularIndirect*=1.-.99*cardGain;
    #endif
    // Secondary reflections on resin and machined edges use the same
    // rolling cubemap as the coat. A high mip keeps the rough substrate
    // soft, without lifting tire rubber or the whole road.
    if(roadFill>.001){
     vec3 forest=textureLod(roadLacquer,cardRay,3.12).rgb;
     vec3 soft=forest/(1.+forest*.45);
     vec3 nSky=inverseTransformDirection(normal,viewMatrix);
     float faceUp=clamp(.58+.42*nSky.y,0.,1.);
     reflectedLight.indirectSpecular+=roadFill*(soft*(.046+.145*edge)+
      (.014+.017*faceUp)*vec3(.91,.964,1.)*(.44+edge+faceUp))*${kind==='tire'?'.45':kind==='carbon'?'1.0':'1.22'};
    }
    reflectedLight.indirectSpecular+=cardGain*(${response});
    #include <aomap_fragment>`);
  };
 }
 // The mesh in the intake is black at showroom exposure. Give the
 // expanded metal a directional, anti-aliased lip on each aperture.
 function grille(obj:T.Mesh,m:T.MeshStandardMaterial){
  obj.geometry.setAttribute('grilleRest',obj.geometry.getAttribute('position').clone());
  m.customProgramCacheKey=()=>'intake';
  m.onBeforeCompile=s=>{
   s.uniforms.gain=visibility;s.uniforms.meshFill=paneUniforms.roadGloss;
   s.vertexShader='attribute vec3 grilleRest;varying vec3 port;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nport=grilleRest;');
   s.fragmentShader='varying vec3 port; uniform float gain,meshFill;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
     vec2 xy=vec2(port.x,port.y+.38*port.z)*62.;
     vec2 cell=vec2(1.,1.73205);
     vec2 a=mod(xy,cell)-cell*.5;
     vec2 b=mod(xy+cell*.5,cell)-cell*.5;
     vec2 r=dot(a,a)<dot(b,b)?a:b;
     float h=max(abs(r.x),dot(abs(r),vec2(.5,.866025)));
     float aa=clamp(fwidth(h),.022,.19);
     float lip=smoothstep(.386-aa,.44+aa,h);
     float rearNet=smoothstep(1.12,1.86,-port.z);
     outgoingLight+=(gain*(1.+.39*rearNet)+meshFill*1.34)*vec3(.068,.07,.074)*lip*(.68+.85*r.y);
     #include <opaque_fragment>`);
  };
 }
 // Model the broad windscreen as a diffuse source for the leather and tiny
 // switches in the driver's shadow. Use the actual wheel normals as it turns.
 function cockpit(mat:T.MeshStandardMaterial){
  const previous=mat.onBeforeCompile.bind(mat),cacheKey=mat.customProgramCacheKey();
  mat.customProgramCacheKey=()=>cacheKey+'-cockpit';
  mat.onBeforeCompile=(s,r)=>{
   previous(s,r);
   s.uniforms.boxStrength=visibility;
   s.vertexShader='varying vec3 cockpitPos;\n'+s.vertexShader.replace('#include <project_vertex>',
    '#include <project_vertex>\ncockpitPos=(modelMatrix*vec4(transformed,1.)).xyz;');
   s.fragmentShader='varying vec3 cockpitPos;uniform float boxStrength;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 hubDelta=(cockpitPos-vec3(.343,.723,.354))/vec3(.204,.183,.135);
    float wheel=(1.-smoothstep(.98,1.19,length(hubDelta)))*(1.-smoothstep(.0,.64,boxStrength));
    vec3 nWorld=inverseTransformDirection(normal,viewMatrix);
    float bounce=max(0.,dot(nWorld,normalize(vec3(.28,.7,-.55))));
    float rim=pow(1.-saturate(abs(dot(normal,geometryViewDir))),3.);
    outgoingLight+=wheel*((.16+.84*bounce)*(.027+diffuseColor.rgb*.38)+.041*rim)*vec3(.9,.948,1.);
    #include <opaque_fragment>`);
  };
 }
 // Aperture-limited sky bounce. Only stationary inner panels receive it.
 // Keep the coat, badges and surrounding stage on their own studio rig.
 const lids={value:new T.Vector3()};
 function service(mat:T.MeshStandardMaterial){
  const previous=mat.onBeforeCompile.bind(mat),cache=mat.customProgramCacheKey();
  mat.customProgramCacheKey=()=>cache+'-lid-bounce';
  mat.onBeforeCompile=(s,r)=>{
   previous(s,r);s.uniforms.lidAperture=lids;
   s.vertexShader='varying vec3 bayPoint;\n'+s.vertexShader.replace('#include <project_vertex>',
    '#include <project_vertex>\nbayPoint=(modelMatrix*vec4(transformed,1.)).xyz;');
   s.fragmentShader='varying vec3 bayPoint;uniform vec3 lidAperture;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
    if(lidAperture.x+lidAperture.y+lidAperture.z>.001){
      bool trunk=bayPoint.z>0.;
      vec3 local=(bayPoint-vec3(.0,.529,trunk?1.51:-1.31))/(trunk?vec3(.66,.498,.575):vec3(.835,.66,.89));
      float footprint=1.-smoothstep(.59,1.28,length(local));
      float area=footprint*(trunk?lidAperture.x:lidAperture.y)+lidAperture.z*.32;
      vec3 nLid=inverseTransformDirection(normal,viewMatrix);
      vec3 axisLid=normalize(vec3(.56-local.x*.51,.98,(trunk?.53:-.59)-local.z*.46));
      float ndl=max(0.,dot(nLid,axisLid));
      float edgeLid=pow(1.-saturate(abs(dot(normal,geometryViewDir))),3.);
      vec3 specDir=normalize(axisLid+normalize(cameraPosition-bayPoint));
      float catchLid=pow(max(0.,dot(nLid,specDir)),mix(35.,7.,roughnessFactor));
      outgoingLight+=area*(.19+.81*ndl)*vec3(.91,.953,1.)*
        (.032+diffuseColor.rgb*.41+.079*edgeLid+(.034+.176*metalnessFactor)*catchLid);
    }
    #include <opaque_fragment>`);
  };
 }
 return {coat,visibility,sweep,fill,link,grille,cockpit,service,lids};
}

// The bake stores only local visibility, never camera-dependent lighting or paint.
export async function loadCavity(){
 const response=await fetch('./assets/cavity.bin');
 if(!response.ok)throw Error('Missing cavity data');
 const bytes=await response.arrayBuffer();
 const size=new DataView(bytes).getUint32(0,true);
 const {index}=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,4,size)));
 const weight={value:1};
 function apply(mesh:T.Mesh,mat:T.MeshStandardMaterial){
   const entry=index[mesh.name];
   if(!entry||entry[1]!==mesh.geometry.attributes.position.count)return;
   const data=new Uint8Array(bytes,4+size+entry[0],entry[1]);
   mesh.geometry.setAttribute('cavity',new T.BufferAttribute(data,1,true));
   const previous=mat.onBeforeCompile.bind(mat);
   const key=mat.customProgramCacheKey();
   mat.customProgramCacheKey=()=>key+'-cavity';
   mat.onBeforeCompile=(shader,renderer)=>{
     previous(shader,renderer);
     shader.uniforms.visibilityWeight=weight;
     shader.vertexShader='attribute float cavity; varying float occlusion;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nocclusion=cavity;');
     shader.fragmentShader='uniform float visibilityWeight; varying float occlusion;\n'+shader.fragmentShader.replace('#include <aomap_fragment>',`
       #include <aomap_fragment>
       float visibility=mix(1.,clamp(.17+.83*occlusion,0.,1.),visibilityWeight);
       reflectedLight.directDiffuse*=visibility;
       reflectedLight.indirectDiffuse*=visibility*visibility;
       reflectedLight.indirectSpecular*=visibility;
       reflectedLight.directSpecular*=visibility;
       #ifdef USE_CLEARCOAT
         clearcoatSpecularDirect*=visibility;
         clearcoatSpecularIndirect*=visibility;
       #endif
     `);
   };
 }
 return {apply,weight};
}

export function glazing(side:boolean){
 const mat=new T.MeshPhysicalMaterial({
   color:side?0x171a1c:0x16191b,metalness:.04,roughness:.067,
   transparent:true,opacity:side?.43:.29,depthWrite:false,side:T.DoubleSide,
   clearcoat:.26,clearcoatRoughness:.042,ior:1.49
 });
 mat.forceSinglePass=true;
 mat.onBeforeCompile=shader=>{
   shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
     float grazing=pow(1.-saturate(abs(dot(normal,geometryViewDir))),4.);
     diffuseColor.a=mix(diffuseColor.a,.84,grazing)*smoothstep(.0,.22,diffuseColor.a);
     outgoingLight*=1.+grazing*.36;
     #include <opaque_fragment>
   `);
 };
 return mat;
}

