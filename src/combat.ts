import RAPIER from '@dimforge/rapier3d-compat';
import {Vector3} from 'three';
import {sweptContact} from './collision.ts';
import type {Fighter} from './fighter.ts';

export interface Impact {kind:'hit'|'block'|'clash'|'evade'|'wall'|'bind'|'deflect';point:Vector3;direction:Vector3;guardBroken?:boolean;counter?:boolean;heavy?:boolean;strength:number;region?:string}
const previous=new Vector3(),current=new Vector3(),delta=new Vector3(),sweepBall=new RAPIER.Ball(.03);
export function resolveStrike(attacker:Fighter,defender:Fighter,world:RAPIER.World):Impact|null {
  if(!attacker.enabled||!defender.enabled||defender.state==='dead'||attacker.hitTargets.has(defender))return null;
  const evading=defender.evadeTime>0&&defender.evadeFrom===attacker&&defender.evadeSerial===attacker.attackSerial;
  if(!attacker.active){
    // Wait for the entire strike to clear: a late blade contact must still hurt.
    if(evading&&attacker.state==='attack'&&!attacker.connected&&attacker.time>=attacker.spec.windup+attacker.spec.active&&defender.evadeNear){
      attacker.whiff();defender.riposte=.75;defender.counterTarget=attacker;defender.stamina=Math.min(100,defender.stamina+8);
      return {kind:'evade',point:attacker.blade.b.clone(),direction:attacker.bladeVelocity.clone().normalize(),heavy:attacker.spec.heavy,strength:.25};
    }
    return null;
  }
  const attack=attacker.spec,heavy=attack.heavy;
  const strength=Math.min(1.5,(heavy?1.05:.55)+attacker.bladeSpeed*.012);
  sweepBall.radius=attacker.character.bladeWidth/2+.005;
  // Sweep the full blade radius against static geometry before either combatant.
  for(let i=0;i<=16;i++){
    previous.lerpVectors(attacker.previous.a,attacker.previous.b,i/16);current.lerpVectors(attacker.blade.a,attacker.blade.b,i/16);delta.subVectors(current,previous);
    if(delta.lengthSq()<1e-10)continue;
    const hit=world.castShape(previous,{x:0,y:0,z:0,w:1},delta,sweepBall,0,1,true,RAPIER.QueryFilterFlags.ONLY_FIXED);
    if(hit&&!attacker.terrainHit){
      const point=previous.clone().addScaledVector(delta,hit.time_of_impact),direction=delta.clone().normalize();
      attacker.terrainHit=true;attacker.connected=true;attacker.react(direction.clone().negate(),.65,'right-shoulder');
      return {kind:'wall',point,direction,heavy,strength};
    }
  }
  const direction=delta.subVectors(attacker.blade.b,attacker.previous.b).normalize().clone();
  if(direction.lengthSq()<.01)direction.subVectors(defender.pos,attacker.pos).normalize();
  if((defender.state==='guard'||defender.state==='attack')&&defender.evadeTime===0){
    const point=sweptContact(attacker.previous,attacker.blade,defender.previous,defender.blade,.04+(attacker.character.bladeWidth+defender.character.bladeWidth)/2);
    if(point){
      const guarded=defender.state==='guard';
      attacker.connected=true;defender.recoil=Math.min(1.3,strength);attacker.recoil=.9;
      if(guarded){
        defender.stamina=Math.max(0,defender.stamina-(heavy?24:12)*defender.character.guardCost);defender.posture=Math.min(100,defender.posture+(heavy?38:20)*defender.character.guardCost);
        defender.pressureRecovery=1.2;
        const guardBroken=defender.stamina<=0||defender.posture>=100;
        defender.knockback.subVectors(defender.pos,attacker.pos).setY(0).normalize().multiplyScalar(heavy?3:1.2);
        attacker.rebound(direction.clone().negate());
        if(guardBroken){defender.react(direction,1.2,'legs',true);defender.posture=0;attacker.queued=false;}
        return {kind:defender.guardIndex===7&&!guardBroken?'deflect':'block',point,direction,guardBroken,heavy,strength};
      }
      defender.connected=true;
      const power=attacker.damage-defender.damage;
      if(Math.abs(power)<8&&attacker.stamina>15&&defender.stamina>15){
        attacker.bind(point);defender.bind(point);attacker.stamina-=7;defender.stamina-=7;
        return {kind:'bind',point,direction,heavy,strength:.5};
      }
      attacker.react(direction.clone().negate(),power>8?.38:.78,'right-shoulder');defender.react(direction,power>8?.8:.4,'left-shoulder');
      defender.posture=Math.min(100,defender.posture+(power>8?28:12));
      return {kind:'clash',point,direction,heavy,strength};
    }
  }
  if(defender.state==='dodge'&&defender.time>.06&&defender.time<.31)return null;
  for(const body of defender.hurtboxes){
    const point=sweptContact(attacker.previous,attacker.blade,body.previous,body.segment,body.radius+attacker.character.bladeWidth/2);
    if(!point){
      if(evading&&!defender.evadeNear&&sweptContact(attacker.previous,attacker.blade,body.previous,body.segment,body.radius+attacker.character.bladeWidth/2+.16))defender.evadeNear=true;
      continue;
    }
    const counter=attack.id==='riposte'&&attacker.counterTarget===defender,punish=defender.guardBroken;
    attacker.hitTargets.add(defender);defender.hp=Math.max(0,defender.hp-attacker.damage);defender.flash=.14;
    defender.knockback.copy(direction).setY(0).normalize().multiplyScalar(heavy?3.6:1.7);
    defender.pressureRecovery=1.2;defender.posture=Math.min(100,defender.posture+(heavy?24:13)+(counter?35:0));
    if(counter){attacker.posture=Math.max(0,attacker.posture-35);attacker.stamina=Math.min(100,attacker.stamina+attack.cost);attacker.pressureRecovery=0;attacker.counterTarget=undefined;}
    if(punish){
      defender.stamina=Math.max(30,defender.stamina);defender.posture=0;defender.pressureRecovery=0;
      attacker.queued=false;attacker.cooldown=Math.max(1,attacker.cooldown);attacker.decision=.6;attacker.ai='Retreat';
    }
    const guardBroken=defender.posture>=100;if(guardBroken)defender.posture=0;
    const toward=new Vector3().subVectors(attacker.pos,defender.pos),back=toward.dot(new Vector3(Math.sin(defender.root.rotation.y),0,Math.cos(defender.root.rotation.y)))<0;
    const region=back?'back':body.region;
    if(defender.hp===0)defender.die();else defender.react(direction,strength,region,guardBroken);
    return {kind:'hit',point,direction,heavy,strength,region,counter,guardBroken};
  }
  return null;
}
