import assert from 'node:assert/strict';
import {test} from 'node:test';
import {Scene,Vector3,Quaternion} from 'three';
import {loadRig} from './rig-fixture.ts';
import {Fighter} from '../src/fighter.ts';
import {ATTACKS,GUARDS,STANCES,STYLES,POSES,selectAttack,attackDuration,sampleAttack,createPose,type Style} from '../src/moves.ts';
import {closestSegments} from '../src/collision.ts';
import {CHARACTERS} from '../src/characters.ts';
const gltf=await loadRig();
function fighter(){const f=new Fighter(gltf,false,new Scene());f.reset(0,0,0);return f;}
function advance(f:Fighter,dt=1/120){f.tick(dt);f.pos.add(f.rootDelta);f.pose(dt);}

test('27 authored attacks have distinct full-body paths, six stages and valid links',()=>{
  assert.equal(ATTACKS.length,27);assert.equal(new Set(ATTACKS.map(a=>a.frames.join('/'))).size,27);
  for(const a of ATTACKS){assert.equal(a.phases.length,6);assert.equal(a.frames.length,7);assert.ok(a.phases.every(v=>v>0));assert.ok(a.frames.every(v=>POSES[v]));assert.ok(a.next.every(i=>ATTACKS[i]));}
  assert.equal(GUARDS.length,10);assert.equal(STANCES.length,6);
});
test('every input direction, aerial, sprint, heavy, charge and counter route is reachable',()=>{
  const b='BALANCED';assert.equal(selectAttack(b,{}),0);assert.equal(selectAttack(b,{z:1}),2);assert.equal(selectAttack(b,{z:-1}),1);
  assert.equal(selectAttack(b,{x:1}),3);assert.equal(selectAttack(b,{x:-1}),4);assert.equal(selectAttack(b,{x:1,z:1}),5);assert.equal(selectAttack(b,{x:-1,z:1}),6);
  assert.equal(selectAttack(b,{x:1,z:-1}),7);assert.equal(selectAttack(b,{x:-1,z:-1}),8);assert.equal(selectAttack(b,{running:true}),9);
  assert.equal(selectAttack(b,{},true),10);assert.equal(selectAttack(b,{},false,true),11);assert.equal(selectAttack(b,{heavy:true}),14);assert.equal(selectAttack(b,{charged:true}),15);assert.equal(selectAttack(b,{},false,false,true),16);
});
test('all production-rig attacks move hips, knees, planted feet and blade without stretching arms or entering body capsules',()=>{
  const f=fighter();
  for(let index=0;index<ATTACKS.length;index++){
    f.reset(0,0,0);f.setStyle(ATTACKS[index].style);f.beginAttack(index);
    const startHip=f.bones.get('Hips')!.quaternion.clone(),startKnee=f.bones.get('LeftLeg')!.quaternion.clone(),startBlade=f.blade.b.clone();
    let hips=0,knees=0,sweep=0,grip=0,foot=0,torso=Infinity,steps=0;
    const lastFeet=[f.bonePos('LeftFoot'),f.bonePos('RightFoot')],locked=[false,false];
    for(let i=0;i<Math.ceil(attackDuration(index)/f.attackRate*120);i++){
      advance(f);hips=Math.max(hips,startHip.angleTo(f.bones.get('Hips')!.quaternion));knees=Math.max(knees,startKnee.angleTo(f.bones.get('LeftLeg')!.quaternion));sweep=Math.max(sweep,startBlade.distanceTo(f.blade.b));grip=Math.max(grip,f.gripError);
      for(let j=0;j<2;j++){const pos=f.bonePos(j?'RightFoot':'LeftFoot');if(f.footLocked[j]&&locked[j])foot=Math.max(foot,pos.distanceTo(lastFeet[j]));if(!f.footLocked[j])steps++;lastFeet[j].copy(pos);locked[j]=f.footLocked[j];}
      for(const box of f.hurtboxes)torso=Math.min(torso,closestSegments(f.blade,box.segment).distance-box.radius);
      for(const bone of f.bones.values()){assert.ok(bone.quaternion.toArray().every(Number.isFinite));assert.ok(Math.abs(bone.quaternion.length()-1)<.001);}
      assert.ok(Math.abs(f.blade.a.distanceTo(f.blade.b)-1.12)<.0001);
    }
    assert.ok(hips>.08,`hips ${index}`);assert.ok(knees>.08,`knees ${index}`);assert.ok(sweep>.35,`blade ${index}`);assert.ok(steps>0,`footwork ${index}`);
    assert.ok(grip<.002,`grip ${index}: ${grip}`);assert.ok(foot<.008,`planted slip ${index}: ${foot}`);assert.ok(torso>.025,`self collision ${index}: ${torso}`);
  }
});
test('root displacement is frame-rate independent at 30, 60 and 120 Hz',()=>{
  for(const index of [0,5,9,14,23]){
    const positions=[];for(const hz of [30,60,120]){const f=fighter();f.beginAttack(index);for(let t=0;t<2;t+=1/hz)advance(f,1/hz);positions.push(f.pos.clone());}
    assert.ok(positions[0].distanceTo(positions[2])<.00001);assert.ok(positions[1].distanceTo(positions[2])<.00001);
  }
});
test('style changes interpolate silhouette; charged input and feint respect stamina and state',()=>{
  const f=fighter(),q=f.sword.quaternion.clone();f.setStyle('POWER');f.pose(1/120);assert.ok(q.angleTo(f.sword.quaternion)<.2);
  f.startCharge();f.tick(.6);assert.equal(f.releaseCharge(),true);assert.equal(f.attackIndex,15);assert.equal(f.stamina,69);
  f.reset(0,0,0);f.attack();assert.equal(f.cancelAttack(),true);f.attack();f.tick(.4);assert.equal(f.cancelAttack(),false);
  f.reset(0,0,0);f.stamina=1;assert.equal(f.startCharge(),false);assert.equal(f.attack({heavy:true}),false);
});
test('combo buffers preserve current pose and accept a changed movement direction',()=>{
  const f=fighter();f.attack();while(f.time<.35)advance(f);f.attack({x:1});let previous=f.blade.b.clone(),transitionDistance=0;
  for(let i=0;i<100&&f.combo===0;i++){previous.copy(f.blade.b);advance(f);if(f.combo===1)transitionDistance=f.blade.b.distanceTo(previous);}
  assert.equal(f.combo,1);assert.equal(f.attackIndex,3);assert.ok(transitionDistance<.2);
});
test('curved wrist paths stay continuous at all attack phase boundaries',()=>{
  const before=createPose(),after=createPose();
  for(let index=0;index<ATTACKS.length;index++){
    let time=0;
    for(const duration of ATTACKS[index].phases){
      time+=duration;sampleAttack(before,index,time-1e-6,POSES.middle);sampleAttack(after,index,time+1e-6,POSES.middle);
      for(const key of ['hand','offhand'] as const){
        assert.ok(after[key].every(Number.isFinite));assert.ok(new Vector3(...before[key]).distanceTo(new Vector3(...after[key]))<.0001);
      }
    }
  }
});
test('starting and chaining attacks complete a raised step instead of snapping it to the floor',()=>{
  const f=fighter();f.velocity.z=3.25;
  for(let i=0;i<12;i++){f.tick(1/120);f.pos.addScaledVector(f.velocity,1/120);f.pose(1/120);}
  const side=f.footLocked[0]?'RightFoot':'LeftFoot',raised=f.bonePos(side);assert.ok(raised.y>.18);
  f.attack();advance(f);assert.ok(f.bonePos(side).y>.16);assert.equal(f.footLocked[side==='LeftFoot'?0:1],false);
  f.reset(0,0,0);f.useForce();let links=0,serial=f.attackSerial;
  for(let i=0;i<480&&f.state==='attack';i++){
    const feet=[f.bonePos('LeftFoot'),f.bonePos('RightFoot')];advance(f);
    if(f.attackSerial!==serial){for(let side=0;side<2;side++)assert.ok(f.bonePos(side?'RightFoot':'LeftFoot').distanceTo(feet[side])<.06);serial=f.attackSerial;links++;}
    assert.ok(f.footLocked.some(Boolean));assert.ok(Math.max(...f.footError)<.005);
  }
  assert.equal(links,2);
});
test('ten guards and six stances solve finite joints and keep the two-handed grip',()=>{
  const f=fighter();for(let i=0;i<10;i++){f.reset(0,0,0);f.guardOverride=i;f.guard(true);for(let j=0;j<80;j++)advance(f);assert.ok(f.gripError<.002,`guard ${i}`);}
  for(let i=0;i<6;i++){f.reset(0,0,0);f.stanceOverride=i;for(let j=0;j<80;j++)advance(f);assert.ok(f.blade.b.toArray().every(Number.isFinite));}
});
test('reaction follows incoming momentum and guard break lowers the centre of mass',()=>{
  const f=fighter();f.react(new Vector3(1,0,0),1,'right-shoulder');for(let i=0;i<12;i++)advance(f);assert.ok(f.poseState.chest[2]<0);
  f.reset(0,0,0);f.react(new Vector3(0,0,1),1,'legs',true);for(let i=0;i<12;i++)advance(f);assert.ok(f.model.position.y<-.3);assert.ok(f.staggerDuration>=1);
});

