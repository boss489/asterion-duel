import './style.css';
import * as T from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SSAOPass } from 'three/addons/postprocessing/SSAOPass.js';
import { buildHangar,addPhysicsShell } from './environment';
import { Fighter,FORCE_COST } from './fighter';
import { ATTACKS,STYLES,STANCES,GUARDS,type Style,type AttackInput } from './moves';
import {CHARACTERS} from './characters';
import {CombatDebug} from './debug';
import {TacticalAI} from './ai';
import { resolveStrike } from './combat';
import { constrainCamera } from './camera';
import { Sound } from './audio';
import { Effects } from './effects';

const $=(id:string)=>document.getElementById(id)!;
const canvas=$('game') as HTMLCanvasElement,button=$('start') as HTMLButtonElement;
const characterSelect=$('character') as HTMLSelectElement,rivalSelect=$('rival') as HTMLSelectElement,encounterSelect=$('encounter') as HTMLSelectElement;
for(const select of [characterSelect,rivalSelect])select.innerHTML=CHARACTERS.map(c=>`<option value="${c.id}">${c.name} · ${c.weapon}</option>`).join('');
function selectedCharacter(select:HTMLSelectElement){return CHARACTERS.find(c=>c.id===select.value)||CHARACTERS[0];}
function describeSetup(){
  const c=selectedCharacter(characterSelect);
  $('character-trait').textContent=c.appearance+' · '+c.trait;
  $('character-stats').textContent=`체력 ${c.health} · 검 길이 ${c.bladeLength.toFixed(2)} m · 기본 속도 ${Math.round(c.speed*STYLES[c.style].speed*100)}% · 피해 ${Math.round(c.damage*STYLES[c.style].damage*100)}%`;
}
describeSetup();
const scene=new T.Scene(),camera=new T.PerspectiveCamera(56,innerWidth/innerHeight,.12,180);
const renderer=new T.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.setSize(innerWidth,innerHeight);
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
const composer=new EffectComposer(renderer);composer.addPass(new RenderPass(scene,camera));
const ao=new SSAOPass(scene,camera,innerWidth,innerHeight,8);ao.kernelRadius=.35;ao.minDistance=.001;ao.maxDistance=.12;composer.addPass(ao);
const bloom=new UnrealBloomPass(new T.Vector2(innerWidth,innerHeight),.25,.35,1.5);composer.addPass(bloom);composer.addPass(new OutputPass());
const sound=new Sound(),keys=new Set<string>();let mouseGuard=false,mouseAttack=false,locked=true,playing=false,started=false,finished=false,aiEnabled=true;
let yaw=0,pitch=.15,hitStop=0,shake=0,messageTime=0,damageFlash=0,accumulator=0,last=performance.now(),time=0,frames=0,frameSeconds=0,averageFps=0,slowTime=0;
const FIXED=1/120,stats={hits:0,enemyHits:0,blocks:0,parries:0,counters:0,guardBreaks:0,clashes:0,wallHits:0,dodges:0,swings:0,steps:0,binds:0,deflects:0,forceUses:0};
document.body.classList.add('menu');

