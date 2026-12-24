import {action as a,type Action} from './vehicle';
import {marks} from './ride';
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
 design:['PERSONALIZATION','个性化','完整整车','恢复赛车红'],
 interaction:['INTERACTION','车身交互','静止，完整整车','所有门盖、车窗及灯光关闭'],
 assembly:['ENGINEERING','机械美学','熄火，部件已闭合','拆至 100% 再复原'],
 enter:['ENTER','进入驾驶舱','静止，完整整车','进入主驾并关门'],
 ignition:['IGNITION','启动','主驾视角，门盖闭合','引擎完成启动与升转'],
 drive:['THE DRIVE','出发','怠速，车门闭合','湖畔驾驶'],
 performance:['PERFORMANCE','动力体验','两侧车窗已开启','车窗关闭，运动模式与手动升挡'],
 night:['NIGHTFALL','暮色降临','运动模式，朝向大桥','夜间灯光，手动四挡'],
 rain:['RAIN','雨夜降临','夜晚，干燥路面','增加降雨，自动雨刮已启动'],
 tunnel:['RAINY NIGHT','雨夜隧道','入口前，湿路，运动四挡','完成降挡与两次升挡，进入停车带'],
 intelligence:['INTELLIGENCE','智能交互','稳定行驶','双侧车窗开度相同'],
 turn:['YOUR TURN','交给你了','道路试驾','停稳并归还控制权']
};
const chapter=(id:string,start:number,end:number,shots:Track[],events:Event[]):Chapter=>{
 const [title,cn,needs,goal]=keys[id];return {id,cn,title,start,end,shots,events,needs,goal,limit:end-start+6};
};
// Absolute positions in seconds. The dispatch gates follow recorded speech,
// not a guess at the time needed by the actuator. Each event ID resolves
// only upon completion. Further actions must name their dependencies.
function tunnelShifts(origin:number){
 return [
  part(marks.down-origin,'downshift',a('shift_gear',{direction:'down'})),
  part(marks.exitUp-origin,'acceleration',a('shift_gear',{direction:'up'}),'downshift'),
  part(marks.summit-origin,'summit',a('shift_gear',{direction:'up'}),'acceleration')
 ];
}
export const experience:Chapter[]=[
 chapter('wake',0,7,[[0,'DRL','CAM_01',2.2],[2.2,'CAM_01','CAM_02',4.2]],[
  fx(.12,'chime'),part(1.43,'drl',drl(true)),speak(3.96,'welcome')
 ]),
 chapter('design',7,17,[[7,'CAM_02','SIDE'],[10.8,'SIDE','CAM_03'],[13.38,'CAM_04','FORGED'],[15.26,'SPOILER','CAM_05']],[
  speak(7.24,'black',[8.62]),speak(9.08,'painted',[],'black'),
  part(11.15,'white',paint('white'),'black'),part(11.88,'blue',paint('blue'),'white'),
  part(12.61,'yellow',paint('yellow'),'blue'),part(13.35,'rosso',paint('red'),'yellow'),
  part(13.85,'rim1',config('wheelDesign',1)),
  part(14.56,'rim2',[config('wheelDesign',2),config('brakes',0)],'rim1'),
  part(15.97,'rim3',[config('wheelDesign',3),config('brakes',1)],'rim2'),part(15.55,'rear',tail(true))
 ]),
 chapter('interaction',17,33,[[17,'CAM_06','BUTTERFLY',3.73],[20.91,'CAM_07','PANE'],[25.15,'NOSE','NOSE'],[27.28,'CAM_10','CAM_10'],[29.18,'SERVICE','SERVICE'],[31.19,'CAM_05','REAR']],[
  speak(17.16,'doors',[18.76]),
  part(20.49,'seats',[config('seatDesign',2),config('seat',1)],'doors'),
  speak(20.96,'panes',[22.52],'doors'),part(23.94,'fullyOpen',pane(1),'panes'),
  part(25.27,'front',cover('front',true),'fullyOpen'),part(27.39,'engine',cover('engine',true)),
  part(28.81,'lit',[lamps(true),indicator(true)],'engine'),
  part(29.62,'seal',pane(0),'fullyOpen'),part(29.94,'covers',[cover('front',false),cover('engine',false)],'front','engine'),
  part(30.48,'close',openDoor(false),'doors'),part(31.73,'factorySeat',[config('seatDesign',0),config('seat',0)],'close'),
  part(32.17,'dark',partsOff,'lit')
 ]),
 chapter('assembly',33,46,[[33,'CAM_08','CAM_08',1.95],[34.95,'CAM_08','CAM_09',3.65],[38.73,'POWERTRAIN','MOTOR',2.19],[40.92,'STRUCTURE','ASSEMBLED',3.94]],[
  speak(33.11,'engineering',[35.01]),speak(35.57,'look'),
  part(41.12,'restore',restore,'engineering')
 ]),
 chapter('enter',46,57,[[46,'ENTRY','CAM_11',3.66],[49.66,'CAM_11','INGRESS',2.2],[51.86,'LATCH','LATCH',1.34],[53.2,'LATCH','HANDS',2.63],[55.83,'HANDS','CAM_13']],[
  speak(46.17,'enter',[47.57,51.83]),part(52.52,'latch',openDoor(false,'driver'),'enter'),
  fx(54.25,'belt'),fx(55.09,'instrument'),part(54.38,'cockpitDRL',drl(true),'latch')
 ]),
 chapter('ignition',57,65,[[57,'CAM_13','IGNI',2.18],[59.18,'IGNI','HANDS',4.29],[63.47,'HANDS','CAM_12']],[
  speak(57.04,'start',[58.36]),speak(60.52,'rev',[62.1],'start')
 ]),
 chapter('drive',65,82,[[65,'CAM_12','CAM_12',2.26]],[
  speak(65.05,'drive',[67.21]),speak(67.99,'depart',[],'drive'),
  part(68.15,'daylight',tail(true),'drive'),
  speak(71.16,'half',[73.48],'drive'),speak(75.61,'more',[76.77],'half'),
  speak(78.65,'match',[79.88],'more')
 ]),
 chapter('performance',82,95,[],[
  speak(82.05,'sport',[83.24,84.61]),speak(85.21,'sportMode',[],'sport'),
  part(85.61,'manual',a('set_transmission',{mode:'manual'}),'sport'),
  part(marks.up,'mountainShift',a('shift_gear',{direction:'up'}),'manual')
 ]),
 chapter('night',95,107,[],[speak(95.81,'night',[97.17])]),
 chapter('rain',107,117,[],[
  speak(107.14,'rain',[108.02]),speak(108.61,'ok',[],'rain'),
  speak(112.72,'heavier',[113.69],'rain')
 ]),
 chapter('tunnel',117,144,[],tunnelShifts(0)),
 chapter('turn',144,150,[],[part(144.01,'brake',stop),speak(145.04,'handover',[],'brake')])
];
export const cuts150=[[13.38,.16],[15.26,.15],[17,.19],[20.91,.21],[25.15,.17],[27.28,.17],[29.18,.14],[31.19,.14],[33,.25],[38.73,.166],[40.92,.177],[46,.22],[51.86,.37],[67.21,.37],[85.94,.115],[87.26,.108]];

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
 chapter('drive',34,41,[[34,'CAM_12','CAM_12',.23]],[
  part(34.21,'drive',a('start_test_drive')),part(34.46,'tail',tail(true),'drive'),
  part(37.25,'eyes',shot('inside'),'drive'),
  speak(37.3,'quick',[39.07],'eyes'),speak(39.99,'opened',[],'quick')
 ]),
 chapter('turn',41,45,[],[part(41,'brake',stop),speak(42.58,'stop',[],'brake')])
];
export const cuts45=[[6.05,.12],[7.58,.12],[9,.13],[10.81,.12],[12.5,.12],[14.04,.12],[16,.16],[23,.15],[25.79,.29],[29,.19],[34.21,.31]];
