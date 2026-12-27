import type {Soundstage} from './sound';
import {ease} from './cinema';

const $=(id:string)=>document.getElementById(id)!;
const ramp=(t:number,a:number,b:number)=>ease((t-a)/(b-a));
const pulse=(t:number,a:number,b:number,c:number,d:number)=>ramp(t,a,b)*(1-ramp(t,c,d));
const cards:[number,number,string,string][]=[
 [.16,2.79,'你敢信，这是一个','网页？'],
 [2.91,4.96,'打开浏览器，','就能玩。'],
 [14.13,16.43,'甚至还能','拆解车身。'],
 [18.68,20.37,'当然','能。'],
 [26.38,28.84,'一句话，切换','雨夜。']
];

export function screenText(audio:Soundstage){
 const cc=$('caption'),label=$('labelMode'),line=$('castLine'),speaker=$('castName');
 const wave=$('filmWave'),bars=Array.from(wave.children) as HTMLElement[];
 const end=$('filmEnd'),brand=$('filmBrand'),card=$('filmHeadline'),part=$('filmParts');
 let start=-1,until=-1,finish=-1,lastCard='',isSocial=false;
 let samples=new Float32Array(0);
 function clear(){
   cc.hidden=label.hidden=part.hidden=card.hidden=true;
   $('plateGuide').hidden=true;
   $('shutterFlash').style.opacity=brand.style.opacity=end.style.opacity='0';
   start=until=finish=-1;samples=new Float32Array(0);
 }
 function speech(id:string,role:string,words:string,from:number,to:number,missing:boolean){
   start=from;finish=to;until=Math.max(to+.163,from+1.02);
   speaker.textContent=role==='driver'?'驾驶者':'AURORA';
   line.textContent=words;
   cc.dataset.speaker=role;
   $('demoType').textContent=missing?'语音演示 · 仅字幕':'语音演示';
   const decoded=audio.buffers.get('speech/'+id);
   label.dataset.speaker=role;
   wave.hidden=!decoded||missing;
   if(!decoded||missing)return;
   // Display the pre-recorded waveform, not a live or synthetic mic trace.
   const pcm=decoded.getChannelData(0),n=Math.round(decoded.sampleRate/72);
   samples=new Float32Array(Math.ceil(pcm.length/n));
   for(let i=0;i<samples.length;i++){
    let sum=0;
    for(let j=i*n;j<Math.min(pcm.length,(i+1)*n);j+=3)sum+=pcm[j]*pcm[j];
    samples[i]=Math.min(1,Math.pow(sum*3/n,.33)*3.52);
   }
 }
 function frame(t:number,id:string,spread:number,social:boolean,ccOn:boolean,clean:boolean){
   if(clean)return;
   if(social!==isSocial||!$('endText').textContent){
    isSocial=social;
    $('endText').textContent=social?'一个可以直接驾驶的 3D 汽车网页':'Interactive Automotive Experience';
    $('endQuestion').textContent=social?'下一辆，你想开什么车？':'';
   }
   const intro=social?0:pulse(t,2.68,3.25,4.56,5.13);
   brand.style.opacity=String(intro);
   const opacity=social?pulse(t,35.08,35.42,37.21,37.5):ramp(t,110.09,110.99);
   if(social)$('tour').style.setProperty('--outro',String(opacity));
   end.style.opacity=String(opacity);
   end.style.transform='translateY('+(8*(1-opacity))+'px)';
   if(social)$('endQuestion').style.opacity=String(ramp(t,35.52,35.89));
   $('plateGuide').hidden=social||t<40.74||t>41.635;
   $('shutterFlash').style.opacity=String(social?0:pulse(t,41.63,41.685,41.686,41.879)*.53);
   const show=until>t&&start>=0;
   cc.hidden=!show||!ccOn;label.hidden=!show;
   if(show){
    cc.style.opacity=label.style.opacity=String(pulse(t,start,start+.092,until-.123,until));
    if(!wave.hidden){
     const from=Math.round((t-start)*72)-5;
     for(let i=0;i<bars.length;i++){
      const amp=t>finish?0:samples[from+i]??0;
      bars[i].style.transform='scaleY('+(.168+.832*amp)+')';
     }
    }
   }
   const slogan=social&&ccOn?cards.find(([a,b])=>t>=a&&t<b):undefined;
   card.hidden=!slogan;
   if(slogan){
    const [a,b,copy,strong]=slogan;
    if(copy!==lastCard){lastCard=copy;card.children[0].textContent=copy;card.children[1].textContent=strong;}
    const f=ramp(t,a,a+.16);
    card.style.opacity=String((1-ramp(t,b-.12,b))*f);
    card.style.transform='translateY('+(1-f)*.29+'em)';
   }
   part.hidden=id!=='assembly'||spread<=0||!ccOn;
   if(!part.hidden){
    const percent=Math.round(spread*100)+'%';
    if($('partPercent').textContent!==percent)$('partPercent').textContent=percent;
    $('partBand').style.transform='scaleX('+spread+')';
   }
 }
 return {clear,speech,frame};
}