async function boot(){
  const [hangar,gltf]=await Promise.all([buildHangar(scene,renderer),new GLTFLoader().loadAsync(import.meta.env.BASE_URL+'assets/roster.glb'),RAPIER.init()]);
  $('loading').textContent='조명과 전투 시스템 준비 중';
  const world=new RAPIER.World({x:0,y:-20,z:0});world.timestep=FIXED;addPhysicsShell(RAPIER,world,hangar.obstacles);
  const player=new Fighter(gltf,false,scene),enemies=Array.from({length:3},()=>new Fighter(gltf,true,scene)),enemy=enemies[0],fighters=[player,...enemies],effects=new Effects(scene,fighters.length);
  let target=enemy;
  player.opponent=target;enemies.forEach(f=>f.opponent=player);
  const threats=enemies.map(()=>{const item=document.createElement('div');item.className='threat';item.innerHTML='<span></span><small></small><div class="bar enemy"><i></i></div>';$('squad').append(item);return item;});
  const livingEnemies=()=>enemies.filter(f=>f.enabled&&f.state!=='dead');
  function selectTarget(next:Fighter){target=next;player.opponent=next;}
  function nextTarget(){const alive=livingEnemies();if(alive.length){selectTarget(alive[(alive.indexOf(target)+1)%alive.length]);locked=true;say('대상 · '+target.character.name,.8);}}
  let debug:CombatDebug|undefined;
  const bodies=fighters.map(f=>{
    const body=world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(f.pos.x,.95,f.pos.z));
    const collider=world.createCollider(RAPIER.ColliderDesc.capsule(.57,.32).setFriction(0),body);
    const controller=world.createCharacterController(.025);controller.enableAutostep(.24,.15,true);controller.enableSnapToGround(.2);controller.setMaxSlopeClimbAngle(Math.PI/4);controller.setMinSlopeSlideAngle(Math.PI/3);
    return {body,collider,controller};
  });
  function say(text:string,duration=1.1){$('message').textContent=text;messageTime=duration;}
  function reset(){
    player.setCharacter(selectedCharacter(characterSelect));player.reset(0,4.7,Math.PI);
    const count=Number(encounterSelect.value),leader=selectedCharacter(rivalSelect),lineup=[leader,...CHARACTERS.filter(c=>c!==leader)];
    enemies.forEach((f,i)=>{
      f.enabled=i<count;f.root.visible=f.enabled;f.setCharacter(lineup[i]);f.reset(i===0?0:i===1?-3:3,i===0?-.4:.7,0);
      f.cooldown=1.2+i*.45;f.strafe=i===1?-1:1;tactics[i].reset();
    });
    selectTarget(enemy);player.root.visible=true;
    fighters.forEach((f,i)=>{bodies[i].body.setEnabled(f.enabled);bodies[i].body.setTranslation({x:f.pos.x,y:.94,z:f.pos.z},true);bodies[i].body.setNextKinematicTranslation({x:f.pos.x,y:.94,z:f.pos.z});});world.step();
    effects.clear();keys.clear();mouseGuard=mouseAttack=false;hitStop=shake=damageFlash=slowTime=0;finished=false;locked=true;yaw=0;pitch=.15;time=0;accumulator=0;messageTime=0;
    for(const key of Object.keys(stats) as (keyof typeof stats)[])stats[key]=0;
    camera.position.set(2.8,2.7,9.5);camera.lookAt(0,1.1,-.5);hud();
  }
  function showOverlay(title:string,description:string,label:string){
    $('overlay').style.display='flex';document.body.classList.add('menu');document.body.classList.remove('playing');
    document.querySelector('.subtitle')!.textContent=title;document.querySelector('.description')!.textContent=description;button.innerHTML=label+' <span>↗</span>';
    $('loading').textContent='편성을 바꾸면 새 전투로 시작합니다. · R 현재 편성 재시작';
  }
  function pause(){
    if(!playing)return;playing=false;keys.clear();mouseGuard=mouseAttack=false;player.guard(false);if(player.state==='charge'){player.state='idle';player.charge=0;}sound.pause();document.exitPointerLock();
    if(!finished)showOverlay('잠시 멈춘 궤도','충돌 직전에 방어하면 패링. 연속 클릭으로 최대 5회 연격.','전투 계속');
  }
  async function start(){
    if(finished)reset();
    await sound.start();playing=true;started=true;button.blur();last=performance.now();accumulator=0;
    $('overlay').style.display='none';document.body.classList.remove('menu');document.body.classList.add('playing');
    try{await canvas.requestPointerLock();}catch{say('시점 잠금은 화면을 한 번 더 클릭하세요',3);}
  }
  function finish(){
    finished=true;playing=false;keys.clear();mouseGuard=false;document.exitPointerLock();
    showOverlay(player.hp>0?'전투 종료 · 전원 제압':'전투 종료 · 쓰러짐',player.hp>0?'모든 상대를 제압했습니다. 다른 요원과 편성으로 도전해 보세요.':'T로 대상을 바꾸고, 방어와 회피로 포위를 벗어나세요.','다시 맞붙기');
  }
  const angle=(a:number,b:number)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
  function moveDirection(){
    const x=Number(keys.has('KeyD'))-Number(keys.has('KeyA')),z=Number(keys.has('KeyS'))-Number(keys.has('KeyW'));
    return new T.Vector3(x*Math.cos(yaw)+z*Math.sin(yaw),0,-x*Math.sin(yaw)+z*Math.cos(yaw)).normalize();
  }
  function attackInput():AttackInput {
    const direction=moveDirection().applyAxisAngle(T.Object3D.DEFAULT_UP,-player.root.rotation.y);
    return {x:direction.x,z:direction.z,running:keys.has('ShiftLeft')||keys.has('ShiftRight')};
  }
  function action(code:string){
    if(!playing)return;
    if(code==='attack'){if(player.attack(attackInput()))stats.swings++;}
    if(code==='KeyE'){if(player.attack({...attackInput(),heavy:true}))stats.swings++;}
    if(code==='KeyF'){
      if(player.useForce()){stats.forceUses++;stats.swings++;sound.play('force',player.pos);say('섬광 연참 · 포스 −'+FORCE_COST,1.5);}
      else say(player.force<FORCE_COST?'포스 부족 · '+FORCE_COST+' 필요':!player.grounded?'착지 후 사용하세요':'동작이 끝나면 사용할 수 있습니다');
    }
    if(code==='KeyC'){const styles:Style[]=['SPEED','BALANCED','POWER'];player.setStyle(styles[(styles.indexOf(player.style)+1)%3]);say(player.style,.8);}
    if(code==='KeyQ'){
      const dir=moveDirection();if(dir.lengthSq()<.1)dir.set(Math.sin(yaw),0,Math.cos(yaw));
      if(player.dodge(dir)){stats.dodges++;sound.play('dodge',player.pos);}
    }
    if(code==='Space'&&player.grounded&&player.state!=='dead'&&player.state!=='stagger'&&player.state!=='dodge'){player.vertical=6.5;player.grounded=false;sound.play('dodge',player.pos,.5);}
    if(code==='Tab'){locked=!locked;say(locked?'대상 고정':'자유 시점',.7);}
    if(code==='KeyT')nextTarget();
  }
  button.onclick=()=>void start();
  for(const select of [characterSelect,rivalSelect,encounterSelect])select.onchange=()=>{
    describeSetup();started=false;
    if(debug){debug.preview=debug.paused=debug.freeCamera=false;}
    aiEnabled=true;reset();showOverlay('출격 편성','무기와 특성을 선택하고, 격납고에서 전투를 시작하세요.','격납고 진입');
  };
  window.addEventListener('keydown',e=>{
    if(!playing&&(e.target as HTMLElement).closest('select,button')&&e.code!=='Escape')return;
    if(playing&&['Space','Tab','KeyQ','KeyR'].includes(e.code))e.preventDefault();
    if(e.code==='Escape'){pause();return;}
    if(e.code==='KeyR'&&started){if(!e.repeat){reset();void start();}return;}
    keys.add(e.code);if(!e.repeat)action(e.code);
  });
  window.addEventListener('keyup',e=>keys.delete(e.code));
  canvas.addEventListener('mousedown',e=>{if(!playing||debug?.freeCamera)return;if(document.pointerLockElement!==canvas)void canvas.requestPointerLock()?.catch(()=>{});if(e.button===0){mouseAttack=true;if(player.state==='attack'||player.riposte>0)action('attack');else player.startCharge();}if(e.button===2)mouseGuard=true;});
  window.addEventListener('mouseup',e=>{if(e.button===0&&mouseAttack){mouseAttack=false;if(player.releaseCharge(attackInput()))stats.swings++;}if(e.button===2){mouseGuard=false;player.guard(false);}});
  canvas.addEventListener('contextmenu',e=>e.preventDefault());
  window.addEventListener('mousemove',e=>{if(playing&&document.pointerLockElement===canvas){yaw-=e.movementX*.0022;pitch=T.MathUtils.clamp(pitch+e.movementY*.0018,-.28,.8);}});
  document.addEventListener('pointerlockchange',()=>{if(!document.pointerLockElement&&playing)pause();});
  window.addEventListener('blur',pause);document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});

  const tactics=enemies.map(()=>new TacticalAI());
  function ai(dt:number){
    if(!aiEnabled)return;
    const alive=livingEnemies();let slots=2-alive.filter(f=>f.state==='attack').length;
    for(const f of [...alive].sort((a,b)=>a.pos.distanceToSquared(player.pos)-b.pos.distanceToSquared(player.pos))){
      const attacking=f.state==='attack';tactics[enemies.indexOf(f)].update(f,player,dt,alive,slots>0);
      if(!attacking&&f.state==='attack')slots--;
    }
  }
  function collision(attacker:Fighter,defender:Fighter){
    const impact=resolveStrike(attacker,defender,world);if(!impact)return;
    const {kind,point,direction}=impact;
    if(impact.guardBroken)stats.guardBreaks++;
    if(impact.counter)stats.counters++;
    if(kind==='evade'){stats.parries++;slowTime=.16;say('간 파 회 피');}
    if(kind==='bind'){stats.binds++;say('검 맞대기',.45);}
    if(kind==='deflect'){stats.deflects++;say('흘려내기',.45);}
    if(kind==='block'){stats.blocks++;say(impact.guardBroken?'균형 붕괴':'방 어',.65);}
    if(kind==='clash'){stats.clashes++;say('검 격 충 돌',.65);}
    if(kind==='wall')stats.wallHits++;
    if(kind==='hit'){
      if(attacker===player)stats.hits++;else{stats.enemyHits++;damageFlash=.45;}
      say(attacker===player?(impact.counter?'반격 · 균형 회복':impact.guardBroken?'상대 균형 붕괴':impact.heavy?'연 격 적 중':'검 격 적 중'):'피 격',.65);
    }
    if(kind!=='evade')effects.burst(point,kind==='block'||kind==='bind'||kind==='deflect'?'clash':kind,direction);
    sound.play(kind==='evade'?'dodge':kind==='wall'||kind==='block'||kind==='bind'||kind==='deflect'?'clash':kind,point,impact.strength);
    hitStop=kind==='evade'?0:kind==='block'||kind==='deflect'?.018:kind==='bind'?.025:kind==='hit'&&attacker.spec.id==='riposte'?.075:Math.min(.065,.024+impact.strength*.027);shake=kind==='evade'?.005:Math.min(.045,.018+impact.strength*.018);
  }
  function step(dt:number){
    time+=dt;stats.steps++;for(const f of fighters)if(f.enabled)f.tick(dt);
    if(target.state==='dead'||!target.enabled){const next=livingEnemies().sort((a,b)=>a.pos.distanceToSquared(player.pos)-b.pos.distanceToSquared(player.pos))[0];if(next)selectTarget(next);}
    player.guard(mouseGuard);if(player.queued)player.setInput(attackInput());
    const direction=moveDirection();const speed=(player.state==='guard'?1.2:player.state==='attack'?player.attackMoveSpeed:player.state==='charge'?.65:keys.has('ShiftLeft')||keys.has('ShiftRight')?5.4:3.25)*player.mobility;
    const canMove=!['dead','stagger','bind'].includes(player.state);player.velocity.lerp(direction.multiplyScalar(canMove?speed:0),1-Math.exp(-dt*(direction.lengthSq()?11:16)));
    if(!['dead','stagger','bind'].includes(player.state)){
      let look=locked&&target.state!=='dead'?target.pos.clone().sub(player.pos):player.velocity.clone();
      if(look.lengthSq()>.02){let target=Math.atan2(look.x,look.z);if(player.state==='attack'&&player.time>=player.spec.windup){const limit=player.spec.heavy?.22:.58;target=player.attackFacing+T.MathUtils.clamp(angle(player.attackFacing,target),-limit,limit);}player.root.rotation.y+=angle(player.root.rotation.y,target)*Math.min(1,dt*(player.state==='attack'?8:13));}
    }
    ai(dt);
    fighters.forEach((f,i)=>{
      const {body,collider,controller}=bodies[i];body.setEnabled(f.enabled&&f.state!=='dead');if(!f.enabled||f.state==='dead')return;const v=f.velocity.clone().add(f.knockback);
      if(f.state==='dodge'&&f.time<.36)v.copy(f.dodgeDir).multiplyScalar(7.4*(1-f.time*.8)*f.character.mobility);
      v.addScaledVector(f.rootDelta,1/dt);
      f.vertical-=20*dt;v.y=f.vertical;const groundedBefore=f.grounded;
      controller.computeColliderMovement(collider,{x:v.x*dt,y:v.y*dt,z:v.z*dt});const movement=controller.computedMovement();
      const old=body.translation();body.setNextKinematicTranslation({x:old.x+movement.x,y:old.y+movement.y,z:old.z+movement.z});f.grounded=controller.computedGrounded();
      if(f.grounded){if(!groundedBefore&&f.vertical<-2){sound.play('land',f.pos,.65);if(f===player)shake=Math.max(shake,.015);}f.vertical=-.3;}
    });
    world.step();fighters.forEach((f,i)=>{if(!f.enabled)return;const p=bodies[i].body.translation();f.pos.set(p.x,p.y-.91,p.z);f.animationLOD=f.pos.distanceToSquared(camera.position)>22*22;});
    // Guards aim at this frame's attacking blade, including when the player is defending.
    for(const guarding of [false,true])for(const f of fighters)if(f.enabled&&(f.state==='guard')===guarding){const steps=f.footsteps;f.pose(dt);if(f.footsteps>steps)sound.play('step',f.pos,f.state==='attack'&&f.spec.heavy?.9:.6);}
    for(const f of fighters)if(f.enabled&&f.state==='attack'&&f.time>=f.spec.windup&&f.time-dt*f.attackRate<f.spec.windup){const speed=f.blade.b.distanceTo(f.previous.b)/dt;sound.play('swing',f.blade.a,T.MathUtils.clamp(speed/8,.6,1.3));}
    for(const f of enemies)if(f.enabled){collision(player,f);collision(f,player);}
    if(!finished&&((player.state==='dead'&&player.time>1.5)||enemies.every(f=>!f.enabled||(f.state==='dead'&&f.time>1.5))))finish();
  }
  const camTarget=new T.Vector3(),cameraGoal=new T.Vector3(),lookTarget=new T.Vector3(),framingSize=new T.Vector3(),framingCenter=new T.Vector3(),framing=new T.Box3();
  function updateCamera(dt:number){
    if(debug?.freeCamera)return;
    if(!started){cameraGoal.set(5.9,3.2,9.4);camTarget.set(0,1.1,.7);camera.position.lerp(cameraGoal,1-Math.exp(-dt*2));camera.lookAt(camTarget);return;}
    if(locked&&target.hp>0){const want=Math.atan2(player.pos.x-target.pos.x,player.pos.z-target.pos.z);yaw+=angle(yaw,want)*Math.min(1,dt*2.6);}
    framing.makeEmpty().expandByPoint(player.pos);for(const f of fighters)if(f.enemy&&f.enabled&&f.hp>0)framing.expandByPoint(f.pos);
    const separation=framing.getSize(framingSize).length(),engaged=locked&&target.hp>0;
    camTarget.copy(player.pos);if(engaged)camTarget.lerp(framing.getCenter(framingCenter),.52);camTarget.y+=1.18;
    const distance=engaged?T.MathUtils.clamp(4.25+separation*(livingEnemies().length>1?.45:.25),4.7,9.3):4.6;
    cameraGoal.set(Math.sin(yaw)*distance+Math.cos(yaw)*.75,.9+Math.sin(pitch)*3.1,Math.cos(yaw)*distance-Math.sin(yaw)*.75).add(camTarget);
    const hit=constrainCamera(world,camTarget,cameraGoal);
    camera.position.lerp(cameraGoal,1-Math.exp(-dt*(hit?35:8)));
    constrainCamera(world,camTarget,camera.position);
    lookTarget.copy(camTarget).add(new T.Vector3(-Math.sin(yaw)*1.8,-.15-Math.sin(pitch)*1.5,-Math.cos(yaw)*1.8));
    if(player.state==='attack')lookTarget.addScaledVector(framingSize.subVectors(player.blade.b,player.pos).setY(0),.035);
    if(shake>.001){lookTarget.x+=Math.sin(time*119)*shake;lookTarget.y+=Math.cos(time*137)*shake;}
    camera.lookAt(lookTarget);camera.fov=T.MathUtils.damp(camera.fov,56+Math.min(2,player.velocity.length()*.4)+(player.state==='attack'&&player.spec.heavy?1.8:0),5,dt);camera.updateProjectionMatrix();
    sound.listener(camera.position,camera.getWorldDirection(new T.Vector3()));
  }
  function hud(){
    $('hp').style.width=player.hp/player.maxHp*100+'%';$('hp-text').textContent=player.hp+' / '+player.maxHp;$('style-name').textContent=player.style;$('stamina').style.width=player.stamina+'%';$('enemy-hp').style.width=target.hp/target.maxHp*100+'%';$('enemy-posture').style.width=target.posture+'%';
    const pressure=player.guardBroken?100:Math.round(player.posture),danger=pressure>=70;
    $('balance').style.width=pressure+'%';$('balance-meter').setAttribute('aria-valuenow',String(pressure));
    $('balance-status').textContent=player.guardBroken?'붕괴 · 빈틈':danger?'위험 · 회피 후 반격':pressure>0?'방어를 풀면 회복':'안정';
    $('balance-panel').classList.toggle('danger',danger);
    $('pilot-name').textContent=player.character.name;$('enemy-name').textContent=target.character.name+' · '+target.character.weapon;
    $('enemy-count').textContent='남은 적 '+livingEnemies().length+' / '+enemies.filter(f=>f.enabled).length;
    enemies.forEach((f,i)=>{const item=threats[i],heavy=f.state==='attack'&&f.spec.heavy&&f.time<f.spec.windup;item.hidden=!f.enabled;item.classList.toggle('target',f===target);item.classList.toggle('defeated',f.state==='dead');item.classList.toggle('danger',heavy);item.querySelector('span')!.textContent=f.character.name;item.querySelector('small')!.textContent=f.state==='dead'?'제압':heavy?'강공격 준비':Math.ceil(player.pos.distanceTo(f.pos))+' m'+(f===target?' · 고정':'');item.querySelector('i')!.style.width=f.hp/f.maxHp*100+'%';});
    $('force').style.width=player.force+'%';$('force-text').textContent=String(Math.floor(player.force));
    $('force-meter').setAttribute('aria-valuenow',String(Math.floor(player.force)));
    $('force-status').textContent=player.forceActive?'연참 '+(player.combo+1)+'/3':player.force>=100?'충만':player.forceRecovery>0?'회복 대기':'회복 중';
    $('force-panel').classList.toggle('force-low',player.force<FORCE_COST);$('force-panel').classList.toggle('force-active',player.forceActive);
    const labels:Record<string,string>={Approach:'접근',Strafe:'측면 이동',Attack:'공격',Block:'방어',Parry:'받아치기',Dodge:'회피',Retreat:'거리 확보',Stagger:'흐트러짐',Feint:'견제',Riposte:'반격',Punish:'빈틈 추격'};
    const heavy=target.state==='attack'&&target.spec.heavy&&target.time<target.spec.windup;
    $('enemy-state').textContent=target.state==='dead'?'제압':target.guardBroken?'균형 붕괴':heavy?'강공격 준비 · 회피 / 거리 확보':target.state==='attack'?(target.time<target.spec.windup?'공격 준비':'검격'):labels[target.ai]||'대치';
    $('message').style.opacity=messageTime>0?'1':'0';$('hurt').style.opacity=String(damageFlash);
    const marker=$('lock-marker');marker.style.display=locked&&playing&&target.hp>0?'block':'none';
    marker.classList.toggle('danger',heavy);
    const p=target.pos.clone().add(new T.Vector3(0,2.15,0)).project(camera);marker.style.left=(p.x*.5+.5)*innerWidth+'px';marker.style.top=(-p.y*.5+.5)*innerHeight+'px';if(p.z>1)marker.style.display='none';
  }
  function frame(now:number){
    requestAnimationFrame(frame);const wallDelta=(now-last)/1000,raw=Math.min(.1,wallDelta);last=now;
    frames++;frameSeconds+=wallDelta;if(frameSeconds>=1){averageFps=frames/frameSeconds;$('performance').textContent=Math.round(averageFps)+' FPS';frames=0;frameSeconds=0;}
    if(playing&&!debug?.paused&&!debug?.preview){
      messageTime-=raw;damageFlash=Math.max(0,damageFlash-raw*1.5);shake*=Math.exp(-raw*11);
      if(hitStop>0)hitStop-=raw;else{slowTime=Math.max(0,slowTime-raw);accumulator+=raw*(debug?.slow?.25:1)*(slowTime>0?.42:1);while(accumulator>=FIXED&&playing){step(FIXED);accumulator-=FIXED;if(hitStop>0){accumulator=0;break;}}}
      effects.update(raw,fighters,debug?.effects!==false);
    }else if(!started){fighters.forEach(f=>{if(f.enabled)f.pose(raw);});effects.update(raw,fighters,debug?.effects!==false);}
    debug?.update(raw);if(debug?.preview)effects.update(raw,fighters,debug.effects);updateCamera(raw);hangar.motes.rotation.y+=raw*.003;hud();composer.render();
  }
  if(import.meta.env.DEV)debug=new CombatDebug({scene,camera,canvas,player,enemy,fighters,step,reset,render:()=>composer.render(),setAI:(v:boolean)=>aiEnabled=v,show:()=>{$('overlay').style.display='none';document.body.classList.remove('menu');started=true;}});
  reset();await renderer.compileAsync(scene,camera);button.disabled=false;($('loadout') as HTMLFieldSetElement).disabled=false;button.innerHTML='격납고 진입 <span>↗</span>';$('loading').textContent='헤드폰 권장 · 마우스와 키보드로 플레이';
  requestAnimationFrame(frame);
  // Development-only access runs the same simulation and collision code as live input.
  if(import.meta.env.DEV)(window as any).__asterion={player,enemy,enemies,fighters,get target(){return target;},world,bodies,scene,camera,renderer,keys,stats,step,action,reset,start,pause,debug,attacks:ATTACKS,stances:STANCES,guards:GUARDS,
    render:()=>composer.render(),
    get fps(){return averageFps;},get playing(){return playing;},get locked(){return locked;},setGuard:(v:boolean)=>mouseGuard=v,setAI:(v:boolean)=>aiEnabled=v,
    teleport:(who:number,x:number,z:number)=>{const f=fighters[who];f.pos.set(x,.03,z);bodies[who].body.setTranslation({x,y:.94,z},true);bodies[who].body.setNextKinematicTranslation({x,y:.94,z});world.step();f.pose(FIXED);f.previous.a.copy(f.blade.a);f.previous.b.copy(f.blade.b);},
  };
}
window.addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);composer.setSize(innerWidth,innerHeight);});
boot().catch(error=>{console.error(error);$('loading').textContent='불러오지 못했습니다. 새로고침 후 다시 시도하세요. '+String(error.message);button.textContent='에셋 로딩 실패';});
