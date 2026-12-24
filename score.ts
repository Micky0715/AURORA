import {action as a,type Action} from './vehicle';
import type {Shot} from './cinema';

export type Event={at:number,id:string,after?:string[],acts?:Action[],voice?:string,dispatch?:number[],fx?:string};
type Track=[number,Shot,Shot,number?]; // in point, camera, end camera, duration
export type Chapter={id:string,cn:string,title:string,start:number,end:number,needs:string,goal:string,shots:Track[],events:Event[],limit:number};
const part=(at:number,id:string,acts:Action|Action[],...after:string[]):Event=>({at,id,acts:Array.isArray(acts)?acts:[acts],after});
const speak=(at:number,voice:string,dispatch:number[]=[],...after:string[]):Event=>({at,id:voice,voice,dispatch,after});
const fx=(at:number,id:string):Event=>({at,id,fx:id});
const drl=(enabled:boolean)=>a('set_drl',{enabled});
const lamps=(enabled:boolean)=>a('set_headlights',{enabled});
const tail=(enabled:boolean)=>a('set_tail',{enabled});
const indicator=(enabled:boolean)=>a('set_indicator',{side:'both',enabled});
const cover=(cover:string,open:boolean)=>a('set_cover',{cover,open});
const openDoor=(open:boolean,side='both')=>a('set_door',{side,open});
const pane=(openRatio:number,side='both')=>a('set_window',{side,openRatio});
const config=(key:string,index:number)=>a('configure',{key,index});
const paint=(color:string)=>a('set_car_color',{color});
const shot=(view:string)=>a('set_camera',{view});
const restore=a('restore_vehicle');
const stop=a('stop_vehicle');
const partsOff=[lamps(false),drl(false),indicator(false)];
const keys:Record<string,[string,string,string,string]>={
 wake:['AWAKENING','唤醒','展厅，静止整车','日行灯开启'],
 design:['DESIGN','个性化','完整整车','恢复赛车红'],
 interaction:['INTERACTION','车身交互','静止，完整整车','所有门盖、车窗及灯光关闭'],
 assembly:['ENGINEERING','机械美学','熄火，部件已闭合','拆至 100% 再复原'],
 enter:['ENTER','进入驾驶舱','静止，完整整车','进入主驾并关门'],
 ignition:['IGNITION','启动','主驾视角，门盖闭合','引擎完成启动与升转'],
 drive:['THE DRIVE','出发','怠速，车门闭合','湖畔驾驶'],
 intelligence:['INTELLIGENCE','智能交互','稳定行驶','双侧车窗开度相同'],
 turn:['YOUR TURN','交给你了','道路试驾','停稳并归还控制权']
};
const chapter=(id:string,start:number,end:number,shots:Track[],events:Event[]):Chapter=>{
 const [title,cn,needs,goal]=keys[id];return {id,cn,title,start,end,shots,events,needs,goal,limit:end-start+6};
};
// Absolute positions in seconds. The dispatch gates follow recorded speech,
// not a guess at the time needed by the actuator. Each event ID resolves
// only upon completion. Further actions must name their dependencies.
export const experience:Chapter[]=[
 chapter('wake',0,7,[[0,'DRL','CAM_01',2.2],[2.2,'CAM_01','CAM_02',3.9]],[
  fx(.12,'chime'),part(1.43,'drl',drl(true)),speak(4.02,'welcome')
 ]),
 chapter('design',7,17,[[7,'CAM_02','SIDE'],[10.8,'SIDE','CAM_03'],[13.38,'CAM_04','FORGED'],[15.26,'SPOILER','CAM_05']],[
  speak(7.25,'black',[8.97]),speak(9.34,'painted',[],'black'),
  part(11.45,'white',paint('white'),'black'),part(12.14,'blue',paint('blue'),'white'),part(12.79,'yellow',paint('yellow'),'blue'),
  part(13.34,'rosso',paint('red'),'yellow'),part(13.98,'rim1',config('wheelDesign',1)),
  part(14.64,'rim2',[config('wheelDesign',2),config('brakes',0)],'rim1'),
  part(15.97,'rim3',[config('wheelDesign',3),config('brakes',1)],'rim2'),part(15.53,'rear',tail(true))
 ]),
 chapter('interaction',17,32,[[17,'CAM_06','BUTTERFLY',3.84],[21,'CAM_07','PANE'],[25.13,'NOSE','NOSE'],[27.13,'CAM_10','CAM_10'],[28.98,'SERVICE','SERVICE'],[30.47,'CAM_05','REAR']],[
  speak(17.18,'doors',[18.88]),speak(21.02,'panes',[22.79],'doors'),
  part(25.18,'front',cover('front',true),'panes'),part(27.16,'engine',cover('engine',true)),
  part(28.9,'lit',[lamps(true),indicator(true)],'engine'),
  part(29.02,'covers',[cover('front',false),cover('engine',false)],'front','engine'),
  part(29.19,'seal',pane(0),'panes'),part(29.49,'close',openDoor(false),'doors'),
  part(31.14,'dark',partsOff,'lit')
 ]),
 chapter('assembly',32,44,[[32,'CAM_08','CAM_08',1.32],[33.32,'CAM_08','CAM_09',2.23],[35.55,'CAM_09','STRUCTURE',5.5],[41.05,'STRUCTURE','ASSEMBLED',2.95]],[
  speak(32.13,'engineering',[33.86]),speak(35.89,'ok',[],'engineering'),
  part(40.84,'restore',restore,'engineering')
 ]),
 chapter('enter',44,55,[[44,'ENTRY','CAM_11',3.66],[47.66,'CAM_11','INGRESS',2.2],[49.86,'LATCH','LATCH',1.34],[51.2,'LATCH','HANDS',2.63],[53.83,'HANDS','CAM_13']],[
  speak(44.13,'enter',[46.32,49.82]),part(50.64,'latch',openDoor(false,'driver'),'enter'),fx(52.33,'belt'),fx(53.22,'instrument'),part(52.5,'cockpitDRL',drl(true),'latch')
 ]),
 chapter('ignition',55,63,[[55,'CAM_13','IGNI',2.2],[57.2,'IGNI','HANDS',4.1],[61.3,'HANDS','CAM_12']],[
  speak(55.07,'start',[56.37]),speak(58.32,'rev',[60.19],'start')
 ]),
 chapter('drive',63,75,[[63,'CAM_12','CAM_12',2.5],[69.12,'TRACK','CAM_14'],[71.45,'CAM_14','FOLLOW',2.14]],[
  speak(63.06,'drive',[65.53]),speak(65.78,'depart',[],'drive'),
  part(67.25,'daylight',tail(true),'drive'),part(69.12,'chase',shot('chase'),'drive'),
  part(73.59,'eyes',shot('inside'),'chase')
 ]),
 chapter('intelligence',75,85,[],[
  speak(75.02,'half',[77.66]),speak(78.64,'opened',[],'half'),
  speak(80.14,'more',[81.38],'half','opened'),speak(82.04,'match',[83.24],'more')
 ]),
 chapter('turn',85,90,[],[part(85.01,'brake',stop),speak(86.75,'stop',[],'brake')])
];

