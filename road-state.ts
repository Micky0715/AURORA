// One set of validated driver selections. The transmission and atmosphere consume
// their own targets continuously. Selecting a preset never changes vehicle speed.
export const modes=['comfort','sport','race','wet','electric','hybrid','performance','qualifying'] as const;
export const gearedModes=modes.filter(mode=>mode!=='electric');
export type DriveMode=typeof modes[number];
export const modeName={comfort:'舒适',sport:'运动',race:'赛道',wet:'湿地',electric:'纯电',hybrid:'混动',performance:'性能',qualifying:'排位'};
export const wipers=['off','intermittent','low','high','auto'] as const;
export type Wiper=typeof wipers[number];
export const wiperName={off:'关闭',intermittent:'间歇',low:'低速',high:'高速',auto:'自动'};
export const gearboxes=['auto','manual'] as const;
export type Gearbox=typeof gearboxes[number];
export type RoadSettings={
 mode:DriveMode; transmission:Gearbox; beam:'low'|'high';wiper:Wiper;
 /** Sunset at 0.5. Rain and time are independent of the travelled distance. */
 rain:number;time:number;
};
export function factoryRoad():RoadSettings{
 return {mode:'comfort',transmission:'auto',beam:'low',wiper:'auto',rain:0,time:0};
}
export function skyName(time:number){return time<.3?'白天':time<.71?'黄昏':'夜间';}
