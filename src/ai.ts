import * as T from 'three';
import type {Fighter} from './fighter.ts';

export const AI_PROFILES=[
 {aggression:.42,defense:.78,reaction:.27},
 {aggression:.58,defense:.60,reaction:.22},
 {aggression:.76,defense:.42,reaction:.31},
];
export class TacticalAI {
  private clock=0;private observedSerial=-1;private noticedAt=0;
  private to=new T.Vector3();private movement=new T.Vector3();private separation=new T.Vector3();
  private random:()=>number;
  constructor(random=Math.random){this.random=random;}
  reset(){this.clock=0;this.observedSerial=-1;this.noticedAt=0;}
  update(enemy:Fighter,player:Fighter,dt:number,allies:readonly Fighter[]=[],canAttack=true){
    if(!enemy.enabled||enemy.state==='dead'||player.state==='dead')return;
    this.clock+=dt;
    const to=this.to.subVectors(player.pos,enemy.pos).setY(0),d=to.length();to.normalize();
    const reach=2.2+enemy.character.bladeLength-1.12;
    if(player.attackSerial!==this.observedSerial&&player.state==='attack'){this.observedSerial=player.attackSerial;this.noticedAt=this.clock;}
    const seenAttack=player.state==='attack'&&this.clock-this.noticedAt>=enemy.personality.reaction;
    if(enemy.state!=='attack'||enemy.time<enemy.spec.windup)enemy.root.rotation.y+=Math.atan2(Math.sin(Math.atan2(to.x,to.z)-enemy.root.rotation.y),Math.cos(Math.atan2(to.x,to.z)-enemy.root.rotation.y))*Math.min(1,dt*7);
    const movement=this.movement.set(0,0,0);
    const recovering=player.state==='stagger'&&!player.guardBroken;
    if(enemy.state==='attack'){
      if(recovering)enemy.queued=false;
      else if(player.guardBroken&&enemy.connected){if(enemy.blockRecovery===0&&d<reach&&enemy.beginAttack(12))enemy.ai='Punish';}
      else if(seenAttack&&enemy.time<enemy.spec.phases[0]+enemy.spec.phases[1]*.6&&this.random()<dt*3){enemy.cancelAttack();enemy.guard(true);enemy.ai='Feint';enemy.decision=.4;}
      else if(enemy.blockRecovery>0&&!enemy.queued&&enemy.combo<2&&d<reach&&enemy.stamina>30)enemy.attack(player.posture>=35&&!enemy.spec.heavy?{heavy:true}:{x:enemy.combo%2?-1:1});
      else if(!enemy.spec.heavy&&!enemy.connected&&enemy.time>enemy.spec.windup+enemy.spec.active&&enemy.combo<2&&d<reach&&enemy.stamina>30&&this.random()<dt*2.2)enemy.attack({x:enemy.strafe*.7});
    }
    if(enemy.state==='idle'){
      if(canAttack&&player.guardBroken&&d<reach&&enemy.beginAttack(12))enemy.ai='Punish';
      else if(canAttack&&!recovering&&enemy.riposte>0&&d<reach+.2){enemy.attack();enemy.ai='Riposte';}
      else if(seenAttack&&d<1.68+player.character.bladeLength&&enemy.decision<.18&&this.random()<enemy.personality.defense){enemy.guard(true);enemy.ai='Parry';enemy.decision=.35;}
      else if(enemy.decision<=0){
        enemy.decision=.24+this.random()*.4;enemy.strafe=this.random()>.5?1:-1;
        if(enemy.stamina<30||(enemy.hp<enemy.maxHp*.3&&d<reach+.3&&enemy.cooldown>.25)){enemy.ai='Retreat';enemy.decision=.65;}
        else if(canAttack&&!recovering&&d<reach&&enemy.cooldown<=0){
          if(player.state==='guard'&&player.posture>=35&&!enemy.spec.heavy){enemy.attack({heavy:true});enemy.ai='Attack';}
          else if(this.random()<.16){enemy.dodge(new T.Vector3(to.z,0,-to.x).multiplyScalar(enemy.strafe));enemy.ai='Dodge';}
          else if(this.random()<enemy.personality.aggression){enemy.attack({x:this.random()<.5?enemy.strafe:0,z:d>1.9?1:0});enemy.ai='Attack';enemy.cooldown=.8+this.random()*.65;}
          else {enemy.ai='Feint';enemy.startCharge();enemy.decision=.24;}
        }else enemy.ai=d>reach+.1?'Approach':enemy.cooldown>.2?'Retreat':'Strafe';
      }
      if(enemy.ai==='Approach')movement.copy(to).multiplyScalar(d>5?2.7:1.6);
      if(enemy.ai==='Retreat')movement.copy(to).multiplyScalar(d<reach+.8?-1.5:0);
      if(enemy.ai==='Strafe'){movement.set(to.z,0,-to.x).multiplyScalar(enemy.strafe*1.15);if(d>reach-.2)movement.addScaledVector(to,.45);}
      if(Math.abs(enemy.pos.x)>12||Math.abs(enemy.pos.z)>12)movement.add(enemy.pos.clone().setY(0).normalize().multiplyScalar(-1.6));
    }else if(enemy.state==='charge'&&enemy.decision<=0){enemy.guard(true);enemy.decision=.3;}
    else if(enemy.state==='guard'){
      enemy.ai=enemy.evadeTime>0?'Precision evade':'Block';movement.copy(to).multiplyScalar(d<reach-.8?-.5:0);
      if(enemy.decision<=0){enemy.guard(false);enemy.cooldown=.1;}
    }else if(enemy.state==='stagger')enemy.ai='Stagger';
    movement.multiplyScalar(enemy.mobility);
    if(enemy.state==='idle'||enemy.state==='guard'||enemy.state==='charge')for(const ally of allies){
      if(ally===enemy||!ally.enabled||ally.state==='dead')continue;
      const away=this.separation.subVectors(enemy.pos,ally.pos).setY(0),distance=away.length();
      if(distance>0&&distance<1.5)movement.addScaledVector(away,(1.5-distance)*2/distance);
    }
    enemy.velocity.lerp(movement,1-Math.exp(-dt*12));
  }
}
