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
import {CombatDebug} from './debug';
import {TacticalAI,AI_PROFILES} from './ai';
import { resolveStrike } from './combat';
import { constrainCamera } from './camera';
import { Sound } from './audio';
import { Effects } from './effects';

const $=(id:string)=>document.getElementById(id)!;
const canvas=$('game') as HTMLCanvasElement,button=$('start') as HTMLButtonElement;
const scene=new T.Scene(),camera=new T.PerspectiveCamera(56,innerWidth/innerHeight,.12,180);
const renderer=new T.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.setSize(innerWidth,innerHeight);
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
const composer=new EffectComposer(renderer);composer.addPass(new RenderPass(scene,camera));
const ao=new SSAOPass(scene,camera,innerWidth,innerHeight,8);ao.kernelRadius=.35;ao.minDistance=.001;ao.maxDistance=.12;composer.addPass(ao);
const bloom=new UnrealBloomPass(new T.Vector2(innerWidth,innerHeight),.25,.35,1.5);composer.addPass(bloom);composer.addPass(new OutputPass());
const sound=new Sound(),keys=new Set<string>();let mouseGuard=false,mouseAttack=false,locked=true,playing=false,started=false,finished=false,aiEnabled=true;
let yaw=0,pitch=.15,hitStop=0,shake=0,messageTime=0,damageFlash=0,accumulator=0,last=performance.now(),time=0,frames=0,frameSeconds=0,averageFps=0,slowTime=0;
const FIXED=1/120,stats={hits:0,enemyHits:0,blocks:0,parries:0,clashes:0,wallHits:0,dodges:0,swings:0,steps:0,binds:0,deflects:0,forceUses:0};
document.body.classList.add('menu');