test('travel produces alternating full strides, stable support feet and a quiet stop in every direction',()=>{
  for(const [x,z] of [[0,3.25],[0,5.4],[0,-3.25],[3.25,0],[-3.25,0],[2.3,2.3],[-2.3,-2.3]]){
    const f=fighter();f.velocity.set(x,0,z);const direction=f.velocity.clone().normalize();
    const lastFeet=[f.bonePos('LeftFoot'),f.bonePos('RightFoot')],locked=[true,true],ranges=[[Infinity,-Infinity],[Infinity,-Infinity]],starts:number[]=[];
    let maxLift=0;
    for(let frame=0;frame<240;frame++){
      f.tick(1/120);f.pos.addScaledVector(f.velocity,1/120);f.pose(1/120);
      assert.ok(f.footLocked[0]||f.footLocked[1],'walking must have a support foot');
      for(let side=0;side<2;side++){
        const foot=f.bonePos(side?'RightFoot':'LeftFoot');
        if(locked[side]&&!f.footLocked[side])starts.push(side);
        if(locked[side]&&f.footLocked[side])assert.ok(foot.distanceTo(lastFeet[side])<.002,'support ankle slides');
        lastFeet[side].copy(foot);locked[side]=f.footLocked[side];
        const stride=foot.clone().sub(f.pos).dot(direction);ranges[side][0]=Math.min(ranges[side][0],stride);ranges[side][1]=Math.max(ranges[side][1],stride);maxLift=Math.max(maxLift,foot.y-f.pos.y);
        assert.ok(f.footError[side]<.002,'leg overextends');
      }
    }
    assert.ok(starts.length>=6&&starts.length<=13,'cadence must be steps, not tiny hops');
    for(let i=1;i<starts.length;i++)assert.notEqual(starts[i],starts[i-1],'feet must alternate');
    for(const range of ranges)assert.ok(range[1]-range[0]>.55,'foot must travel through a full stride');
    assert.ok(maxLift>.22,'swing foot must clear the ground');
    f.velocity.set(0,0,0);for(let i=0;i<150;i++)advance(f);
    const settled=f.footsteps;for(let i=0;i<120;i++)advance(f);assert.equal(f.footsteps,settled,'idle must not retrigger steps');
  }
});

