import {action as a,type Action,type Timing} from './vehicle.ts';
import {marks,socialMarks as fast,stages} from './ride.ts';
import type {Shot} from './cinema';

export type Place=[number,number,number,number?,number?];
type Effect='arrival'|'chime'|'belt'|'instrument'|'camera'|'photo'|'shutter'|'release'|'catch'|'lock'|'gallery'|'bridgeCut'|'restart';
export type Event=Timing&{at:number,id:string,after?:string[],acts?:Action[],voice?:string,dispatch?:number[],fx?:Effect,place?:Place,snap?:boolean};
type Track=[number,Shot,Shot,number?];
export type Chapter={id:string,cn:string,title:string,start:number,end:number,needs:string,goal:string,shots:Track[],events:Event[],limit:number};
const chapter=(id:string,cn:string,title:string,start:number,end:number,needs:string,goal:string,shots:Track[],events:Event[]):Chapter=>
 ({id,cn,title,start,end,needs,goal,shots,events,limit:end-start+3.2});
const part=(at:number,id:string,acts:Action|Action[],...after:string[]):Event=>({at,id,acts:Array.isArray(acts)?acts:[acts],after});
const line=(at:number,voice:string,dispatch:number[]=[],...after:string[]):Event=>({at,id:voice,voice,dispatch,after});
const fx=(at:number,id:Effect,...after:string[]):Event=>({at,id,fx:id,after});
const shift=(at:number,id:string,direction='up')=>part(at,id,a('shift_gear',{direction}));
const drl=(enabled:boolean)=>a('set_drl',{enabled});
const lamps=(enabled:boolean)=>a('set_headlights',{enabled});
const cover=(cover:string,open:boolean)=>a('set_cover',{cover,open});
const door=(open:boolean,side='both')=>a('set_door',{side,open});
const pane=(openRatio:number)=>a('set_window',{side:'both',openRatio});
const paint=(color:string)=>a('set_car_color',{color});
const seat=(at:number)=>({...part(at,'sit',a('enter_cockpit'),'invite'),snap:true});
const panel='关好两侧车门、车窗和舱盖';
const road='主驾座位，手动挡，封闭车门';
export const experience:Chapter[]=[
 chapter('wake','苏醒','AWAKENING',0,5,'静止，日行灯关闭','日行灯、头灯和尾灯点亮',
  [[0,'DRL','CAM_01'],[1.48,'CAM_01','CAM_02']],
  [fx(.08,'chime'),{...part(.48,'dawn',drl(true)),motionScale:2.25},
   {...part(1.15,'beam',lamps(true)),motionScale:2.32}]),
 chapter('design','车身曲线','CONTOURS',5,13,'赛车红，日行灯','回到左前方',
  [[5,'CAM_02','LOW'],[6.85,'CAM_04','FORGED'],[8.18,'SCOOP','INTAKE'],
   [9.51,'SPOILER','TAIL'],[10.96,'CAM_05','DARK'],[12.13,'PORTRAIT','CAM_02']],
  [part(9.82,'dipped',lamps(false))]),
 chapter('interaction','语音控车','CONVERSATION',13,24,panel,panel,
  [[13,'CAM_02','BUTTERFLY',2.93],[16.15,'ENTRY','CAM_11'],[18.37,'PANE','CAM_07'],
   [21.71,'HINGE','CAM_02']],
  [{...line(13.05,'open3',[14.72]),pairDelay:206},line(16.08,'yes',[],'open3'),
   line(17.36,'down3',[18.63],'open3'),part(20.49,'raise',pane(0),'down3'),
   {...part(22.12,'close',door(false),'raise'),pairDelay:122}]),
 chapter('service','独立机构','MECHANISMS',24,34,panel,panel,
  [[24,'CAM_02','HINGE'],[25.72,'NOSE','WELL'],[27.59,'SERVICE','BACKLIT'],
   [29.29,'CAM_10','VALVES'],[32.06,'BACKLIT','CAM_05']],
  [part(24.49,'frunk',cover('front',true)),part(27.45,'hood',cover('engine',true)),
   part(30.88,'stow',cover('front',false)),part(32.21,'seal',cover('engine',false))]),
 chapter('finish','金属车漆','FINISH',34,43,panel,'冷银后恢复红色，退出摄影',
  [[34,'CAM_05','DARK'],[36.07,'DARK','SIDE'],[39.06,'SIDE','CAM_02',1.65],[40.71,'CAM_02','STILL',.83]],
  [line(34.02,'fancy',[36.32]),line(36.65,'try',[],'fancy'),line(39.03,'red3',[40.27],'fancy'),
   fx(40.71,'photo','red3'),fx(41.63,'shutter','photo'),fx(42.94,'release','shutter')]),
 chapter('assembly','机械美学','ENGINEERING',43,55,'整车静止，发动机关闭','完整展开并复原',
  [[43,'STILL','ASSEMBLED'],[44.43,'ASSEMBLED','CAM_09'],[47.81,'CAM_09','STRUCTURE'],
   [50.76,'STRUCTURE','ASSEMBLED',3.35],[54.11,'ASSEMBLED','CAM_02']],
  [{...line(43.08,'split3',[44.48]),assemblyMs:3410},fx(47.83,'catch','split3'),
   {...line(50.01,'join3',[50.76],'split3'),assemblyMs:3280},fx(54.04,'lock','join3')]),
 chapter('enter','进入驾驶舱','DEPARTURE',55,64,'熄火，车门关闭','车门关闭，已点火，进入公路',
  [[55,'CAM_02','ENTRY'],[57.36,'ENTRY','INGRESS'],[58.86,'LATCH','CAM_12'],
   [60.54,'CAM_12','HANDS'],[62.07,'IGNI','CAM_13'],[63.34,'HANDS','CAM_12']],
  [{...line(55.06,'ride3',[62.15,63.83]),place:[stages.long,0,1]},
   part(56.54,'invite',door(true,'driver')),line(57.7,'go',[],'invite'),seat(58.86),
   part(59.09,'latch',door(false,'driver'),'sit'),fx(60.29,'instrument','latch'),fx(60.71,'belt','latch')]),
 chapter('drive','秋日湖畔','LAKESIDE',64,77,road,'两次主动升挡，视线回正',[],
  [shift(marks.first,'launch'),shift(marks.climb,'climb')]),
 chapter('performance','性能模式','PERFORMANCE',77,87,road,'性能模式，桥上主动升降挡',[],
  [line(77.14,'power3',[marks.mode]),line(78.74,'perform',[],'power3'),
   shift(marks.bridgeUp,'bridgeUp'),shift(marks.bridgeDown,'bridgeDown','down'),shift(marks.exitBridge,'offDeck')]),
 chapter('storm','日落与雨','NIGHTFALL',87,96,road,'夜间，自动大灯，雨刷扫动',[],
  [line(87.03,'dark3',[89.1,90.25]),part(92.57,'heavier',a('set_rain',{intensity:.86}),'dark3'),
   shift(marks.approach,'approach')]),
 chapter('tunnel','穿越隧道','AFTER DARK',96,107,'主驾，五挡，雨夜','六挡，驶出隧道，回到雨中',[],
  [shift(marks.down,'blip','down'),shift(marks.up,'run'),shift(marks.summit,'lastUp')]),
 chapter('return','回到展厅','AURORA',107,115,'隧道出口，雨夜','返回静止展车，恢复自由操作',
  [[109.4,'WIDE','PORTRAIT']],
  [fx(109.4,'gallery'),part(109.77,'reveal',[drl(true),lamps(true)],'gallery')])
];

