import assert from 'node:assert/strict';
import {test} from 'node:test';
import {Scene,Vector3,SkinnedMesh,Mesh,MeshStandardMaterial} from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import {CHARACTERS} from '../src/characters.ts';
import {Fighter} from '../src/fighter.ts';
import {resolveStrike} from '../src/combat.ts';
import {TacticalAI} from '../src/ai.ts';
import {Effects} from '../src/effects.ts';
import {loadRig} from './rig-fixture.ts';
await RAPIER.init();const rig=await loadRig();

test('character selection swaps distinct authored meshes without rebuilding or sharing poses',()=>{
  const scene=new Scene(),a=new Fighter(rig,false,scene),b=new Fighter(rig,true,scene),meshes:SkinnedMesh[]=[],signatures=new Set<string>();
  a.model.traverse(o=>{if(o instanceof SkinnedMesh)meshes.push(o);});
  const objects=meshes.map(m=>m.uuid),materials=meshes.map(m=>m.material),baseBones=[...a.bones.values()];
  for(let pass=0;pass<3;pass++)for(const c of CHARACTERS){
    a.setCharacter(c);a.reset(0,0,0);const visible=meshes.filter(m=>m.visible);
    assert.ok(visible.length>0);assert.ok(visible.every(m=>m.userData.character===c.id));
    assert.ok(visible.reduce((n,m)=>n+m.geometry.attributes.position.count,0)>5000);
    signatures.add(visible.map(m=>m.geometry.uuid).sort().join(','));
    for(const m of visible)assert.ok(m.skeleton.bones.every(bone=>baseBones.includes(bone)));
    assert.equal(b.character.id,'asterion');assert.ok([...b.bones.values()].every(bone=>!baseBones.includes(bone)));
  }
  assert.equal(signatures.size,4);assert.deepEqual(meshes.map(m=>m.uuid),objects);assert.deepEqual(meshes.map(m=>m.material),materials);
});

test('every authored body remains finite, seated on its rig and above the floor during combat',()=>{
  const f=new Fighter(rig,false,new Scene()),point=new Vector3(),center=new Vector3(),bonePosition=new Vector3();
  for(const c of CHARACTERS)for(const attack of [0,4,12,16,24,25,26]){
    f.setCharacter(c);f.reset(0,0,0);f.beginAttack(attack);
    for(let frame=0;frame<3;frame++){
      for(let i=0;i<30;i++){f.tick(1/120);f.pos.add(f.rootDelta);f.pose(1/120);}
      f.root.updateMatrixWorld(true);assert.ok(f.gripError<.003);assert.ok(Math.max(...f.footError)<.005);
      f.model.traverseVisible(o=>{
        if(!(o instanceof SkinnedMesh))return;o.skeleton.update();
        const {skinIndex,skinWeight}=o.geometry.attributes,positions=o.skeleton.bones.map(b=>b.getWorldPosition(new Vector3()));
        for(let i=0;i<o.geometry.attributes.position.count;i++){
          o.getVertexPosition(i,point).applyMatrix4(o.matrixWorld);center.set(0,0,0);
          for(let j=0;j<4;j++)center.addScaledVector(bonePosition.copy(positions[skinIndex.getComponent(i,j)]),skinWeight.getComponent(i,j));
          assert.ok(point.toArray().every(Number.isFinite),c.id);
          assert.ok(point.distanceTo(center)<.55,c.id+' detached surface');assert.ok(point.y>-.03,c.id+' floor penetration');
        }
      });
    }
  }
});

test('four loadouts keep their real blade lengths, health and distinct combat traits after restart',()=>{
  const f=new Fighter(rig,false,new Scene()),rates:number[]=[],damages:number[]=[];
  for(const c of CHARACTERS){
    f.setCharacter(c);f.reset(0,0,0);assert.equal(f.hp,c.health);assert.equal(f.style,c.style);
    f.setStyle('BALANCED');f.beginAttack(0);rates.push(f.attackRate);damages.push(f.damage);
    for(let i=0;i<150;i++){
      f.tick(1/120);f.pos.add(f.rootDelta);f.pose(1/120);
      assert.ok(Math.abs(f.blade.a.distanceTo(f.blade.b)-c.bladeLength)<1e-6,c.id);
      assert.ok(f.gripError<.003,c.id+' hand');assert.ok(Math.max(...f.footError)<.005,c.id+' feet');
      assert.ok(f.blade.b.toArray().every(Number.isFinite));
    }
    f.hp=1;f.reset(0,0,0);assert.equal(f.hp,c.health);assert.equal(f.force,100);
  }
  assert.ok(rates[1]>rates[0]&&rates[2]<rates[0]);assert.ok(damages[2]>damages[0]&&damages[1]<damages[0]);
  f.setCharacter(CHARACTERS[3]);f.reset(0,0,0);f.attack();assert.equal(f.spec.thrust,true);
});

