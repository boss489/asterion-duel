import assert from 'node:assert/strict';
import {test} from 'node:test';
import {Scene} from 'three';
import {loadRig} from './rig-fixture.ts';
import {Fighter} from '../src/fighter.ts';
import {TacticalAI,AI_PROFILES} from '../src/ai.ts';
const rig=await loadRig();
test('AI cannot react to a new attack before its perception delay',()=>{
  const scene=new Scene(),a=new Fighter(rig,false,scene),b=new Fighter(rig,true,scene),ai=new TacticalAI(()=>.01);
  a.reset(0,0,0);b.reset(0,2,Math.PI);a.attack();b.cooldown=2;b.decision=.6;
  for(let i=0;i<20;i++){a.tick(1/120);b.tick(1/120);ai.update(b,a,1/120);assert.notEqual(b.state,'guard');}
  b.decision=0;for(let i=0;i<14;i++){a.tick(1/120);b.tick(1/120);ai.update(b,a,1/120);}assert.equal(b.state,'guard');
});
test('low stamina retreats, exposed posture gets punished and profiles differ',()=>{
  assert.equal(new Set(AI_PROFILES.map(p=>p.reaction)).size,3);
  const s=new Scene(),a=new Fighter(rig,false,s),b=new Fighter(rig,true,s),ai=new TacticalAI(()=>.5);a.reset(0,0,0);b.reset(0,1.8,Math.PI);b.stamina=15;ai.update(b,a,1/60);assert.equal(b.ai,'Retreat');assert.ok(b.velocity.z>0);
  b.reset(0,1.8,Math.PI);b.cooldown=0;a.guardBroken=true;ai.update(b,a,1/60);assert.equal(b.state,'attack');assert.ok(b.spec.heavy);
});
