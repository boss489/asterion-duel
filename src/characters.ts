import type {Style} from './moves.ts';

export interface Character {
  id:string;name:string;role:string;weapon:string;appearance:string;trait:string;color:string;
  health:number;speed:number;damage:number;mobility:number;guardCost:number;staminaRecovery:number;
  bladeLength:number;bladeWidth:number;flatBlade:boolean;style:Style;
  personality:{aggression:number;defense:number;reaction:number};
}

export const CHARACTERS:readonly Character[]=[
  {id:'asterion',name:'아스테리온',role:'균형형',weapon:'펄스 장검',appearance:'바이저와 전술 방호복',trait:'표준 사거리와 균형 잡힌 검술. 모든 상황에 대응합니다.',
    color:'#a1e9f0',health:100,speed:1,damage:1,mobility:1,guardCost:1,staminaRecovery:1,
    bladeLength:1.12,bladeWidth:.05,flatBlade:false,style:'BALANCED',personality:{aggression:.58,defense:.60,reaction:.22}},
  {id:'nyx',name:'닉스',role:'기동형',weapon:'플럭스 단검',appearance:'경량 인조체와 민트색 합금 외피',trait:'짧은 사거리 대신 빠른 연격·이동과 기력 회복. 체력이 낮습니다.',
    color:'#84ffd0',health:85,speed:1.18,damage:.82,mobility:1.18,guardCost:1.15,staminaRecovery:1.25,
    bladeLength:.82,bladeWidth:.065,flatBlade:true,style:'SPEED',personality:{aggression:.76,defense:.42,reaction:.24}},
  {id:'bastion',name:'바스티온',role:'중장형',weapon:'브레이커 대검',appearance:'중장갑 투구·흉갑과 넓은 어깨 장갑',trait:'높은 체력·피해와 효율적인 방어. 공격과 이동은 느립니다.',
    color:'#ffbd76',health:140,speed:.82,damage:1.25,mobility:.82,guardCost:.65,staminaRecovery:.9,
    bladeLength:1.42,bladeWidth:.15,flatBlade:true,style:'POWER',personality:{aggression:.62,defense:.72,reaction:.32}},
  {id:'iris',name:'이리스',role:'거리형',weapon:'프리즘 세검',appearance:'날렵한 우주 검객의 경장 복장',trait:'가장 긴 사거리와 기본 찌르기로 거리를 지배합니다. 근접 방어는 약합니다.',
    color:'#d3a5ff',health:90,speed:.94,damage:.93,mobility:1.06,guardCost:1.2,staminaRecovery:1,
    bladeLength:1.62,bladeWidth:.032,flatBlade:false,style:'BALANCED',personality:{aggression:.48,defense:.68,reaction:.26}},
];