test('only Bastion uses the tapered greatsword, keeping its swept blade volume and the original lightsaber',()=>{
  const f=new Fighter(rig,false,new Scene()),steel=f.sword.getObjectByName('greatsword-steel') as Mesh;
  assert.ok(steel.material instanceof MeshStandardMaterial);assert.ok(steel.material.metalness>.5);
  const positions=steel.geometry.attributes.position,normals=steel.geometry.attributes.normal,point=new Vector3();
  for(let i=0;i<positions.count;i++){
    point.fromBufferAttribute(positions,i);assert.ok(point.toArray().every(Number.isFinite));
    assert.ok(point.z>=0&&point.z<=1);if(point.z===1)assert.equal(Math.hypot(point.x,point.y),0);
    assert.ok(Math.abs(new Vector3().fromBufferAttribute(normals,i).length()-1)<1e-6);
  }
  for(const c of [...CHARACTERS,CHARACTERS[0],CHARACTERS[2]]){
    f.setCharacter(c);f.reset(0,0,0);assert.equal(steel.parent!.visible,c.id==='bastion');
    const shapes=steel.parent!.parent!.children;assert.equal(shapes.filter(o=>o.visible).length,1);
    if(c.id==='asterion'){
      assert.equal(c.bladeLength,1.12);assert.equal(c.bladeWidth,.05);assert.ok(shapes[0].visible);
      const core=shapes[0].children[0] as Mesh;assert.equal(core.geometry.type,'CylinderGeometry');
      const aura=(shapes[0].children[1] as Mesh).material;assert.ok(!Array.isArray(aura));assert.equal(aura.opacity,.24);
    }
    if(c.id!=='bastion')continue;
    for(const attack of [0,4,12]){
      f.reset(0,0,.7);f.beginAttack(attack);
      for(let frame=0;frame<90;frame++){
        f.tick(1/120);f.pos.add(f.rootDelta);f.pose(1/120);
        assert.ok(steel.localToWorld(new Vector3()).distanceTo(f.blade.a)<1e-6);
        assert.ok(steel.localToWorld(new Vector3(0,0,1)).distanceTo(f.blade.b)<1e-6);
        const axis=f.blade.b.clone().sub(f.blade.a).normalize();let maxRadius=0;
        for(let i=0;i<positions.count;i++){
          steel.localToWorld(point.fromBufferAttribute(positions,i));point.sub(f.blade.a);
          const distance=point.dot(axis);assert.ok(distance>=-1e-6&&distance<=c.bladeLength+1e-6);
          point.addScaledVector(axis,-distance);maxRadius=Math.max(maxRadius,point.length());
        }
        assert.ok(Math.abs(maxRadius-c.bladeWidth/2)<1e-6);
      }
    }
  }
});

test('the rapier presents a one-handed point at fighting distance and preserves guard and style overrides',()=>{
  const scene=new Scene(),f=new Fighter(rig,false,scene),opponent=new Fighter(rig,true,scene);
  f.setCharacter(CHARACTERS[3]);f.opponent=opponent;
  const settle=()=>{for(let i=0;i<120;i++){f.tick(1/120);f.pose(1/120);}};
  for(const distance of [3,6]){
    f.reset(0,0,0);opponent.reset(0,distance,Math.PI);settle();
    assert.ok(f.poseState.grip<.001);
    const direction=f.blade.b.clone().sub(f.blade.a).normalize();assert.ok(direction.z>.99);
    assert.ok(f.bonePos('LeftHand').distanceTo(f.bonePos('RightHand'))>.2);
    f.attack();assert.equal(f.spec.thrust,true);
    for(let i=0;i<120;i++){f.tick(1/120);f.pos.add(f.rootDelta);f.pose(1/120);assert.ok(Math.max(...f.footError)<.005);}
  }
  f.reset(0,0,0);f.guardOverride=0;f.guard(true);settle();assert.ok(f.poseState.grip>.999);assert.ok(f.gripError<.003);
  f.reset(0,0,0);f.setStyle('POWER');settle();assert.ok(f.poseState.grip>.999);
});

test('a real sweep can hit two separate bodies once each, but a distant or disabled enemy is untouched',()=>{
  const scene=new Scene(),a=new Fighter(rig,false,scene),targets=Array.from({length:4},()=>new Fighter(rig,true,scene));
  const world=new RAPIER.World({x:0,y:0,z:0});a.reset(0,0,0);
  targets[0].reset(-.4,1.5,Math.PI);targets[1].reset(.4,1.5,Math.PI);targets[2].reset(0,6,Math.PI);targets[3].reset(0,1.5,Math.PI);targets[3].enabled=false;
  a.beginAttack(3);const hits=[0,0,0,0];
  for(let i=0;i<150;i++){
    for(const f of [a,...targets]){f.tick(1/120);f.pose(1/120);}
    targets.forEach((b,j)=>{if(resolveStrike(a,b,world)?.kind==='hit')hits[j]++;});
  }
  assert.deepEqual(hits,[1,1,0,0]);assert.equal(a.hitTargets.size,2);
  a.beginAttack(3);assert.equal(a.hitTargets.size,0);a.reset(0,0,0);assert.equal(a.hitTargets.size,0);world.free();
});