test('attack lead foot plants through contact while hips and shoulders turn through the strike',()=>{
  for(const index of [0,3,4,9,14]){
    const f=fighter();f.beginAttack(index);const lead=POSES[f.spec.frames[3]].left[2]>POSES[f.spec.frames[3]].right[2]?0:1;
    let lift=0,plantedAtContact=false;const hips:Quaternion[]=[],chest:Quaternion[]=[];
    for(let frame=0;frame<attackDuration(index)*120;frame++){
      advance(f);lift=Math.max(lift,f.bonePos(lead?'RightFoot':'LeftFoot').y-f.pos.y);
      if(f.state==='attack'&&f.time>=f.spec.windup+f.spec.active*.2&&f.time<f.spec.windup+f.spec.active*.45)plantedAtContact=f.footLocked[lead];
      if(f.state==='attack'&&f.time>f.spec.phases[0]){hips.push(f.bones.get('Hips')!.getWorldQuaternion(new Quaternion()));chest.push(f.bones.get('Spine2')!.getWorldQuaternion(new Quaternion()));}
    }
    assert.ok(lift>.23,`visible entry step: ${index}`);assert.ok(plantedAtContact,`contact support: ${index}`);
    const span=(values:Quaternion[])=>Math.max(...values.map(q=>values[0].angleTo(q)));
    assert.ok(span(hips)>.42,`hip drive: ${index}`);assert.ok(span(chest)>.7,`torso follow-through: ${index}`);
  }
});

