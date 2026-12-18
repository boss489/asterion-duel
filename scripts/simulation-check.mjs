import assert from 'node:assert/strict';
import {writeFileSync,mkdirSync} from 'node:fs';
import os from 'node:os';
import {Scene,Vector3} from 'three';
import R from '@dimforge/rapier3d-compat';
import {Fighter} from '../src/fighter.ts';
import {TacticalAI,AI_PROFILES} from '../src/ai.ts';
import {resolveStrike} from '../src/combat.ts';
import {loadRig} from '../tests/rig-fixture.ts';
await R.init();const rig=await loadRig(),dt=1/120,reports=[];
for(let seed=1;seed<=3;seed++){
 let rngState=seed;const random=()=>{rngState=(Math.imul(rngState,1664525)+1013904223)>>>0;return rngState/4294967296;};
 const scene=new Scene(),world=new R.World({x:0,y:-20,z:0});world.timestep=dt;
 world.createCollider(R.ColliderDesc.cuboid(15,.3,15).setTranslation(0,-.3,0));
 for(const [x,z,hx,hz] of [[15.3,0,.3,15],[-15.3,0,.3,15],[0,15.3,15,.3],[0,-15.3,15,.3]])world.createCollider(R.ColliderDesc.cuboid(hx,6,hz).setTranslation(x,6,z));
 const fighters=[new Fighter(rig,false,scene),new Fighter(rig,true,scene)];fighters[0].reset(0,2.3,Math.PI);fighters[1].reset(0,-1,0);fighters[0].opponent=fighters[1];fighters[1].opponent=fighters[0];
 fighters.forEach((f,i)=>f.personality={...AI_PROFILES[(seed+i)%3]});const ais=[new TacticalAI(random),new TacticalAI(random)];
 const bodies=fighters.map(f=>{const body=world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(f.pos.x,.94,f.pos.z)),collider=world.createCollider(R.ColliderDesc.capsule(.57,.32),body),controller=world.createCharacterController(.025);controller.enableSnapToGround(.2);return {body,collider,controller};});world.step();
 const frameTimes=[],events={},behaviors=new Set(),styles=new Set();let duration=0;const v=new Vector3();
 for(let i=0;i<120*90;i++){
  const start=performance.now();for(const f of fighters)f.tick(dt);ais[0].update(fighters[0],fighters[1],dt);ais[1].update(fighters[1],fighters[0],dt);
  fighters.forEach((f,j)=>{const {body,collider,controller}=bodies[j];behaviors.add(f.ai);styles.add(f.style);v.copy(f.velocity).add(f.knockback).addScaledVector(f.rootDelta,1/dt);
   if(f.state==='dodge'&&f.time<.36)v.copy(f.dodgeDir).multiplyScalar(7.4*(1-f.time*.8));if(f.state==='dead')v.set(0,0,0);
   f.vertical-=20*dt;controller.computeColliderMovement(collider,{x:v.x*dt,y:f.vertical*dt,z:v.z*dt});const m=controller.computedMovement(),p=body.translation();body.setNextKinematicTranslation({x:p.x+m.x,y:p.y+m.y,z:p.z+m.z});f.grounded=controller.computedGrounded();if(f.grounded)f.vertical=-.3;
  });world.step();fighters.forEach((f,j)=>{const p=bodies[j].body.translation();f.pos.set(p.x,p.y-.91,p.z);f.pose(dt);assert.ok(f.pos.toArray().every(Number.isFinite));assert.ok(Math.abs(f.pos.x)<15&&Math.abs(f.pos.z)<15);});
  for(let j=0;j<2;j++){const impact=resolveStrike(fighters[j],fighters[1-j],world);if(impact)events[impact.kind]=(events[impact.kind]||0)+1;}
  frameTimes.push(performance.now()-start);duration+=dt;if(fighters.some(f=>f.state==='dead'&&f.time>1.2))break;
 }
 assert.ok((events.hit||0)>0,'duel must land actual blade hits');assert.ok((events.block||0)+(events.parry||0)+(events.bind||0)+(events.deflect||0)>0,'duel must exchange defensive contacts');
 frameTimes.sort((a,b)=>a-b);reports.push({seed,simulatedSeconds:duration,events,behaviors:[...behaviors],styles:[...styles],hp:fighters.map(f=>f.hp),attacks:fighters.map(f=>f.attackSerial),simulationMilliseconds:{mean:frameTimes.reduce((a,b)=>a+b)/frameTimes.length,p99:frameTimes[Math.floor(frameTimes.length*.99)],max:frameTimes.at(-1)}});world.free();
}
const result={note:'CPU-only simulation. No WebGL, display, audio or input benchmark; these numbers are not FPS.',node:process.version,cpu:os.cpus()[0].model,platform:os.platform(),reports};mkdirSync('artifacts/combat-v2',{recursive:true});writeFileSync('artifacts/combat-v2/simulation.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));