test('all weapons cause real contact damage and are stopped by static walls',()=>{
  for(const character of CHARACTERS)for(const wall of [false,true]){
    const scene=new Scene(),a=new Fighter(rig,false,scene),b=new Fighter(rig,true,scene),world=new RAPIER.World({x:0,y:0,z:0});
    a.setCharacter(character);a.reset(0,0,0);b.reset(0,1.35,Math.PI);a.opponent=b;b.opponent=a;
    if(wall){world.createCollider(RAPIER.ColliderDesc.cuboid(3,2,.1).setTranslation(0,1,.75));world.step();}
    a.attack();let outcome='';
    for(let i=0;i<210;i++){a.tick(1/120);b.tick(1/120);a.pose(1/120);b.pose(1/120);const hit=resolveStrike(a,b,world);if(hit)outcome=hit.kind;}
    assert.equal(outcome,wall?'wall':'hit',character.id);assert.equal(b.hp===100,wall,character.id);world.free();
  }
});

test('heavy armor reduces guard loss, but blocking still requires blade contact',()=>{
  const losses:number[]=[];
  for(const character of [CHARACTERS[0],CHARACTERS[2]]){
    const scene=new Scene(),a=new Fighter(rig,false,scene),b=new Fighter(rig,true,scene),world=new RAPIER.World({x:0,y:0,z:0});
    a.reset(0,0,0);b.setCharacter(character);b.reset(0,1.55,Math.PI);a.opponent=b;b.opponent=a;a.attack();b.guard(true);b.guardTime=1;
    let blocked=false;
    for(let i=0;i<150;i++){
      a.tick(1/120);b.tick(1/120);a.pose(1/120);b.pose(1/120);const before=b.stamina,hit=resolveStrike(a,b,world);
      if(hit?.kind==='block'||hit?.kind==='deflect'){losses.push(before-b.stamina);blocked=true;break;}
    }
    assert.ok(blocked,character.id);assert.equal(b.hp,b.maxHp);world.free();
  }
  assert.ok(losses[1]<losses[0]);
});

test('an enemy without an attack slot still defends and separates from its allies',()=>{
  const scene=new Scene(),player=new Fighter(rig,false,scene),enemy=new Fighter(rig,true,scene),ally=new Fighter(rig,true,scene),ai=new TacticalAI(()=>.1);
  player.reset(0,0,0);enemy.reset(0,1.7,Math.PI);ally.reset(.6,1.7,Math.PI);enemy.cooldown=0;
  ai.update(enemy,player,1/60,[enemy,ally],false);assert.notEqual(enemy.state,'attack');assert.ok(enemy.velocity.x<0);
  player.attack();enemy.decision=0;
  for(let i=0;i<40;i++){player.tick(1/120);enemy.tick(1/120);ai.update(enemy,player,1/120,[enemy,ally],false);}
  assert.equal(enemy.state,'guard');
});

test('effects support all four fighters and hide disabled and preview-hidden combatants',()=>{
  const scene=new Scene(),fighters=CHARACTERS.map(c=>{const f=new Fighter(rig,false,scene);f.setCharacter(c);f.reset(0,0,0);return f;}),fx=new Effects(scene,fighters.length);
  for(const f of fighters){f.beginAttack(0);f.tick(.3);f.pose(.3);}
  fighters[2].enabled=false;fighters[3].root.visible=false;fx.update(1/60,fighters);
  assert.equal(fx.trails.length,4);assert.deepEqual(fx.trails.map(t=>t.mesh.visible),[true,true,false,false]);fx.clear();
  assert.ok(fx.trails.every(t=>t.count===0));
});
test('sword ribbons fade along the sweep, pause with simulation and never bridge separate strikes',()=>{
  const scene=new Scene(),f=new Fighter(rig,false,scene),fx=new Effects(scene,1);f.reset(0,0,0);f.useForce();
  for(let i=0;i<50;i++){f.tick(1/120);f.pose(1/120);fx.update(1/120,[f]);}
  const trail=fx.trails[0];assert.ok(trail.count>2);
  assert.ok(trail.colors[0]<trail.colors[3],'inner edge fades');assert.ok(trail.colors[3]>trail.colors[21],'old samples fade');
  const count=trail.count,positions=Array.from(trail.positions);for(let i=0;i<30;i++)fx.update(1/60,[f]);
  assert.equal(trail.count,count);assert.deepEqual(Array.from(trail.positions),positions);
  f.beginAttack(25);fx.update(1/120,[f]);assert.equal(trail.mesh.geometry.drawRange.count,0);
  f.cancelAttack();f.tick(.3);fx.update(.3,[f]);assert.equal(trail.count,0);
});
