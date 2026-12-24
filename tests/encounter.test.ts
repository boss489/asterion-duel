import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import * as T from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import {Fighter,FORCE_COST} from '../src/fighter.ts';
import {CHARACTERS} from '../src/characters.ts';
import {TacticalAI} from '../src/ai.ts';
import {resolveStrike} from '../src/combat.ts';
import {Effects} from '../src/effects.ts';
import {Sound} from '../src/audio.ts';
import {loadRig} from './rig-fixture.ts';
await RAPIER.init();const rig=await loadRig();

// Run the entry point's actual encounter functions; only DOM and WebGL are omitted.
const source=readFileSync(new URL('../src/main.ts',import.meta.url),'utf8'),ast=ts.createSourceFile('main.ts',source,ts.ScriptTarget.Latest,true);
const names=['selectedCharacter','selectTarget','nextTarget','say','reset','showOverlay','finish','moveDirection','attackInput','action','ai','collision','step','hud'];
const extracted:string[]=[];
function visit(node:ts.Node){
  if(ts.isFunctionDeclaration(node)&&node.name&&names.includes(node.name.text))extracted.push(node.getText(ast));
  if(ts.isVariableStatement(node)&&node.declarationList.declarations.some(d=>ts.isIdentifier(d.name)&&['bodies','livingEnemies','angle','FIXED'].includes(d.name.text)))extracted.push(node.getText(ast));
  ts.forEachChild(node,visit);
}visit(ast);
function encounter(){
  const scene=new T.Scene(),fighters=[new Fighter(rig,false,scene),...Array.from({length:3},()=>new Fighter(rig,true,scene))];
  let seed=123;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const code=`
    const world=new RAPIER.World({x:0,y:-20,z:0});world.timestep=1/120;
    world.createCollider(RAPIER.ColliderDesc.cuboid(15,.3,15).setTranslation(0,-.3,0));
    for(const [x,z,hx,hz] of [[15.3,0,.3,15],[-15.3,0,.3,15],[0,15.3,15,.3],[0,-15.3,15,.3]])world.createCollider(RAPIER.ColliderDesc.cuboid(hx,6,hz).setTranslation(x,6,z));
    const player=fighters[0],enemies=fighters.slice(1),enemy=enemies[0];let target=enemy;
    enemies.forEach(f=>f.opponent=player);player.opponent=enemy;
    const camera=new T.PerspectiveCamera(),keys=new Set(),innerWidth=1440,innerHeight=900;
    let playing=true,finished=false,locked=true,aiEnabled=false,mouseGuard=false,mouseAttack=false,yaw=0,pitch=0,time=0,hitStop=0,shake=0,damageFlash=0,slowTime=0,accumulator=0,messageTime=0;
    const elements=new Map();
    const $=id=>{if(!elements.has(id))elements.set(id,{style:{},classList:{add(){},remove(){},toggle(){}},setAttribute(){},querySelector:selector=>$(id+selector)});return elements.get(id);};
    const document={body:$('body'),querySelector:$,exitPointerLock(){}},button=$('start'),threats=enemies.map((_,i)=>$('threat'+i));
    const characterSelect={value:'bastion'},rivalSelect={value:'iris'},encounterSelect={value:'3'};
    ${extracted.join('\n')}
    reset();
    return {player,enemies,fighters,world,bodies,stats,step,reset,action,hud,keys,characterSelect,rivalSelect,encounterSelect,get target(){return target;},get finished(){return finished;},get title(){return $('.subtitle').textContent;},enableAI:()=>aiEnabled=true,setGuard:value=>mouseGuard=value,elements};
  `;
  return new Function('T','RAPIER','CHARACTERS','FORCE_COST','resolveStrike','effects','sound','fighters','tactics',ts.transpileModule(code,{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText)(T,RAPIER,CHARACTERS,FORCE_COST,resolveStrike,new Effects(scene,4),new Sound(),fighters,Array.from({length:3},()=>new TacticalAI(random)));
}

test('actual reset configures 1v1, 1v2 and 1v3 with correct health, physics and HUD',()=>{
  const g=encounter();
  for(const count of [3,1,2,3])for(const character of CHARACTERS){
    g.encounterSelect.value=String(count);g.characterSelect.value=character.id;g.reset();
    assert.equal(g.player.hp,character.health);assert.equal(g.player.style,character.style);
    assert.equal(g.enemies.filter((f:Fighter)=>f.enabled).length,count);
    assert.deepEqual(g.bodies.map((b:any)=>b.body.isEnabled()),[true,true,count>1,count>2]);
    assert.equal(g.elements.get('hp').style.width,'100%');assert.equal(g.elements.get('enemy-count').textContent,`남은 적 ${count} / ${count}`);
    assert.equal(new Set(g.enemies.filter((f:Fighter)=>f.enabled).map((f:Fighter)=>f.character.id)).size,count);
  }
  g.world.free();
});

test('actual targeting skips defeated enemies and victory waits for the entire squad',()=>{
  const g=encounter();g.action('KeyT');assert.equal(g.target,g.enemies[1]);g.enemies[1].hp=0;g.enemies[1].die();
  for(let i=0;i<190;i++)g.step(1/120);
  assert.equal(g.finished,false);assert.notEqual(g.target.state,'dead');assert.equal(g.bodies[2].body.isEnabled(),false);
  for(let i=0;i<5;i++){g.action('KeyT');assert.notEqual(g.target.state,'dead');}
  g.enemies.forEach((f:Fighter)=>{f.hp=0;f.die();});for(let i=0;i<190;i++)g.step(1/120);
  assert.equal(g.finished,true);assert.match(g.title,/전원 제압/);
  g.reset();assert.equal(g.finished,false);assert.ok(g.enemies.every((f:Fighter)=>f.hp===f.maxHp));assert.ok(g.bodies.every((b:any)=>b.body.isEnabled()));
  g.player.hp=0;g.player.die();for(let i=0;i<190;i++)g.step(1/120);assert.equal(g.finished,true);assert.match(g.title,/쓰러짐/);g.world.free();
});

test('30 seconds of actual 1v3 simulation produces attacks without friendly fire or overlapping bodies',()=>{
  const g=encounter();g.enableAI();let maxAttackers=0,minSpacing=100;
  for(let i=0;i<3600;i++){
    g.player.hp=10000;g.step(1/120);maxAttackers=Math.max(maxAttackers,g.enemies.filter((f:Fighter)=>f.state==='attack').length);
    for(let a=0;a<3;a++)for(let b=a+1;b<3;b++)minSpacing=Math.min(minSpacing,g.enemies[a].pos.distanceTo(g.enemies[b].pos));
  }
  assert.ok(maxAttackers<=2);assert.ok(g.stats.enemyHits>0);
  for(const f of g.enemies){assert.ok(f.attackSerial>0,f.character.id);assert.equal(f.hp,f.maxHp);assert.ok(f.pos.toArray().every(Number.isFinite));assert.ok(Math.abs(f.pos.x)<15&&Math.abs(f.pos.z)<15);}
  assert.ok(minSpacing>.55,String(minSpacing));g.world.free();
});

test('held guard follows a three-strike chain with actual movement and knockback',()=>{
  const g=encounter();g.characterSelect.value=g.rivalSelect.value='asterion';g.encounterSelect.value='1';g.reset();
  const enemy=g.enemies[0];g.player.reset(0,0,0);enemy.reset(0,1.65,Math.PI);
  for(let i=0;i<2;i++){const f=g.fighters[i];g.bodies[i].body.setTranslation({x:f.pos.x,y:.94,z:f.pos.z},true);g.bodies[i].body.setNextKinematicTranslation({x:f.pos.x,y:.94,z:f.pos.z});}
  g.world.step();g.setGuard(true);g.player.guard(true);g.player.guardTime=1;enemy.beginAttack(0);
  for(let i=0;i<480;i++){
    if(enemy.state==='attack'&&enemy.time>.1&&enemy.combo<2)enemy.attack();g.step(1/120);
    assert.equal(g.player.hp,100,`frame ${i}, attack ${enemy.attackIndex}, time ${enemy.time}, blade ${JSON.stringify(enemy.blade)}, guard ${JSON.stringify(g.player.blade)}`);
  }
  assert.equal(g.stats.blocks+g.stats.deflects,3);assert.equal(enemy.attackSerial,3);g.world.free();
});
test('actual movement keeps light slashes mobile, heavy slashes planted, and brakes after release',()=>{
  const g=encounter();g.characterSelect.value='asterion';g.encounterSelect.value='1';const distances=[];
  for(const index of [0,14]){
    g.reset();const start=g.player.pos.clone();g.player.beginAttack(index);g.keys.add('KeyD');
    for(let i=0;i<40;i++)g.step(1/120);
    distances.push(g.player.pos.x-start.x);assert.equal(g.player.state,'attack');
    g.keys.clear();for(let i=0;i<120;i++)g.step(1/120);
    assert.ok(g.player.velocity.length()<.001);assert.ok(Math.max(...g.player.footError)<.002);
  }
  assert.ok(distances[0]>.3);assert.ok(distances[0]>distances[1]*2);g.world.free();
});
test('precision evades use actual movement and keep each character rig grounded',()=>{
  const g=encounter();g.rivalSelect.value='asterion';g.encounterSelect.value='1';
  for(const character of CHARACTERS){
    g.characterSelect.value=character.id;g.reset();const enemy=g.enemies[0];g.player.reset(0,0,0);enemy.reset(0,1.65,Math.PI);
    for(let i=0;i<2;i++){const f=g.fighters[i],p={x:f.pos.x,y:.94,z:f.pos.z};g.bodies[i].body.setTranslation(p,true);g.bodies[i].body.setNextKinematicTranslation(p);}
    g.world.step();enemy.beginAttack(0);let pressed=false;
    for(let i=0;i<180;i++){
      if(!pressed&&enemy.time>=enemy.spec.windup-.07){g.setGuard(true);pressed=true;}g.step(1/120);
      assert.equal(g.player.hp,character.health,character.id);assert.ok(Math.max(...g.player.footError)<.002,character.id);assert.ok(g.player.gripError<.003,character.id);
      if(g.stats.parries>0){assert.notEqual(enemy.state,'stagger');assert.equal(enemy.blockRecovery,0);}
    }
    assert.equal(g.stats.parries,1,character.id);assert.ok(g.player.pos.length()>.2,character.id);
  }
  g.world.free();
});

test('a precision step respects a wall and cannot turn a blocked retreat into invulnerability',()=>{
  const g=encounter();g.characterSelect.value=g.rivalSelect.value='asterion';g.encounterSelect.value='1';g.reset();
  const enemy=g.enemies[0];g.player.reset(0,0,0);enemy.reset(0,1.65,Math.PI);
  for(let i=0;i<2;i++){const f=g.fighters[i],p={x:f.pos.x,y:.94,z:f.pos.z};g.bodies[i].body.setTranslation(p,true);g.bodies[i].body.setNextKinematicTranslation(p);}
  g.world.createCollider(RAPIER.ColliderDesc.cuboid(3,2,.10).setTranslation(0,1,-.45));g.world.step();enemy.beginAttack(0);let pressed=false;
  for(let i=0;i<120;i++){
    if(!pressed&&enemy.time>=enemy.spec.windup-.07){g.setGuard(true);pressed=true;}g.step(1/120);
    assert.ok(g.player.pos.z>-.08,`wall penetration: ${g.player.pos.z}`);
  }
  assert.equal(g.player.hp,81);assert.equal(g.stats.enemyHits,1);assert.equal(g.stats.parries,0);g.world.free();
});

test('AI follows a real guard break with one quick hit and leaves time to act again',()=>{
  const g=encounter();g.characterSelect.value=g.rivalSelect.value='asterion';g.encounterSelect.value='1';g.reset();
  const enemy=g.enemies[0];g.player.reset(0,0,0);enemy.reset(0,1.65,Math.PI);
  for(let i=0;i<2;i++){const f=g.fighters[i],p={x:f.pos.x,y:.94,z:f.pos.z};g.bodies[i].body.setTranslation(p,true);g.bodies[i].body.setNextKinematicTranslation(p);}
  g.world.step();g.setGuard(true);g.player.guard(true);g.player.guardTime=1;g.player.posture=85;enemy.beginAttack(0);enemy.decision=99;g.enableAI();
  let brokenAt=-1,hitAt=-1,acted=false;
  for(let i=0;i<360;i++){
    g.step(1/120);if(g.player.guardBroken&&brokenAt<0)brokenAt=i;
    if(g.stats.enemyHits>0&&hitAt<0){hitAt=i;assert.equal(enemy.attackIndex,12);assert.ok((hitAt-brokenAt)/120<.6,JSON.stringify({hitAt,brokenAt,serial:enemy.attackSerial,enemy:enemy.pos.toArray(),player:g.player.pos.toArray()}));}
    if(hitAt>=0&&(g.player.state==='idle'||g.player.state==='guard')){
      assert.ok(g.player.stamina>=24);g.setGuard(false);acted=g.player.dodge(new T.Vector3(1,0,0));break;
    }
  }
  assert.ok(brokenAt>=0);assert.ok(hitAt>0);assert.equal(g.stats.enemyHits,1);assert.ok(acted);g.world.free();
});

test('all four characters take damage under sustained guard pressure and the HUD warns before breaking',()=>{
  const g=encounter();g.encounterSelect.value='1';g.rivalSelect.value='asterion';
  for(const character of CHARACTERS){
    g.characterSelect.value=character.id;g.reset();g.setGuard(true);g.enableAI();let warned=false;
    for(let i=0;i<5400&&g.player.state!=='dead';i++){
      g.step(1/120);
      if(g.player.posture>=70&&!g.player.guardBroken){g.hud();assert.match(g.elements.get('balance-status').textContent,/위험/);warned=true;}
    }
    assert.ok(warned,character.id);assert.ok(g.stats.guardBreaks>0,character.id);assert.ok(g.stats.enemyHits>0,character.id);assert.ok(g.player.hp<g.player.maxHp,character.id);
  }
  g.world.free();
});
