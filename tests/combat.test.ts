import assert from 'node:assert/strict';
import {test} from 'node:test';
import {Scene,Vector3} from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import {loadRig} from './rig-fixture.ts';
import {Fighter} from '../src/fighter.ts';
import {resolveStrike} from '../src/combat.ts';
import {TacticalAI} from '../src/ai.ts';
import {constrainCamera} from '../src/camera.ts';
import {ATTACKS} from '../src/collision.ts';
await RAPIER.init();const gltf=await loadRig();

function duel(){const scene=new Scene(),world=new RAPIER.World({x:0,y:-20,z:0}),a=new Fighter(gltf,false,scene),b=new Fighter(gltf,true,scene);a.reset(0,0,0);b.reset(0,1.65,Math.PI);a.opponent=b;b.opponent=a;return {a,b,world};}
test('real rig collision damages once per attack, never by proximity',()=>{
  const {a,b,world}=duel();a.attack();let hits=0;
  for(let i=0;i<110;i++){a.tick(1/120);b.tick(1/120);a.pose(1/120);b.pose(1/120);if(resolveStrike(a,b,world)?.kind==='hit')hits++;}
  assert.equal(hits,1);assert.equal(b.hp,100-ATTACKS[0].damage);world.free();
});
test('all three forward attacks are physically blocked without health damage',()=>{
  for(let combo=0;combo<3;combo++){
    const {a,b,world}=duel();a.beginAttack(combo);b.guard(true);b.guardTime=1;let blocked=false;
    for(let i=0;i<120;i++){a.tick(1/120);b.tick(1/120);a.pose(1/120);b.pose(1/120);if(resolveStrike(a,b,world)?.kind==='block')blocked=true;}
    assert.ok(blocked,'combo '+combo);assert.equal(b.hp,100);world.free();
  }
});
test('ordinary blocks visibly recover and preserve the buffered next strike without hitting through guard',()=>{
  const {a,b,world}=duel();a.beginAttack(0);a.attack({x:1});b.guard(true);b.guardTime=1;let blocked=false;
  for(let i=0;i<100&&!blocked;i++){a.tick(1/120);b.tick(1/120);a.pose(1/120);b.pose(1/120);blocked=resolveStrike(a,b,world)?.kind==='block';}
  assert.ok(blocked);assert.equal(a.state,'attack');assert.equal(a.queued,true);assert.equal(a.active,false);
  const blade=a.blade.b.clone(),serial=a.attackSerial;let distance=0,elapsed=0;
  while(a.attackSerial===serial&&elapsed<.5){
    a.tick(1/120);b.tick(1/120);a.pos.add(a.rootDelta);a.pose(1/120);b.pose(1/120);elapsed+=1/120;
    distance=Math.max(distance,a.blade.b.distanceTo(blade));assert.ok(a.gripError<.003);
    if(a.attackSerial===serial){assert.equal(a.active,false);assert.equal(resolveStrike(a,b,world),null);}
  }
  assert.ok(distance>.15,'blocked blade must recoil and recover');assert.ok(elapsed<.35,'ordinary block must allow the next beat');
  assert.equal(a.attackSerial,serial+1);assert.equal(a.attackIndex,3);assert.equal(b.hp,100);world.free();
});
test('AI answers a held guard with a bounded three-strike chain',()=>{
  const {a,b,world}=duel(),ai=new TacticalAI(()=>.99);a.beginAttack(0);a.decision=99;b.guard(true);b.guardTime=1;let blocks=0;
  for(let i=0;i<300;i++){
    a.tick(1/120);b.tick(1/120);ai.update(a,b,1/120);a.pose(1/120);b.pose(1/120);
    if(resolveStrike(a,b,world)?.kind==='block')blocks++;
  }
  assert.equal(blocks,3);assert.equal(a.attackSerial,3);assert.equal(a.combo,2);assert.equal(b.hp,100);world.free();
});
test('late guard causes parry and stagger, not body damage',()=>{
  const {a,b,world}=duel();a.attack();let parried=false;
  for(let i=0;i<100;i++){a.tick(1/120);b.tick(1/120);if(i===32)b.guard(true);a.pose(1/120);b.pose(1/120);const hit=resolveStrike(a,b,world);if(hit?.kind==='parry'){parried=true;assert.equal(a.state,'stagger');}}
  assert.ok(parried);assert.equal(a.queued,false);assert.equal(a.blockRecovery,0);assert.equal(b.hp,100);world.free();
});
test('a real parry opens the compact riposte, which still needs blade contact and hits once',()=>{
  const {a,b,world}=duel();a.attack();let parried=false;
  for(let i=0;i<100&&!parried;i++){
    a.tick(1/120);b.tick(1/120);if(i===32)b.guard(true);a.pose(1/120);b.pose(1/120);
    parried=resolveStrike(a,b,world)?.kind==='parry';
  }
  assert.ok(parried);assert.ok(b.riposte>0);assert.equal(b.hp,100);
  assert.ok(b.attack());assert.equal(b.spec.id,'riposte');assert.equal(b.spec.thrust,false);assert.equal(b.riposte,0);
  let hits=0;
  for(let i=0;i<150;i++){
    a.tick(1/120);b.tick(1/120);b.pos.add(b.rootDelta);a.pose(1/120);b.pose(1/120);
    if(resolveStrike(b,a,world)?.kind==='hit')hits++;
  }
  assert.equal(hits,1);assert.equal(a.hp,76);
  b.reset(0,1.65,Math.PI);b.riposte=.75;b.tick(.8);b.attack();assert.notEqual(b.spec.id,'riposte');
  b.reset(0,8,Math.PI);b.riposte=.75;b.attack();a.reset(0,0,0);
  for(let i=0;i<150;i++){a.tick(1/120);b.tick(1/120);a.pose(1/120);b.pose(1/120);assert.equal(resolveStrike(b,a,world),null);}
  assert.equal(a.hp,100);world.free();
});
test('empty stamina breaks a held guard and cannot produce a free parry',()=>{
  const {a,b,world}=duel();a.attack();b.guard(true);b.guardTime=1;let broken=false;
  for(let i=0;i<100;i++){a.tick(1/120);b.tick(1/120);b.stamina=1;a.pose(1/120);b.pose(1/120);const hit=resolveStrike(a,b,world);if(hit?.guardBroken){broken=true;assert.equal(b.state,'stagger');}}
  assert.ok(broken);world.free();
});
test('a static wall intercepts the blade before a target behind it',()=>{
  const {a,b,world}=duel();world.createCollider(RAPIER.ColliderDesc.cuboid(3,2,.12).setTranslation(0,1,.9));world.step();a.attack();let wall=false;
  for(let i=0;i<100;i++){a.tick(1/120);b.tick(1/120);a.pose(1/120);b.pose(1/120);if(resolveStrike(a,b,world)?.kind==='wall')wall=true;}
  assert.ok(wall);assert.equal(b.hp,100);world.free();
});
test('camera sphere is clipped at walls with room for its near plane',()=>{
  const world=new RAPIER.World({x:0,y:0,z:0});world.createCollider(RAPIER.ColliderDesc.cuboid(5,5,.2).setTranslation(0,2,3));world.step();
  const target=new Vector3(0,1.4,0),position=new Vector3(0,2,5);assert.equal(constrainCamera(world,target,position),true);assert.ok(position.z<2.58);assert.ok(position.z>2);
  const clear=new Vector3(0,2,-5);assert.equal(constrainCamera(world,target,clear),false);assert.equal(clear.z,-5);world.free();
});
test('Rapier movement slides along a wall, lands, and cannot cross the room boundary',()=>{
  const world=new RAPIER.World({x:0,y:-20,z:0});world.timestep=1/120;
  world.createCollider(RAPIER.ColliderDesc.cuboid(15,.3,15).setTranslation(0,-.3,0));world.createCollider(RAPIER.ColliderDesc.cuboid(.3,6,15).setTranslation(15.3,6,0));
  const body=world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(14,2,0));const collider=world.createCollider(RAPIER.ColliderDesc.capsule(.57,.32),body),controller=world.createCharacterController(.025);controller.enableSnapToGround(.2);world.step();let vy=0;
  for(let i=0;i<480;i++){vy-=20/120;controller.computeColliderMovement(collider,{x:5/120,y:vy/120,z:1/120});const m=controller.computedMovement(),p=body.translation();body.setNextKinematicTranslation({x:p.x+m.x,y:p.y+m.y,z:p.z+m.z});if(controller.computedGrounded())vy=-.3;world.step();}
  const p=body.translation();assert.ok(p.x<14.7);assert.ok(p.y>.88&&p.y<.95);assert.ok(p.z>3.9);world.free();
});
test('directional defence intercepts every actual blade path at close combat distance',()=>{
  for(let index=0;index<ATTACKS.length;index++){
    const {a,b,world}=duel();b.pos.z=1.55;b.pose(0);a.beginAttack(index);b.guard(true);b.guardTime=1;let blocked=false;
    for(let i=0;i<220;i++){a.tick(1/120);b.tick(1/120);a.pos.add(a.rootDelta);a.pose(1/120);b.pose(1/120);const hit=resolveStrike(a,b,world);if(hit?.kind==='block'||hit?.kind==='deflect')blocked=true;}
    assert.ok(blocked,`attack ${index}`);assert.equal(b.hp,100,`attack ${index}`);world.free();
  }
});
test('blade collision cancels both equal attacks and creates a finite bind window',()=>{
  const {a,b,world}=duel();b.reset(0,1.9,Math.PI);a.beginAttack(0);b.beginAttack(4);let clash=false;
  for(let i=0;i<130;i++){a.tick(1/120);b.tick(1/120);a.pose(1/120);b.pose(1/120);const hit=resolveStrike(a,b,world)||resolveStrike(b,a,world);if(hit?.kind==='bind'){clash=true;assert.equal(a.active,false);assert.equal(b.active,false);}}
  assert.ok(clash);assert.notEqual(a.state,'bind');assert.notEqual(b.state,'bind');world.free();
});
