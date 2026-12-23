import assert from 'node:assert/strict';
import {test} from 'node:test';
import {Scene,Vector3} from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import {Fighter,FORCE_COST} from '../src/fighter.ts';
import {STYLES,type Style} from '../src/moves.ts';
import {resolveStrike} from '../src/combat.ts';
import {loadRig} from './rig-fixture.ts';
await RAPIER.init();const rig=await loadRig();
function fighter(){const f=new Fighter(rig,false,new Scene());f.reset(0,0,0);return f;}

test('force is charged once on activation, works with empty stamina, and rejects unavailable states',()=>{
  const f=fighter();f.stamina=0;assert.ok(f.useForce());assert.equal(f.force,100-FORCE_COST);assert.equal(f.stamina,0);
  assert.equal(f.useForce(),false);assert.equal(f.force,55);
  for(const state of ['attack','dodge','stagger','bind','dead'] as const){f.reset(0,0,0);f.state=state;assert.equal(f.useForce(),false);assert.equal(f.force,100);}
  f.reset(0,0,0);f.grounded=false;assert.equal(f.useForce(),false);assert.equal(f.force,100);
  f.grounded=true;f.force=44.99;assert.equal(f.useForce(),false);assert.equal(f.state,'idle');assert.equal(f.force,44.99);
  f.force=45;f.startCharge();assert.ok(f.useForce());assert.equal(f.force,0);assert.equal(f.charge,0);
});

test('all styles automatically link three full-body strikes with reachable hands and feet',()=>{
  for(const style of Object.keys(STYLES) as Style[]){
    const f=fighter();f.setStyle(style);f.pose(.4);f.stamina=0;f.useForce();const attacks=[f.attackIndex];let serial=f.attackSerial;
    for(let i=0;i<480&&f.state==='attack';i++){
      f.tick(1/120);f.pos.add(f.rootDelta);f.pose(1/120);
      if(f.attackSerial!==serial){attacks.push(f.attackIndex);serial=f.attackSerial;}
      assert.ok(Math.max(...f.footError)<.005,style+' feet');assert.ok(f.gripError<.002,style+' grip');assert.equal(f.force,55);
    }
    assert.deepEqual(attacks,[24,25,26]);assert.equal(f.combo,2);assert.equal(f.state,'idle');assert.equal(f.forceActive,false);assert.equal(f.stamina,0);
    assert.equal(f.damage,Math.round(f.spec.damage*STYLES[style].damage));
  }
});

test('recovery waits two seconds, runs during ordinary combat, caps at 100 and is frame independent',()=>{
  for(const hz of [30,60,120]){
    const f=fighter();f.useForce();f.react(new Vector3(0,0,-1),.5);
    for(let i=0;i<hz*2;i++)f.tick(1/hz);assert.ok(Math.abs(f.force-55)<1e-9);
    f.beginAttack(14);for(let i=0;i<hz/2;i++)f.tick(1/hz);assert.ok(Math.abs(f.force-61)<1e-8);
    for(let i=0;i<hz*5;i++)f.tick(1/hz);assert.equal(f.force,100);
  }
  const f=fighter();f.force=10;f.forceRecovery=.25;f.tick(.5);assert.equal(f.force,13);
});

test('stagger, bind, cancel and death abort the sequence without refund or a lingering buff',()=>{
  for(const stop of [(f:Fighter)=>f.react(new Vector3(0,0,-1),1),(f:Fighter)=>f.bind(new Vector3()),(f:Fighter)=>f.cancelAttack(),(f:Fighter)=>f.die()]){
    const f=fighter();f.useForce();assert.equal(f.damage,24);stop(f);assert.equal(f.forceActive,false);assert.equal(f.force,55);
    for(let i=0;i<180;i++)f.tick(1/120);assert.equal(f.attackSerial,1);assert.equal(f.force,55);assert.equal(f.damage,19);
    f.reset(0,0,0);assert.equal(f.force,100);assert.equal(f.forceRecovery,0);assert.equal(f.forceActive,false);
  }
});

test('a buffered ordinary finisher spends stamina and does not inherit force damage',()=>{
  const f=fighter();f.useForce();
  while(f.attackSerial<3)f.tick(1/120);
  f.attack({heavy:true});for(let i=0;i<90&&f.attackSerial===3;i++)f.tick(1/120);
  assert.equal(f.attackSerial,4);assert.equal(f.attackIndex,14);assert.equal(f.forceActive,false);assert.equal(f.stamina,75);assert.equal(f.damage,32);assert.equal(f.force,55);
});

test('force still needs blade contact, hits once per strike, and stops against guards, precision evades and walls',()=>{
  for(const mode of ['body','distant','block','evade','wall']){
    const a=fighter(),b=fighter(),world=new RAPIER.World({x:0,y:0,z:0});b.reset(0,mode==='distant'?8:1.65,Math.PI);a.opponent=b;b.opponent=a;
    if(mode==='block'){b.guard(true);b.guardTime=1;}
    if(mode==='wall'){world.createCollider(RAPIER.ColliderDesc.cuboid(3,2,.12).setTranslation(0,1,.9));world.step();}
    a.useForce();const impacts:{kind:string;serial:number}[]=[];let guardStarted=false;
    for(let i=0;i<300;i++){
      a.tick(1/120);b.tick(1/120);
      if(mode==='evade'&&!guardStarted&&a.time>=a.spec.windup-.10){b.guard(true);guardStarted=true;}
      if(mode==='evade'){a.pos.add(a.rootDelta);b.pos.add(b.rootDelta);}
      a.pose(1/120);b.pose(1/120);const impact=resolveStrike(a,b,world);if(impact)impacts.push({kind:impact.kind,serial:a.attackSerial});
    }
    if(mode==='body'){assert.deepEqual(impacts.map(i=>i.kind),['hit','hit','hit']);assert.equal(new Set(impacts.map(i=>i.serial)).size,3);assert.equal(b.hp,28);}
    else if(mode==='distant'){assert.equal(impacts.length,0);assert.equal(b.hp,100);}
    else{assert.equal(impacts[0]?.kind,mode);assert.equal(a.attackSerial,1);assert.equal(a.forceActive,false);assert.equal(b.hp,100);}
    world.free();
  }
});
