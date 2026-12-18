import assert from 'node:assert/strict';
import {test} from 'node:test';
import {Scene,Vector3} from 'three';
import {Fighter} from '../src/fighter.ts';
import {loadRig} from './rig-fixture.ts';
import {sweptContact,ATTACKS} from '../src/collision.ts';

const gltf=await loadRig();
test('production GLB contains real skinned geometry, skeleton and captured locomotion',()=>{
  let vertices=0,bones=0;gltf.scene.traverse((o:any)=>{if(o.isSkinnedMesh)vertices+=o.geometry.attributes.position.count;if(o.isBone)bones++;});
  assert.ok(vertices>5000);assert.ok(bones>40);for(const clip of ['Idle','Walk','Run'])assert.ok(gltf.animations.some(a=>a.name===clip));
});
test('sword follows the solved palm and all skeletal poses stay finite',()=>{
  const f=new Fighter(gltf,false,new Scene());f.reset(0,0,0);f.attack();
  for(let i=0;i<130;i++){
    f.tick(1/120);f.pose(1/120);const palm=f.bonePos('RightHand').lerp(f.bonePos('RightHandMiddle1'),.5);const hilt=f.sword.getWorldPosition(new Vector3());
    assert.ok(palm.distanceTo(hilt)<.001);assert.ok(Math.abs(f.blade.a.distanceTo(f.blade.b)-1.12)<.0001);
    for(const b of f.bones.values())assert.ok(b.quaternion.toArray().every(Number.isFinite));
  }
});
test('imported character faces the same +Z direction as its combat controller',()=>{
  const f=new Fighter(gltf,false,new Scene());f.reset(0,0,0);
  assert.ok(f.bonePos('RightArm').x<f.bonePos('LeftArm').x);
});
test('forward slash intersects the rendered opponent body, rear target misses',()=>{
  const s=new Scene(),a=new Fighter(gltf,false,s),b=new Fighter(gltf,true,s);
  function contacts(z:number){
    a.reset(0,0,0);b.reset(0,z,Math.PI);a.attack();let hits=0,bladeHits=0;
    for(let i=0;i<100;i++){
      a.tick(1/120);b.tick(1/120);a.pose(1/120);b.pose(1/120);
      if(a.active){for(const h of b.hurtboxes)if(sweptContact(a.previous,a.blade,h.previous,h.segment,h.radius+.025))hits++;
      if(sweptContact(a.previous,a.blade,b.previous,b.blade,.105))bladeHits++;}
    }return {hits,bladeHits};
  }
  const front=contacts(1.65),back=contacts(-1.65);assert.ok(front.hits>0,JSON.stringify({front,back}));assert.equal(back.hits,0);
});
test('held guard presents a physical blade across the forward strike',()=>{
  const s=new Scene(),a=new Fighter(gltf,false,s),b=new Fighter(gltf,true,s);a.reset(0,0,0);b.reset(0,1.65,Math.PI);b.guard(true);a.attack();
  let contact=false;
  for(let i=0;i<90;i++){a.tick(1/120);b.tick(1/120);a.pose(1/120);b.pose(1/120);if(a.active&&sweptContact(a.previous,a.blade,b.previous,b.blade,.105))contact=true;}
  assert.ok(contact,'Guard must intercept with actual blade geometry');
});
test('combos consume stamina, end after five strikes, restart clears transient states',()=>{
  const f=new Fighter(gltf,false,new Scene());f.reset(0,0,0);f.attack();let last=0;
  for(let i=0;i<400;i++){f.tick(1/120);if(f.state==='attack'&&f.time>.13)f.attack();last=Math.max(last,f.combo);}
  assert.equal(last,4);assert.equal(f.attackSerial,5);assert.equal(f.state,'idle');
  f.hp=0;f.die();f.reset(0,0,0);assert.equal(f.hp,100);assert.equal(f.stamina,100);assert.equal(f.state,'idle');assert.equal(f.queued,false);assert.equal(f.posture,0);
});
test('guard press cannot refresh the parry window while held',()=>{
  const f=new Fighter(gltf,false,new Scene());f.guard(true);f.tick(.25);f.guard(true);assert.ok(f.guardTime>.18);
  f.guard(false);f.guard(true);assert.equal(f.guardTime,0);
});
