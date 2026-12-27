import * as T from 'three';
import {profiles} from './powertrain';
import type {Vehicle} from './vehicle';

// Shared physical screen in the actual cluster and the windscreen reflection.
// Coordinates below use the 512 × 160 instrument UV. Text is in km/h and rpm.
export function cluster(){
 const panel=document.createElement('canvas');
 panel.width=1024;panel.height=320;
 const b=panel.getContext('2d',{alpha:false,willReadFrequently:true})!;
 b.scale(2,2);
 const map=new T.CanvasTexture(panel);
 map.flipY=false;map.colorSpace=T.SRGBColorSpace;map.generateMipmaps=false;map.minFilter=T.LinearFilter;
 const bg=b.createLinearGradient(0,0,0,160);
 bg.addColorStop(0,'#080a0e');bg.addColorStop(.58,'#12161c');bg.addColorStop(1,'#06080c');
 const wash=b.createLinearGradient(0,0,512,0);
 wash.addColorStop(0,'#06090e');wash.addColorStop(.49,'#343335');wash.addColorStop(1,'#06090e');
 const bar=b.createLinearGradient(18,0,490,0);
 bar.addColorStop(0,'#efe9db');bar.addColorStop(.58,'#ffca42');bar.addColorStop(.74,'#ffab37');
 bar.addColorStop(.751,'#fa3233');bar.addColorStop(1,'#ff162d');
 let cache='';
 const text=(s:string,x:number,y:number,size:number,color:string,slant=false)=>{
  b.fillStyle=color;b.font=(slant?'italic ':'')+'700 '+size+'px Arial';b.fillText(s,x,y);
 };
 b.textAlign='center';
 function draw(speed:number,gear:number,rpm:number,lights:number,selfCheck:number,v:Vehicle,road:boolean,dark=0,motor=0,firing=1){
  const direct=v.road.mode==='electric',ev=(direct||v.road.mode==='hybrid'&&firing<.26&&road)&&selfCheck<=0;
  const km=Math.round(speed*3.6),revs=ev?Math.round(100*motor):Math.floor(rpm/50+.5)*50;
  const p=v.positions,check=selfCheck>0,off=v.power==='off'&&!check;
  const id=[km,revs,ev,gear,road,lights>.5,check,v.power,v.signalOn,p.signalL,p.signalR,v.road.mode,v.road.transmission,v.road.wiper,v.road.beam,v.road.rain>0,Math.round(dark*14)].join('/');
  if(cache===id)return false;
  cache=id;
  b.fillStyle=bg;b.fillRect(0,0,512,160);
  if(off){
   b.fillStyle=wash;b.fillRect(22,108,468,1);
   text('SF90',229,93,46,'#d5d6d9',true);text('XX',322,93,46,'#ea242d',true);
  }else{
   const mode=v.road.mode,race=mode==='race'||mode==='qualifying',manual=v.road.transmission==='manual';
   const tint=profiles[mode].tint;
   if(road||check){
    b.fillStyle=tint;b.globalAlpha=.11;
    b.fillRect(0,0,512,25);b.globalAlpha=1;
   }
   const count=Math.min(48,Math.round(48*Math.abs(revs)/(ev?100:8500)));
   b.save();b.transform(1,0,-.23,1,5,0);
   for(let i=0;i<48;i++){
    b.fillStyle=i<count?(ev?(revs<0?'#7dfdb6':tint):i>35||!road||race?bar:tint):i<36||ev?'#3b4046':'#5d282c';
    b.fillRect(19+9.92*i,11,8,i<36?9:11);
   }
   b.restore();
   b.fillStyle='#31353a';b.fillRect(149,56,1,67);b.fillRect(363,56,1,67);
   text(String(km),253,116,race?74:85,'#fdfeff',true);
   text('KM/H',256,144,20,'#a6afb5');
   text(String(revs),81,100,race?50:43,race?tint:'#eeeef1',true);
   if(road){
    text(mode.toUpperCase(),258,43,18,tint,true);
    if(v.road.wiper!=='off'){
     const status={auto:'AUTO',intermittent:'INT',high:'HI',low:'LO'}[v.road.wiper];
     const wet=mode==='wet'||v.road.rain>0;
     b.lineWidth=2;b.strokeStyle=wet?'#86d8ff':'#808991';b.beginPath();
     b.arc(385,52,19,-2.17,-.97);b.lineTo(390,46);b.lineTo(380,46);b.closePath();
     b.moveTo(385,46);b.lineTo(393,34);b.stroke();
     text(status,421,45,13,b.strokeStyle);
    }
   }
   text(ev?(revs<0?'REC %':'PWR %'):'RPM',81,126,19,'#9ea7af');
   text(road?direct?'EV':(manual?'M':'D')+gear:v.power==='starting'||check?'P':'N',427,101,race?65:52,road?tint:'#ffba37',true);
   text(road?direct?'DIRECT':(manual?'MANUAL':'AUTO'):check?'CHECK':v.power==='starting'?'START':'READY',427,126,18,'#a6afb5');
  }
  if(v.signalOn){
   if(p.signalL)text('◀',49,51,29,'#55ff98');
   if(p.signalR)text('▶',465,51,29,'#55ff98');
  }
  if(lights>.5){
   b.strokeStyle=v.road.beam==='high'?'#56aaff':'#65efb6';b.lineWidth=3;b.beginPath();b.arc(104,40,8,-1.57,1.57);
   b.closePath();b.stroke();
   for(const y of [34,40,46]){b.beginPath();b.moveTo(100,y);b.lineTo(88,y+(v.road.beam==='high'?0:3));b.stroke();}
  }
  if(road&&dark>0){
   b.fillStyle='rgba(0,3,10,'+(.186*dark)+')';b.fillRect(0,0,512,160);
  }
  map.needsUpdate=true;
  return true;
 }
 return {draw,map};
}

// The measured lower steering pad is unlit in the supplied texture. Project
// a small backlit legend onto its rest coordinates, avoiding floating planes.
export const startBrightness={value:0};
export function ignitionLegend(){
 const face=document.createElement('canvas');face.width=256;face.height=128;
 const g=face.getContext('2d')!;
 g.textAlign='center';g.fillStyle='white';
 g.font='700 38px Arial';g.fillText('START STOP',128,77);
 const texture=new T.CanvasTexture(face);
 texture.anisotropy=4;
 return texture;
}