export const sprint:Chapter[]=[
 chapter('wake',0,4,[[0,'DRL','CAM_01',1.22],[1.22,'CAM_01','CAM_02',2.52]],[
  fx(.04,'chime'),part(.84,'drl',drl(true)),speak(1.53,'welcome')
 ]),
 chapter('design',4,9,[[4,'CAM_02','SIDE',2.05],[6.05,'CAM_04','FORGED',1.53],[7.58,'CAM_05','CAM_05']],[
  part(4.19,'black',paint('black')),part(4.89,'blue',paint('blue')),part(5.48,'yellow',paint('yellow')),
  part(6.02,'rosso',paint('red')),part(6.54,'rim1',config('wheelDesign',1)),part(7.17,'rim3',config('wheelDesign',3)),
  part(7.68,'rear',[tail(true),indicator(true)])
 ]),
 chapter('interaction',9,16,[[9,'BUTTERFLY','CAM_06',1.81],[10.81,'PANE','CAM_07',1.69],[12.5,'HINGE','CAM_08',1.54],[14.04,'SERVICE','SERVICE']],[
  part(9.02,'doors',[openDoor(true),lamps(true)]),part(10.85,'panes',pane(1),'doors'),
  part(12.6,'covers',[cover('front',true),cover('engine',true)]),
  part(14.2,'seal',pane(0),'panes'),part(14.71,'close',[cover('front',false),cover('engine',false),openDoor(false)],'covers'),
  part(15.49,'dark',partsOff)
 ]),
 chapter('assembly',16,23,[[16,'ASSEMBLED','SECTION',2.28],[18.28,'SECTION','CAM_09',2.42],[20.7,'CAM_09','ASSEMBLED',2.3]],[
  part(16.27,'engineering',a('set_exploded_view',{amount:1})),part(20.81,'restore',restore,'engineering')
 ]),
 chapter('enter',23,29,[[23,'ENTRY','INGRESS',2.79],[25.79,'LATCH','LATCH',.92],[26.71,'LATCH','HANDS',2.29]],[
  part(23.39,'door',openDoor(true,'driver')),part(25.77,'enter',a('enter_cockpit'),'door'),
  part(26.12,'latch',openDoor(false,'driver'),'enter'),fx(27.67,'belt'),fx(27.69,'instrument'),part(28.38,'cockpitDRL',drl(true),'latch')
 ]),
 chapter('ignition',29,34,[[29,'CAM_13','CAM_13',1.7],[30.7,'CAM_13','CAM_12']],[
  part(29.1,'start',a('start_engine')),part(31.09,'rev',a('rev_engine'),'start')
 ]),
 chapter('drive',34,41,[[34,'CAM_12','CAM_12',.23],[35.68,'TRACK','CAM_14',1.57]],[
  part(34.21,'drive',a('start_test_drive')),part(34.46,'tail',tail(true),'drive'),
  part(35.68,'chase',shot('chase'),'drive'),part(37.25,'eyes',shot('inside'),'chase'),
  speak(37.3,'quick',[39.07],'eyes'),speak(39.99,'opened',[],'quick')
 ]),
 chapter('turn',41,45,[],[part(41,'brake',stop),speak(42.58,'stop',[],'brake')])
];
export const cuts90=[[13.38,.16],[15.26,.15],[17,.19],[21,.21],[25.13,.17],[27.13,.17],[28.98,.14],[30.47,.14],[32,.25],[44,.22],[49.86,.37],[65.53,.4],[69.12,.19],[73.59,.21]];
export const cuts45=[[6.05,.12],[7.58,.12],[9,.13],[10.81,.12],[12.5,.12],[14.04,.12],[16,.16],[23,.15],[25.79,.29],[29,.19],[34.21,.31],[35.68,.16],[37.25,.17]];