async function boot(){
  const [hangar,gltf]=await Promise.all([buildHangar(scene,renderer),new GLTFLoader().loadAsync(import.meta.env.BASE_URL+'assets/operative.glb'),RAPIER.init()]);
  $('loading').textContent='조명과 전투 시스템 준비 중';
  const world=new RAPIER.World({x:0,y:-20,z:0});world.timestep=FIXED;addPhysicsShell(RAPIER,world,hangar.obstacles);
  const player=new Fighter(gltf,false,scene),enemy=new Fighter(gltf,true,scene),fighters=[player,enemy],effects=new Effects(scene);
  player.opponent=enemy;enemy.opponent=player;
  let debug:CombatDebug|undefined;
  const bodies=fighters.map(f=>{
    const body=world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(f.pos.x,.95,f.pos.z));
    const collider=world.createCollider(RAPIER.ColliderDesc.capsule(.57,.32).setFriction(0),body);
    const controller=world.createCharacterController(.025);controller.enableAutostep(.24,.15,true);controller.enableSnapToGround(.2);controller.setMaxSlopeClimbAngle(Math.PI/4);controller.setMinSlopeSlideAngle(Math.PI/3);
    return {body,collider,controller};
  });
  function say(text:string,duration=1.1){$('message').textContent=text;messageTime=duration;}
  function reset(){
    player.reset(0,4.7,Math.PI);enemy.reset(0,-.4,0);enemy.personality={...AI_PROFILES[Math.floor(Math.random()*AI_PROFILES.length)]};enemy.setStyle(enemy.personality.aggression>.7?'POWER':enemy.personality.defense>.7?'BALANCED':'SPEED');
    fighters.forEach((f,i)=>{bodies[i].body.setTranslation({x:f.pos.x,y:.94,z:f.pos.z},true);bodies[i].body.setNextKinematicTranslation({x:f.pos.x,y:.94,z:f.pos.z});});world.step();
    effects.clear();keys.clear();mouseGuard=mouseAttack=false;hitStop=shake=damageFlash=slowTime=0;finished=false;locked=true;yaw=0;pitch=.15;time=0;accumulator=0;messageTime=0;tactics.reset();
    for(const key of Object.keys(stats) as (keyof typeof stats)[])stats[key]=0;
    camera.position.set(2.8,2.7,9.5);camera.lookAt(0,1.1,-.5);hud();
  }
  function showOverlay(title:string,description:string,label:string){
    $('overlay').style.display='flex';document.body.classList.add('menu');document.body.classList.remove('playing');
    document.querySelector('.subtitle')!.textContent=title;document.querySelector('.description')!.textContent=description;button.innerHTML=label+' <span>↗</span>';
    $('loading').textContent='WASD 이동 · Q 회피 · R 재시작';
  }
  function pause(){
    if(!playing)return;playing=false;keys.clear();mouseGuard=mouseAttack=false;player.guard(false);if(player.state==='charge'){player.state='idle';player.charge=0;}sound.pause();document.exitPointerLock();
    if(!finished)showOverlay('잠시 멈춘 궤도','충돌 직전에 방어하면 패링. 연속 클릭으로 최대 5회 연격.','전투 계속');
  }
  async function start(){
    if(finished)reset();
    await sound.start();playing=true;started=true;last=performance.now();accumulator=0;
    $('overlay').style.display='none';document.body.classList.remove('menu');document.body.classList.add('playing');
    try{await canvas.requestPointerLock();}catch{say('시점 잠금은 화면을 한 번 더 클릭하세요',3);}
  }
  function finish(){
    finished=true;playing=false;keys.clear();mouseGuard=false;document.exitPointerLock();
    showOverlay(player.hp>0?'결투 종료 · 생존':'결투 종료 · 쓰러짐',player.hp>0?'검의 궤적을 읽었습니다. 격납고에서 다시 맞붙을 수 있습니다.':'공격 직전의 준비 동작을 읽고, 방어와 회피로 거리를 조절하세요.','다시 맞붙기');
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
  }
  button.onclick=()=>void start();
  window.addEventListener('keydown',e=>{
    if(['Space','Tab','KeyQ','KeyR'].includes(e.code))e.preventDefault();
    if(e.code==='Escape'){pause();return;}
    if(e.code==='KeyR'&&started){if(!e.repeat){reset();void start();}return;}
    keys.add(e.code);if(!e.repeat)action(e.code);
  });
  window.addEventListener('keyup',e=>keys.delete(e.code));
  canvas.addEventListener('mousedown',e=>{if(!playing||debug?.freeCamera)return;if(document.pointerLockElement!==canvas)void canvas.requestPointerLock()?.catch(()=>{});if(e.button===0){mouseAttack=true;if(player.state==='attack')action('attack');else player.startCharge();}if(e.button===2)mouseGuard=true;});
  window.addEventListener('mouseup',e=>{if(e.button===0&&mouseAttack){mouseAttack=false;if(player.releaseCharge(attackInput()))stats.swings++;}if(e.button===2){mouseGuard=false;player.guard(false);}});
  canvas.addEventListener('contextmenu',e=>e.preventDefault());
  window.addEventListener('mousemove',e=>{if(playing&&document.pointerLockElement===canvas){yaw-=e.movementX*.0022;pitch=T.MathUtils.clamp(pitch+e.movementY*.0018,-.28,.8);}});
  document.addEventListener('pointerlockchange',()=>{if(!document.pointerLockElement&&playing)pause();});
  window.addEventListener('blur',pause);document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});

  const tactics=new TacticalAI();
  function ai(dt:number){if(aiEnabled)tactics.update(enemy,player,dt);}
  function collision(attacker:Fighter,defender:Fighter){
    const impact=resolveStrike(attacker,defender,world);if(!impact)return;
    const {kind,point,direction}=impact;
    if(kind==='parry'){stats.parries++;slowTime=.22;say('패 링');}
    if(kind==='bind'){stats.binds++;say('검 맞대기',.45);}
    if(kind==='deflect'){stats.deflects++;say('흘려내기',.45);}
    if(kind==='block'){stats.blocks++;say(impact.guardBroken?'균형 붕괴':'방 어',.65);}
    if(kind==='clash'){stats.clashes++;say('검 격 충 돌',.65);}
    if(kind==='wall')stats.wallHits++;
    if(kind==='hit'){
      if(attacker===player)stats.hits++;else{stats.enemyHits++;damageFlash=.45;}
      say(attacker===player?(impact.heavy?'연 격 적 중':'검 격 적 중'):'피 격',.65);
    }
    effects.burst(point,kind==='block'||kind==='bind'||kind==='deflect'?'clash':kind,direction);
    sound.play(kind==='wall'||kind==='block'||kind==='bind'||kind==='deflect'?'clash':kind,point,impact.strength);
    hitStop=kind==='parry'?.055:kind==='bind'?.025:Math.min(.065,.024+impact.strength*.027);shake=Math.min(.045,.018+impact.strength*.018);
  }
  function step(dt:number){
    time+=dt;stats.steps++;for(const f of fighters)f.tick(dt);
    player.guard(mouseGuard);if(player.queued)player.setInput(attackInput());
    const direction=moveDirection();const speed=(player.state==='guard'?1.2:player.state==='attack'?.55:player.state==='charge'?.65:keys.has('ShiftLeft')||keys.has('ShiftRight')?5.4:3.25)*STYLES[player.style].mobility;
    const canMove=!['dead','stagger','bind'].includes(player.state);player.velocity.lerp(direction.multiplyScalar(canMove?speed:0),1-Math.exp(-dt*(direction.lengthSq()?11:16)));
    if(!['dead','stagger','bind'].includes(player.state)){
      let look=locked?enemy.pos.clone().sub(player.pos):player.velocity.clone();
      if(look.lengthSq()>.02){let target=Math.atan2(look.x,look.z);if(player.state==='attack'&&player.time>=player.spec.windup)target=player.attackFacing+T.MathUtils.clamp(angle(player.attackFacing,target),-.22,.22);player.root.rotation.y+=angle(player.root.rotation.y,target)*Math.min(1,dt*(player.state==='attack'?6:13));}
    }
    ai(dt);
    fighters.forEach((f,i)=>{
      const {body,collider,controller}=bodies[i];const v=f.velocity.clone().add(f.knockback);
      if(f.state==='dodge'&&f.time<.36)v.copy(f.dodgeDir).multiplyScalar(7.4*(1-f.time*.8));
      v.addScaledVector(f.rootDelta,1/dt);
      if(f.state==='dead')v.set(0,0,0);
      f.vertical-=20*dt;v.y=f.vertical;const groundedBefore=f.grounded;
      controller.computeColliderMovement(collider,{x:v.x*dt,y:v.y*dt,z:v.z*dt});const movement=controller.computedMovement();
      const old=body.translation();body.setNextKinematicTranslation({x:old.x+movement.x,y:old.y+movement.y,z:old.z+movement.z});f.grounded=controller.computedGrounded();
      if(f.grounded){if(!groundedBefore&&f.vertical<-2){sound.play('land',f.pos,.65);if(f===player)shake=Math.max(shake,.015);}f.vertical=-.3;}
    });
    world.step();fighters.forEach((f,i)=>{const p=bodies[i].body.translation();f.pos.set(p.x,p.y-.91,p.z);f.animationLOD=f.pos.distanceToSquared(camera.position)>22*22;const steps=f.footsteps;f.pose(dt);if(f.footsteps>steps)sound.play('step',f.pos,f.state==='attack'&&f.spec.heavy?.9:.6);});
    for(const f of fighters)if(f.state==='attack'&&f.time>=f.spec.windup&&f.time-dt*f.attackRate<f.spec.windup){const speed=f.blade.b.distanceTo(f.previous.b)/dt;sound.play('swing',f.blade.a,T.MathUtils.clamp(speed/8,.6,1.3));}
    collision(player,enemy);collision(enemy,player);
    if((player.state==='dead'&&player.time>1.5)||(enemy.state==='dead'&&enemy.time>1.5))finish();
  }
  const camTarget=new T.Vector3(),cameraGoal=new T.Vector3(),lookTarget=new T.Vector3(),framingSize=new T.Vector3(),framingCenter=new T.Vector3(),framing=new T.Box3();
  function updateCamera(dt:number){
    if(debug?.freeCamera)return;
    if(!started){cameraGoal.set(5.9,3.2,9.4);camTarget.set(0,1.1,.7);camera.position.lerp(cameraGoal,1-Math.exp(-dt*2));camera.lookAt(camTarget);return;}
    if(locked&&enemy.hp>0){const want=Math.atan2(player.pos.x-enemy.pos.x,player.pos.z-enemy.pos.z);yaw+=angle(yaw,want)*Math.min(1,dt*2.6);}
    framing.makeEmpty().expandByPoint(player.pos);for(const f of fighters)if(f.enemy&&f.hp>0)framing.expandByPoint(f.pos);
    const separation=framing.getSize(framingSize).length(),engaged=locked&&enemy.hp>0;
    camTarget.copy(player.pos);if(engaged)camTarget.lerp(framing.getCenter(framingCenter),.52);camTarget.y+=1.18;
    const distance=engaged?T.MathUtils.clamp(4.25+separation*.25,4.7,6.7):4.6;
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
    $('hp').style.width=player.hp+'%';$('hp-text').textContent=String(player.hp);$('style-name').textContent=player.style;$('stamina').style.width=player.stamina+'%';$('enemy-hp').style.width=enemy.hp+'%';$('enemy-posture').style.width=enemy.posture+'%';
    $('force').style.width=player.force+'%';$('force-text').textContent=String(Math.floor(player.force));
    $('force-meter').setAttribute('aria-valuenow',String(Math.floor(player.force)));
    $('force-status').textContent=player.forceActive?'연참 '+(player.combo+1)+'/3':player.force>=100?'충만':player.forceRecovery>0?'회복 대기':'회복 중';
    $('force-panel').classList.toggle('force-low',player.force<FORCE_COST);$('force-panel').classList.toggle('force-active',player.forceActive);
    const labels:Record<string,string>={Approach:'접근',Strafe:'측면 이동',Attack:'공격',Block:'방어',Parry:'받아치기',Dodge:'회피',Retreat:'거리 확보',Stagger:'균형 붕괴',Feint:'견제',Riposte:'반격'};
    $('enemy-state').textContent=enemy.state==='dead'?'제압':enemy.state==='attack'?(enemy.time<enemy.spec.windup?'공격 준비':'검격'):labels[enemy.ai]||'대치';
    $('message').style.opacity=messageTime>0?'1':'0';$('hurt').style.opacity=String(damageFlash);
    const marker=$('lock-marker');marker.style.display=locked&&playing&&enemy.hp>0?'block':'none';
    const p=enemy.pos.clone().add(new T.Vector3(0,2.15,0)).project(camera);marker.style.left=(p.x*.5+.5)*innerWidth+'px';marker.style.top=(-p.y*.5+.5)*innerHeight+'px';if(p.z>1)marker.style.display='none';
  }
  function frame(now:number){
    requestAnimationFrame(frame);const wallDelta=(now-last)/1000,raw=Math.min(.1,wallDelta);last=now;
    frames++;frameSeconds+=wallDelta;if(frameSeconds>=1){averageFps=frames/frameSeconds;$('performance').textContent=Math.round(averageFps)+' FPS';frames=0;frameSeconds=0;}
    if(playing&&!debug?.paused&&!debug?.preview){
      messageTime-=raw;damageFlash=Math.max(0,damageFlash-raw*1.5);shake*=Math.exp(-raw*11);
      if(hitStop>0)hitStop-=raw;else{slowTime=Math.max(0,slowTime-raw);accumulator+=raw*(debug?.slow?.25:1)*(slowTime>0?.42:1);while(accumulator>=FIXED&&playing){step(FIXED);accumulator-=FIXED;if(hitStop>0){accumulator=0;break;}}}
      effects.update(raw,fighters,debug?.effects!==false);
    }else if(!started){fighters.forEach(f=>f.pose(raw));effects.update(raw,fighters,debug?.effects!==false);}
    debug?.update(raw);if(debug?.preview)effects.update(raw,fighters,debug.effects);updateCamera(raw);hangar.motes.rotation.y+=raw*.003;hud();composer.render();
  }
  if(import.meta.env.DEV)debug=new CombatDebug({scene,camera,canvas,player,enemy,fighters,step,reset,render:()=>composer.render(),setAI:(v:boolean)=>aiEnabled=v,show:()=>{$('overlay').style.display='none';document.body.classList.remove('menu');started=true;}});
  reset();await renderer.compileAsync(scene,camera);button.disabled=false;button.innerHTML='격납고 진입 <span>↗</span>';$('loading').textContent='헤드폰 권장 · 마우스와 키보드로 플레이';
  requestAnimationFrame(frame);
  // Development-only access runs the same simulation and collision code as live input.
  if(import.meta.env.DEV)(window as any).__asterion={player,enemy,world,bodies,scene,camera,renderer,keys,stats,step,action,reset,start,pause,debug,attacks:ATTACKS,stances:STANCES,guards:GUARDS,
    render:()=>composer.render(),
    get fps(){return averageFps;},get playing(){return playing;},get locked(){return locked;},setGuard:(v:boolean)=>mouseGuard=v,setAI:(v:boolean)=>aiEnabled=v,
    teleport:(who:number,x:number,z:number)=>{const f=fighters[who];f.pos.set(x,.03,z);bodies[who].body.setTranslation({x,y:.94,z},true);bodies[who].body.setNextKinematicTranslation({x,y:.94,z});world.step();f.pose(FIXED);f.previous.a.copy(f.blade.a);f.previous.b.copy(f.blade.b);},
  };
}
window.addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);composer.setSize(innerWidth,innerHeight);});
boot().catch(error=>{console.error(error);$('loading').textContent='불러오지 못했습니다. 새로고침 후 다시 시도하세요. '+String(error.message);button.textContent='에셋 로딩 실패';});
