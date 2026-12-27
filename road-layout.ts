// Distances refer to horizontal centreline arc, in metres. Each control has
// a single normalised x/z tangent, shared by deck, verge, ferrules and bore.
import {ease} from './powertrain.ts';
export const bridge={start:513,end:780};
export const deckJoints=[bridge.start,604,691,bridge.end];
export const tunnel={start:1056,end:1511};
export const turnout={start:1518,end:1680};
export function section(s:number){
 return s<162?'秋日湖岸':s<349?'密林弯道':s<bridge.start?'山间坡道':s<bridge.end?'跨湖大桥':
   s<tunnel.start?'环湖公路':s<tunnel.end?'山体隧道':'南岸泊位';
}
export const wrap=(n:number,len:number)=>n-len*Math.floor(n/len);
export function along(s:number,a:number,b:number,fade:number){
 return ease(a-fade,a,s)*(1-ease(b,b+fade,s));
}
export function height(s:number){
 // Never join a sloped span to a level plane at the loop seam.
 return .93*along(s,189,200,77)+8.9*along(s,451,459,163)
   +4.32*along(s,603,750,126)+1.36*along(s,968,1043,138)
   +.76*along(s,1166,1190,109)+2.36*along(s,1381,1418,156)
   +.545*along(s,1552,1581,60);
}
export const grade=(s:number)=>(height(s+.6)-height(s-.6))/1.2;
export const bankAngle=(s:number)=>.007*along(s,66,119,32)-.018*along(s,220,250,51)+.021*along(s,306,346,37)
 +.012*along(s,465,494,64)+.008*along(s,548,1435,112)-.004*along(s,1567,1580,35);
export const bay=(s:number)=>along(s,turnout.start+27,turnout.end-26,25);
export function zone(s:number){
 const depth=Math.min(s-tunnel.start,tunnel.end-s);
 const cover=ease(-5,.7,depth);
 return {depth,cover,shade:ease(-9,7,depth),
   tunnel:.16*ease(-34,-1,depth)+.84*ease(-4,21,depth),
   water:(1-.946*ease(-.2,49,depth)),lamps:along(s,bridge.start-48,turnout.end-16,64)};
}
export function alignment(line:number[]){
 const n=line.length/2,r=new Float64Array(n),x=new Float64Array(n),z=new Float64Array(n);
 for(let i=0;i<n;i++)r[i]=Math.hypot(line[2*i],line[2*i+1]);
 const marks=new Float64Array(n+1),orig=new Float64Array(n+1);
 // Keep the original headlands. Ease the approach and sweep the tunnel into
 // a long, nearly constant radius curve instead of two abrupt reversing bends.
 for(let i=0;i<n;i++){
  const angle=i/n*Math.PI*2;
  const k=along(i/n,.566,.898,.076);
  const radial=r[i]+k*(252.6+2.4*Math.cos(angle*3)-r[i])+19.7*along(i/n,.196,.904,.093);
  x[i]=Math.cos(angle)*radial;z[i]=Math.sin(angle)*radial;
 }
 for(let i=1;i<=n;i++){
  const a=i-1,b=i%n;
  marks[i]=marks[a]+Math.hypot(x[b]-x[a],z[b]-z[a]);
  orig[i]=orig[a]+Math.hypot(line[2*b]-line[2*a],line[2*b+1]-line[2*a+1]);
 }
 const length=marks[n];
 function reference(px:number,pz:number){
  const index=wrap(Math.atan2(pz,px)*n/(Math.PI*2),n);
  const i=Math.min(n-1,Math.floor(index)),j=(i+1)%n,u=index-i;
  const s=marks[i]+u*(marks[i+1]-marks[i]),d=Math.hypot(px,pz)-(r[i]*(1-u)+r[j]*u);
  const weight=1-ease(23,83,Math.abs(d));
  const dx=weight*((x[i]-line[2*i])*(1-u)+(x[j]-line[2*j])*u);
  const dz=weight*((z[i]-line[2*i+1])*(1-u)+(z[j]-line[2*j+1])*u);
  return {s,d,x:px+dx,z:pz+dz,rise:height(s)*weight+bankAngle(s)*Math.min(4.5,Math.max(-4.5,d))*weight};
 }
 return {marks,orig,length,x,z,n,reference};
}