test('turning in place replants both feet without sliding the support foot or shuffling after settling',()=>{
  for(const yaw of [-Math.PI/2,-Math.PI/6,Math.PI/6,Math.PI/2]){
    const f=fighter(),sides=['LeftFoot','RightFoot'];
    const initial=sides.map(side=>f.bones.get(side)!.getWorldQuaternion(new Quaternion()));
    const positions=sides.map(side=>f.bonePos(side)),locked=[...f.footLocked];
    for(let frame=0;frame<240;frame++){
      f.root.rotation.y=yaw*Math.min(1,(frame+1)/90);advance(f);
      assert.ok(f.footLocked.some(Boolean),'turning needs a support foot');
      for(let side=0;side<2;side++){
        const point=f.bonePos(sides[side]);
        if(locked[side]&&f.footLocked[side])assert.ok(point.distanceTo(positions[side])<.002,'support foot slides');
        positions[side].copy(point);locked[side]=f.footLocked[side];
      }
      assert.ok(Math.max(...f.footError)<.002);
    }
    for(let side=0;side<2;side++){
      const expected=new Quaternion().setFromAxisAngle(new Vector3(0,1,0),yaw).multiply(initial[side]);
      assert.ok(expected.angleTo(f.bones.get(sides[side])!.getWorldQuaternion(new Quaternion()))<.35,'foot stayed facing the old direction');
    }
    const settled=f.footsteps;for(let frame=0;frame<120;frame++)advance(f);assert.equal(f.footsteps,settled);
  }
});

test('accelerating from rest and braking keeps the first support leg within reach',()=>{
  for(const speed of [3.25,5.4]){
    const f=fighter();let error=0;
    for(let i=0;i<300;i++){
      f.velocity.lerp(new Vector3(0,0,i<150?speed:0),1-Math.exp(-1/120*(i<150?11:16)));
      f.tick(1/120);f.pos.addScaledVector(f.velocity,1/120);f.pose(1/120);
      error=Math.max(error,...f.footError);
    }
    assert.ok(error<.002,`accelerating to ${speed}: ${error}`);
  }
});

test('moving attacks keep their support foot within reach throughout wind-up and recovery',()=>{
  const f=fighter();
  for(const character of CHARACTERS)for(let index=0;index<ATTACKS.length;index++)for(const [x,z] of [[0,1],[1,0],[0,-1],[-1,0]]){
    if(character.id!=='asterion'&&index!==15&&index!==23)continue;
    f.setCharacter(character);
    f.reset(0,0,0);f.setStyle(ATTACKS[index].style);f.velocity.set(x*3.25,0,z*3.25);f.beginAttack(index);
    for(let i=0;i<(attackDuration(index)/f.attackRate+.5)*120;i++){
      f.tick(1/120);const speed=f.state==='attack'?f.attackMoveSpeed*f.mobility:3.25;
      f.velocity.lerp(new Vector3(x*speed,0,z*speed),1-Math.exp(-11/120));f.pos.add(f.rootDelta).addScaledVector(f.velocity,1/120);f.pose(1/120);
      assert.ok(f.footLocked.some(Boolean));assert.ok(Math.max(...f.footError)<.002,`${character.id} moving attack ${index} direction ${x},${z}: ${f.footError}`);
    }
  }
});
test('jump gathers the legs on ascent, extends them before landing and settles back to guard height',()=>{
  const f=fighter();f.grounded=false;f.pos.y=1;f.vertical=5;
  for(let i=0;i<30;i++)f.pose(1/120);const gathered=f.bonePos('LeftFoot').y-f.pos.y;
  assert.ok(f.footLocked.every(v=>!v));f.vertical=-5;
  for(let i=0;i<30;i++)f.pose(1/120);assert.ok(gathered-(f.bonePos('LeftFoot').y-f.pos.y)>.12);
  f.pos.y=.02;f.grounded=true;f.vertical=0;let lowest=Infinity;
  for(let i=0;i<60;i++){advance(f);lowest=Math.min(lowest,f.model.position.y);assert.ok(Math.max(...f.footError)<.002);}
  assert.ok(f.model.position.y-lowest>.05,'landing must absorb weight then recover');assert.ok(f.footLocked.every(Boolean));
});