// This edit has its own starts, narration, camera positions, road and gear cues.
// The three travel blocks share the vehicle, no time compression of the sim.
export const sprint:Chapter[]=[
 chapter('hook','隧道序章','IN MOTION',0,2.8,'雨夜，四挡，快速雨刷','穿过入口，升入五挡',[],
  [shift(fast.hook,'hookUp')]),
 chapter('browser','浏览器展厅','IN THE BROWSER',2.8,5,'隧道内','红色车身，停止行驶',
  [[2.8,'PORTRAIT','SIDE',2.19]],
  [fx(2.8,'gallery'),fx(2.85,'arrival','gallery'),part(2.87,'dawn',drl(true),'gallery')]),
 chapter('interaction','语音控车','CONVERSATION',5,9,panel,'两侧门打开，玻璃降下',
  [[5,'CAM_02','BUTTERFLY',1.69],[6.84,'ENTRY','CAM_11'],[8.05,'PANE','CAM_07']],
  [{...line(5.01,'quick3',[6.01]),pairDelay:96,motionScale:.55},line(6.72,'yes',[],'quick3'),
   {...line(7.29,'down3',[8.49],'quick3'),motionScale:.30}]),
 chapter('finish','车漆选配','FINISH',9,12.5,'车门已打开','车门车窗复位，恢复红色',
  [[9,'HINGE','CAM_02',.81],[9.81,'CAM_02','CAM_02']],
  [{...part(9.13,'close',[door(false),pane(0)]),motionScale:.51},line(9.05,'silver3',[10.055]),
   part(10.97,'obsidian',paint('black'),'silver3'),part(11.7,'rosso',paint('red'),'obsidian')]),
 chapter('assembly','机械美学','ENGINEERING',12.5,17.5,'整车静止，发动机关闭','复原至零',
  [[12.5,'CAM_02','ASSEMBLED'],[13.96,'ASSEMBLED','CAM_09'],[15.23,'CAM_09','STRUCTURE'],
   [16.26,'STRUCTURE','ASSEMBLED',1.12]],
  [{...line(12.54,'dis3',[13.98]),assemblyMs:1250},fx(15.23,'catch','dis3'),
   {...part(16.29,'join',a('restore_vehicle'),'dis3'),assemblyMs:1020},fx(17.31,'lock','join')]),
 chapter('enter','进入驾驶舱','DEPARTURE',17.5,21,'熄火，车门关闭','主驾、已点火、进入桥面',
  [[17.5,'ASSEMBLED','ENTRY'],[18.4,'ENTRY','INGRESS'],[19.03,'LATCH','HANDS'],[19.93,'HANDS','CAM_12']],
  [{...line(17.52,'can3',[19.24,20.82]),place:[stages.lake,28,4]},
   {...part(18.31,'invite',door(true,'driver')),motionScale:.37},line(18.78,'board',[],'invite'),
   seat(19.03),{...part(19.09,'latch',door(false,'driver'),'sit'),motionScale:.52},
   fx(19.18,'instrument','sit'),fx(19.78,'belt','latch')]),
 chapter('drive','秋日湖畔','LAKESIDE',21,25,road,'右手升入五挡',[],
  [shift(fast.detail,'right')]),
 chapter('storm','切换雨夜','NIGHTFALL',25,29,road,'自动大灯，自动雨刷，路面湿润',[],
  [line(25.02,'storm3',[26.04])]),
 chapter('tunnel','隧道冲刺','AFTER DARK',29,35,'雨夜，五挡','主驾，驶出隧道',[],
  [line(29.01,'power3',[fast.mode]),shift(fast.down,'blip','down'),
   fx(fast.splice,'bridgeCut','blip'),shift(fast.up,'run')]),
 chapter('loop','回环','AURORA',35,38,'雨夜，出口外','回到入口前的匹配构图',[],
  [fx(37.5,'restart')])
];
export const reels={'cinematic-showcase':experience,'social-showcase':sprint} as const;
// Only a physical occlusion or a change of location deserves a dip to black.
export const cuts115=[[58.86,.141],[63.82,.195],[109.4,.647]];
export const cuts38=[[19.03,.089],[20.82,.108]];
