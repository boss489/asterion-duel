import {Euler, Quaternion, Vector3} from 'three';

export type Style = 'SPEED'|'BALANCED'|'POWER';
export type V3 = [number,number,number];
export interface Pose {
  hand:V3; blade:V3; hips:V3; spine:V3; chest:V3; center:V3;
  left:V3; right:V3; elbow:V3; offhand:V3; grip:number;
}
// Angles are in character space; feet and grip are metres. These are authored
// whole-body poses, retargeted to the existing skeleton by the limb solvers.
function pose(hand:V3,blade:V3,twist:number,lean:number,depth:number,left:V3,right:V3,grip=0,shift=0):Pose {
  return {hand,blade,hips:[lean*.25,twist*.55,-shift*.3],spine:[lean*.35,twist*.25,shift*.15],chest:[lean*.4,twist*.2,shift*.25],center:[shift,-depth,lean*.28],left,right,elbow:[-.65+twist*.12,1.03+depth*.5,.1+lean*.2],offhand:[.32-twist*.12,1.1+depth*.3,.18-lean*.1],grip};
}
const L:V3=[.20,.13,.23], R:V3=[-.22,.13,-.18];
export const POSES:Record<string,Pose>={
  low:pose([-.38,.93,.30],[-.65,-.24,0],-.45,.12,.08,[.24,.13,.32],[-.24,.13,-.25],0,-.03),
  vertical:pose([-.26,1.24,.41],[.14,1.15,0],-.12,0,.035,L,R),
  high:pose([-.31,1.54,.16],[-.6,1.87,-.35],-.38,.04,.13,[.28,.13,.2],[-.3,.13,-.3],1),
  middle:pose([-.13,1.12,.46],[.1,.34,0],-.2,.07,.06,L,R,1),
  point:pose([-.20,1.25,.51],[0,.04,.25],-.62,.13,.09,[.18,.13,.36],[-.24,.13,-.31],0,-.04),
  rear:pose([-.39,1.10,.09],[-1.95,.35,-.4],-.7,.08,.10,[.27,.13,.23],[-.28,.13,-.27],0,-.05),
  coilR:pose([-.43,1.34,.20],[-1.28,.7,-.5],-1.02,-.15,.16,[.23,.25,.10],[-.26,.13,-.24],0,-.10),
  coilL:pose([.20,1.38,.36],[1.22,.62,.4],.98,-.13,.15,[.29,.13,-.18],[-.2,.26,.1],1,.10),
  cutR:pose([-.25,1.22,.53],[-.35,.30,-.2],.08,.28,.12,[.23,.13,.42],[-.28,.13,-.3],0,.04),
  cutL:pose([.1,1.15,.53],[.3,.15,.2],-.08,.29,.12,[.28,.13,-.24],[-.23,.13,.43],1,-.04),
  endL:pose([.24,.97,.40],[1.25,-.3,.55],.96,.22,.15,[.25,.13,.43],[-.27,.13,-.25],0,.12),
  endR:pose([-.46,1.02,.34],[-1.27,-.21,-.5],-.94,.21,.15,[.26,.13,-.21],[-.27,.13,.38],1,-.12),
  lowL:pose([.20,.92,.33],[1.19,-.34,.5],.55,.19,.17,[.30,.13,.28],[-.23,.13,-.32],0,.04),
  rise:pose([-.06,1.15,.54],[.18,.04,.3],.08,.17,.15,[.28,.13,.31],[-.23,.13,-.34],0,-.02),
  riseEnd:pose([-.33,1.54,.30],[-.85,.95,-.25],-.56,-.06,.07,[.22,.13,-.18],[-.26,.13,.34],0,-.03),
  roof:pose([-.08,1.66,.27],[-.1,1.24,.1],-.48,-.24,.18,[.3,.28,.08],[-.31,.13,-.32],1,-.06),
  drop:pose([-.06,1.34,.57],[.04,.12,0],.25,.40,.19,[.29,.13,.45],[-.29,.13,-.36],1,.04),
  buried:pose([-.11,.91,.50],[.1,-.68,.1],.58,.46,.28,[.3,.13,.44],[-.3,.13,-.35],1,.08),
  pull:pose([-.29,1.19,.19],[-.05,.06,-.25],-.7,-.08,.11,[.23,.19,.07],[-.23,.13,-.29],0,-.08),
  thrust:pose([-.13,1.27,.65],[.02,.03,.15],.12,.3,.18,[.19,.13,.54],[-.24,.13,-.38],0,.02),
  retract:pose([-.3,1.2,.30],[.14,.23,.4],-.43,.07,.09,[.22,.13,.30],[-.24,.17,-.20],0,-.03),
  sideLoad:pose([-.42,1.17,.22],[-1.53,.06,-.5],-1.10,-.04,.17,[.40,.25,.12],[-.25,.13,-.22],0,-.12),
  sideCut:pose([-.14,1.17,.55],[-.2,.02,-.2],-.03,.24,.17,[.43,.13,.21],[-.25,.13,-.27],0,.06),
  sideExit:pose([.30,1.18,.38],[1.46,.02,.6],1.07,.18,.13,[.43,.13,.21],[-.16,.16,-.19],0,.13),
  reverseLoad:pose([.24,1.3,.31],[1.53,.02,.6],1.08,-.05,.18,[.24,.13,-.23],[-.4,.26,.08],1,.12),
  reverseCut:pose([-.08,1.25,.56],[.18,-.04,.2],.01,.19,.16,[.24,.13,-.25],[-.43,.13,.26],1,-.05),
  reverseExit:pose([-.42,1.24,.29],[-1.48,.18,-.5],-1.06,.19,.15,[.15,.18,-.17],[-.43,.13,.26],1,-.13),
  evadeL:pose([-.30,.98,.26],[-.9,-.25,-.5],-.55,.34,.28,[.42,.20,-.23],[-.24,.13,.10],0,.12),
  evadeR:pose([.12,1.04,.35],[.94,-.15,.45],.56,.30,.26,[.24,.13,.11],[-.42,.20,-.25],0,-.12),
  slipL:pose([-.24,1.12,.10],[-2.35,.35,-.35],-.42,-.48,.15,[.30,.13,.12],[-.27,.13,-.30],1,.09),
  slipR:pose([-.12,1.12,.10],[2.35,.35,.35],.42,-.48,.15,[.27,.13,.12],[-.30,.13,-.30],1,-.09),
  crossL:pose([-.04,1.43,.53],[-.3,.28,.3],.33,.25,.13,[.37,.13,.40],[-.15,.13,-.28],0,.08),
  crossR:pose([-.2,1.4,.56],[.3,.28,-.3],-.34,.23,.15,[.16,.13,-.28],[-.38,.13,.41],1,-.07),
  runLoad:pose([-.39,1.4,.21],[-1.08,.8,-.5],-.8,.29,.12,[.21,.24,.12],[-.23,.13,-.32],0,-.04),
  runCut:pose([-.05,1.23,.62],[.1,.12,.2],.17,.4,.2,[.21,.13,.58],[-.26,.13,-.4],0,.03),
  airborne:pose([-.13,1.68,.24],[-.24,1.35,0],-.23,-.13,.03,[.25,.42,.24],[-.24,.31,-.2],1),
  landing:pose([-.1,.96,.51],[.04,-.45,.1],.34,.43,.34,[.34,.13,.39],[-.34,.13,-.3],1),
  sweepLoad:pose([-.4,.92,.31],[-1.48,-.3,-.6],-.86,.34,.30,[.38,.17,.1],[-.27,.13,-.31],1,-.08),
  sweepCut:pose([-.08,.85,.57],[0,-.25,-.2],.04,.39,.32,[.4,.13,.35],[-.27,.13,-.34],1,.06),
  sweepExit:pose([.29,.94,.37],[1.45,-.19,.7],.78,.27,.22,[.4,.13,.35],[-.23,.19,-.26],1,.1),
  counterLoad:pose([-.36,1.40,.40],[1.12,.24,.1],-.46,-.11,.12,[.24,.13,-.12],[-.24,.18,.15],1,-.04),
  counterCut:pose([-.12,1.38,.62],[-.08,.04,-.1],.22,.26,.18,[.22,.13,-.27],[-.26,.13,.48],0,.03),
  crossStep:pose([.12,1.02,.39],[1.32,-.18,.2],.62,.24,.2,[.30,.13,-.06],[-.12,.24,.28],0,.08),
  backhand:pose([-.10,1.38,.58],[-.18,.52,-.2],-.25,.21,.14,[.32,.13,-.25],[-.22,.13,.4],0,-.04),
  hammerImpact:pose([-.02,1.1,.60],[-.14,-.2,.02],.28,.38,.32,[.35,.13,.6],[-.32,.13,-.4],1,.05),
  brace:pose([-.36,1.32,.43],[1.13,.15,.1],-.32,-.1,.19,[.3,.13,.28],[-.32,.13,-.38],1,-.04),
  overheadGuard:pose([-.39,1.57,.39],[1.36,.05,-.2],-.28,-.12,.16,[.3,.13,.28],[-.29,.13,-.31],1),
  upperL:pose([.16,1.37,.46],[-.48,.95,.2],.34,-.07,.12,[.28,.13,.32],[-.26,.13,-.23],1,.06),
  upperR:pose([-.47,1.38,.41],[.5,.96,-.2],-.4,-.06,.12,[.26,.13,-.22],[-.28,.13,.3],1,-.06),
  guardL:pose([.20,1.12,.47],[-.2,1.12,.5],.4,.04,.14,[.35,.13,.23],[-.26,.13,-.26],0,.08),
  guardR:pose([-.49,1.12,.44],[.2,1.14,-.5],-.41,.04,.14,[.25,.13,-.26],[-.35,.13,.24],1,-.08),
  lowerL:pose([.13,.88,.46],[-.4,.78,.5],.43,.27,.25,[.32,.13,.34],[-.26,.13,-.25],0,.09),
  lowerR:pose([-.4,.89,.46],[.4,.78,-.5],-.43,.26,.25,[.27,.13,-.26],[-.33,.13,.33],1,-.08),
  deflect:pose([-.36,1.19,.53],[1.2,.35,.65],-.4,.12,.11,[.31,.13,.31],[-.25,.13,-.28],0,.08),
  absorb:pose([-.39,1.31,.35],[1.18,.32,.15],-.26,-.22,.23,[.25,.13,.02],[-.32,.20,-.45],1,-.05),
  parryCatch:pose([-.25,1.34,.43],[.70,.58,.35],-.30,-.06,.12,[.28,.13,.29],[-.27,.13,-.28],1,-.025),
  riposteSweep:pose([-.33,1.34,.31],[-1,.45,-.4],-.63,-.02,.13,[.30,.13,.27],[-.28,.19,-.23],1,-.04),
  riposteLoad:pose([-.36,1.20,.24],[-1.35,.10,-.35],-.88,.08,.18,[.32,.13,.39],[-.29,.13,-.28],1,-.06),
  riposteCut:pose([-.09,1.23,.64],[.05,.04,.1],.25,.32,.20,[.32,.13,.49],[-.28,.13,-.32],1,.05),
  riposteExit:pose([.30,1.10,.39],[1.55,-.08,.45],1.12,.27,.21,[.32,.13,.49],[-.28,.13,-.32],1,.10),
  runGuard:pose([-.31,1.08,.26],[-.82,.42,-.20],-.30,.27,.09,L,R,0,-.02),
  arcLoad:pose([-.46,1.43,.23],[-1.52,.78,-.55],-1.22,-.14,.19,[.32,.24,.16],[-.3,.13,-.28],0,-.12),
  arcCut:pose([-.16,1.22,.61],[-.16,.20,-.12],.08,.32,.20,[.37,.13,.48],[-.3,.13,-.32],0,.07),
  arcExit:pose([.33,.91,.38],[1.62,-.32,.65],1.23,.27,.23,[.37,.13,.48],[-.26,.13,-.29],0,.15),
  reverseArc:pose([.30,.95,.39],[1.53,-.35,.65],1.10,.24,.24,[.29,.13,-.27],[-.36,.23,.18],1,.12),
  reverseDrive:pose([-.02,1.25,.61],[.14,.05,.14],-.10,.32,.21,[.28,.13,-.31],[-.37,.13,.47],1,-.06),
  reverseCrown:pose([-.40,1.58,.29],[-1.25,1.02,-.45],-1.20,-.12,.14,[.28,.13,-.28],[-.37,.13,.47],1,-.12),
  crown:pose([-.09,1.72,.27],[-.20,1.42,.05],-.55,-.21,.20,[.32,.24,.18],[-.33,.13,-.34],1,-.05),
  crownCut:pose([-.05,1.30,.64],[.03,.08,.05],.38,.40,.24,[.35,.13,.52],[-.31,.13,-.35],1,.06),
  crownEnd:pose([-.08,.86,.53],[.12,-.72,.12],.72,.42,.30,[.35,.13,.52],[-.29,.13,-.31],1,.10),
};
export const STANCES=['low','vertical','high','middle','point','rear'] as const;
export const GUARDS=['overheadGuard','upperL','upperR','guardL','guardR','lowerL','lowerR','deflect','brace','absorb'] as const;
export const PHASES=['Anticipation','Wind-up','Acceleration','Active','Follow-through','Recovery'] as const;
export const STYLES:Record<Style,{stance:number;speed:number;damage:number;mobility:number;grip:number;depth:number}>={
  SPEED:{stance:0,speed:1.18,damage:.80,mobility:1.13,grip:0,depth:.04},
  BALANCED:{stance:3,speed:1,damage:1,mobility:1,grip:.5,depth:0},
  POWER:{stance:2,speed:.84,damage:1.3,mobility:.8,grip:1,depth:.07},
};
export interface Attack {
  id:string; name:string; style:Style; frames:string[]; phases:number[]; curves:number[];
  damage:number;cost:number;move:[number,number];reach:number;heavy:boolean;thrust:boolean;
  next:number[];windup:number;active:number;recovery:number;side:number;
}
function attack(id:string,name:string,style:Style,frames:string[],phases:number[],damage:number,cost:number,move:[number,number],next:number[],heavy=false,thrust=false,curves=[1,2,3,0,4,1]):Attack {
  return {id,name,style,frames,phases,curves,damage,cost,move,next,heavy,thrust,reach:thrust?2:1.8,windup:phases[0]+phases[1]+phases[2],active:phases[3],recovery:phases[4]+phases[5],side:move[0]};
}
export const ATTACKS:Attack[]=[
  attack('diagonal','사선 베기','BALANCED',['middle','rear','coilR','cutR','endL','lowL','lowL'],[.09,.13,.08,.17,.11,.18],19,13,[0,.28],[1,13,7]),
  attack('rising','물러나 올려베기','BALANCED',['lowL','evadeL','lowL','reverseDrive','reverseCrown','high','high'],[.07,.11,.08,.17,.12,.18],20,13,[0,-.28],[12,2,16]),
  attack('overhead','전진 내려베기','BALANCED',['high','high','crown','crownCut','crownEnd','low','low'],[.11,.15,.09,.19,.16,.23],25,17,[0,.47],[1,19,13],true),
  attack('left-cut','좌측 횡베기','BALANCED',['low','rear','sideLoad','sideCut','sideExit','vertical','vertical'],[.08,.13,.07,.18,.12,.17],18,12,[.4,.08],[4,2,12]),
  attack('right-cut','우측 역횡베기','BALANCED',['vertical','coilL','reverseLoad','reverseCut','reverseExit','rear','rear'],[.09,.12,.075,.18,.12,.18],19,13,[-.4,.09],[3,2,17]),
  attack('enter-left','좌측 대각 진입','BALANCED',['rear','sideLoad','coilR','crossL','endL','lowL','lowL'],[.09,.14,.07,.16,.14,.18],21,14,[.32,.38],[1,4,13]),
  attack('enter-right','우측 대각 진입','BALANCED',['vertical','coilL','roof','crossR','endR','rear','rear'],[.08,.15,.075,.17,.14,.19],22,14,[-.33,.39],[3,12,19]),
  attack('retreat-left','좌후방 회피 반격','SPEED',['low','evadeL','sideLoad','crossL','sideExit','point','point'],[.08,.12,.06,.15,.13,.16],17,13,[.38,-.36],[12,16,4]),
  attack('retreat-right','우후방 역반격','SPEED',['point','evadeR','coilL','crossR','endR','low','low'],[.09,.12,.06,.15,.12,.17],18,13,[-.38,-.35],[1,17,12]),
  attack('dash','질주 돌진 베기','BALANCED',['rear','runLoad','coilR','runCut','endL','lowL','lowL'],[.10,.16,.085,.19,.16,.25],26,21,[0,.92],[1,13,2]),
  attack('aerial','공중 내려찍기','POWER',['high','airborne','roof','drop','landing','buried','middle'],[.10,.16,.08,.22,.19,.27],30,23,[0,.43],[19,1,20],true),
  attack('dodge-counter','회피 측면 반격','SPEED',['low','evadeR','lowL','rise','crossR','riseEnd','point'],[.05,.09,.055,.16,.11,.16],20,13,[-.27,.28],[12,16,0]),
  attack('thrust','직선 찌르기','SPEED',['point','retract','pull','point','thrust','retract','rear'],[.06,.11,.055,.13,.12,.18],18,11,[0,.38],[13,16,4],false,true),
  attack('withdraw-cut','찌르기 회수 측면베기','BALANCED',['point','retract','sideLoad','sideCut','sideExit','vertical','vertical'],[.06,.10,.065,.16,.13,.17],20,12,[.18,-.14],[4,2,17]),
  attack('heavy','양손 중량 베기','POWER',['middle','brace','roof','hammerImpact','buried','landing','low'],[.16,.24,.11,.23,.23,.29],32,25,[0,.51],[19,20,1],true),
  attack('charged','충전 파쇄 베기','POWER',['high','rear','roof','crossR','buried','landing','lowL'],[.17,.26,.09,.25,.26,.32],39,31,[0,.65],[19,2,20],true),
  attack('riposte','회피 일섬 가르기','BALANCED',['parryCatch','riposteSweep','riposteLoad','riposteCut','riposteExit','lowL','point'],[.035,.055,.035,.15,.17,.18],24,12,[.08,.65],[1,13,4]),
  attack('quick-double','발디딤 사선연격','SPEED',['rear','retract','arcLoad','arcCut','arcExit','lowL','lowL'],[.04,.075,.05,.14,.08,.14],14,9,[.12,.2],[18,12,7]),
  attack('quick-return','교차 발바꿈 올려베기','SPEED',['lowL','retract','crossStep','reverseCut','backhand','retract','point'],[.05,.07,.05,.14,.085,.15],16,10,[-.14,.18],[12,17,13]),
  attack('low-sweep','낮은 양손 쓸어베기','POWER',['low','evadeL','sweepLoad','sweepCut','sweepExit','lowL','lowL'],[.13,.20,.09,.22,.20,.26],28,22,[.22,.24],[20,2,14],true),
  attack('rising-power','골반 반전 양손 올려베기','POWER',['lowL','landing','lowL','rise','roof','high','high'],[.12,.18,.085,.22,.21,.27],30,23,[-.18,.34],[21,14,2],true),
  attack('shoulder-cleave','어깨 위 교차 파쇄','POWER',['high','coilL','reverseLoad','crossR','buried','low','low'],[.13,.22,.09,.23,.22,.28],33,25,[-.24,.43],[19,20,1],true),
  attack('passing-thrust','측면 통과 찌르기','SPEED',['rear','evadeL','pull','counterCut','thrust','sideExit','vertical'],[.065,.10,.055,.14,.12,.18],20,13,[.42,.35],[4,13,17],false,true),
  attack('retreat-cleave','후퇴 견제 역베기','POWER',['middle','absorb','coilL','reverseCut','reverseExit','high','high'],[.11,.19,.09,.21,.19,.25],27,20,[-.12,-.40],[14,20,3],true),
  attack('force-arc','포스 · 개문 사선베기','BALANCED',['middle','rear','arcLoad','arcCut','arcExit','reverseArc','reverseArc'],[.09,.16,.085,.21,.13,.18],19,0,[.24,.38],[25]),
  attack('force-return','포스 · 반전 올려베기','BALANCED',['reverseArc','reverseArc','reverseArc','reverseDrive','reverseCrown','crown','crown'],[.06,.105,.08,.20,.14,.18],20,0,[-.27,.20],[26]),
  attack('force-crown','포스 · 양손 종결베기','BALANCED',['crown','crown','crown','crownCut','crownEnd','buried','low'],[.07,.13,.085,.21,.18,.25],18,0,[.03,.48],[1,19,13]),
];
export function attackDuration(index:number){return ATTACKS[index].phases.reduce((a,b)=>a+b,0);}
export function activeAttack(time:number,index:number){const a=ATTACKS[index];return time>=a.windup&&time<=a.windup+a.active;}
export function curve(t:number,kind:number){t=Math.max(0,Math.min(1,t));return kind===0?t:kind===2?t*t:kind===3?t*t*t:kind===4?1-(1-t)**3:t*t*(3-2*t);}
export function phaseAt(index:number,time:number){const a=ATTACKS[index];let elapsed=0;for(let i=0;i<6;i++){if(time<elapsed+a.phases[i])return i;elapsed+=a.phases[i];}return 5;}
export function createPose():Pose{return structuredClone(POSES.middle);}
const qa=new Quaternion(),qb=new Quaternion(),ea=new Euler(),eb=new Euler();
export function blendPose(out:Pose,a:Pose,b:Pose,t:number){
  for(const key of ['hand','center','left','right','elbow','offhand'] as const)for(let j=0;j<3;j++)out[key][j]=a[key][j]+(b[key][j]-a[key][j])*t;
  for(const key of ['hips','spine','chest'] as const){qa.setFromEuler(ea.set(...a[key],'YXZ'));qb.setFromEuler(eb.set(...b[key],'YXZ'));ea.setFromQuaternion(qa.slerp(qb,t),'YXZ');out[key][0]=ea.x;out[key][1]=ea.y;out[key][2]=ea.z;}
  qa.setFromEuler(ea.set(a.blade[1],a.blade[0],a.blade[2],'YXZ'));qb.setFromEuler(eb.set(b.blade[1],b.blade[0],b.blade[2],'YXZ'));ea.setFromQuaternion(qa.slerp(qb,t),'YXZ');out.blade[0]=ea.y;out.blade[1]=ea.x;out.blade[2]=ea.z;
  out.grip=a.grip+(b.grip-a.grip)*t;return out;
}
export function sampleAttack(out:Pose,index:number,time:number,entry:Pose){
  const a=ATTACKS[index];let elapsed=0,i=0;for(;i<5&&time>elapsed+a.phases[i];i++)elapsed+=a.phases[i];
  const from=i===0?entry:POSES[a.frames[i]],to=POSES[a.frames[i+1]],t=curve((time-elapsed)/a.phases[i],a.curves[i]);
  blendPose(out,from,to,t);
  // Round wrist paths through adjacent poses without overshooting arm reach.
  const before=i<2?entry:POSES[a.frames[i-1]],after=POSES[a.frames[Math.min(6,i+2)]];
  for(const key of ['hand','offhand'] as const)for(let j=0;j<3;j++){
    const x=from[key][j],y=to[key][j],lo=Math.min(x,y)-.025,hi=Math.max(x,y)+.025;
    const c1=Math.max(lo,Math.min(hi,x+(y-before[key][j])*.12)),c2=Math.max(lo,Math.min(hi,y-(after[key][j]-x)*.12)),u=1-t;
    out[key][j]=u*u*u*x+3*u*u*t*c1+3*u*t*t*c2+t*t*t*y;
  }
  return out;
}
export function motionProgress(time:number,index:number){const a=ATTACKS[index];return curve((time-a.phases[0])/(a.windup+a.active-a.phases[0]),1);}
export interface AttackInput {x?:number;z?:number;running?:boolean;heavy?:boolean;charged?:boolean}
export function selectAttack(style:Style,input:AttackInput,airborne=false,dodge=false,riposte=false){
  if(riposte)return 16;if(airborne)return 10;if(dodge)return 11;if(input.charged)return 15;if(input.heavy)return style==='POWER'?21:14;if(input.running)return 9;
  const x=input.x||0,z=input.z||0;
  if(z>.3)return x>.3?5:x<-.3?6:style==='SPEED'?22:2;
  if(z<-.3)return x>.3?7:x<-.3?8:style==='POWER'?23:1;
  if(x>.3)return 3;if(x<-.3)return 4;return style==='SPEED'?17:style==='POWER'?14:0;
}
export function directionOf(p:Pose,out:Vector3){return out.set(Math.sin(p.blade[0])*Math.cos(p.blade[1]),Math.sin(p.blade[1]),Math.cos(p.blade[0])*Math.cos(p.blade[1]));}
