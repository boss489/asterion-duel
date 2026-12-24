import * as T from 'three';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import type {GLTF} from 'three/addons/loaders/GLTFLoader.js';
import {type Segment} from './collision.ts';
import {ATTACKS,STYLES,STANCES,GUARDS,POSES,PHASES,createPose,blendPose,sampleAttack,selectAttack,attackDuration,activeAttack,motionProgress,phaseAt,directionOf,curve,type Pose,type Style,type AttackInput,type V3} from './moves.ts';
import {TwoBoneIK} from './ik.ts';
import {CHARACTERS,type Character} from './characters.ts';

export type State='idle'|'attack'|'guard'|'dodge'|'stagger'|'bind'|'charge'|'dead';
export const FORCE_COST=45;
const FORCE_ATTACKS=[24,25,26];
const PARTS:[string,string,number,string][]=[['Hips','Spine2',.23,'abdomen'],['Neck','Head',.18,'head'],['LeftArm','LeftForeArm',.105,'left-shoulder'],['RightArm','RightForeArm',.105,'right-shoulder'],['LeftUpLeg','LeftLeg',.14,'legs'],['RightUpLeg','RightLeg',.14,'legs'],['LeftLeg','LeftFoot',.12,'legs'],['RightLeg','RightFoot',.12,'legs']];
export class Fighter {
  root=new T.Group();model:T.Group;
  bones=new Map<string,T.Bone>();
  sword=new T.Group();blade:Segment={a:new T.Vector3(),b:new T.Vector3()};previous:Segment={a:new T.Vector3(),b:new T.Vector3()};
  hurtboxes:{segment:Segment;previous:Segment;radius:number;region:string}[]=[];
  state:State='idle';time=0;hp=100;stamina=100;posture=0;combo=0;queued=false;connected=false;terrainHit=false;
  force=100;forceRecovery=0;private forceStep=-1;private bladeAura:T.MeshBasicMaterial;
  character:Character=CHARACTERS[0];enabled=true;hitTargets=new Set<Fighter>();
  private bladeShape=new T.Group();private bladeCore:T.MeshBasicMaterial;private crossguard:T.Mesh;private ringGuard:T.Mesh;
  private heavyGuard=new T.Group();private collar:T.Mesh;
  velocity=new T.Vector3();knockback=new T.Vector3();dodgeDir=new T.Vector3();vertical=0;grounded=true;
  guardTime=99;guardReleased=true;cooldown=0;decision=0;strafe=1;ai='Approach';
  glow:T.PointLight;attackSerial=0;flash=0;enemy:boolean;
  style:Style='BALANCED';attackIndex=0;attackFacing=0;guardIndex=8;stanceOverride=-1;guardOverride=-1;opponent?:Fighter;
  reaction='abdomen';reactionStrength=0;reactionDirection=new T.Vector3();recoil=0;riposte=0;dodgeCounter=0;
  blockRecovery=0;pressureRecovery=0;counterTarget?:Fighter;private blockDuration=0;private blockEntry=createPose();
  evadeTime=0;evadeFrom?:Fighter;evadeSerial=-1;evadeNear=false;private evadeStep=new T.Vector3();private evadeSide=1;private evadeDuration=.46;
  elapsed=0;charge=0;bladeSpeed=0;bladeVelocity=new T.Vector3();hiltVelocity=new T.Vector3();rootDelta=new T.Vector3();motionScale=1;guardBroken=false;staggerDuration=.48;
  personality={aggression:.55,defense:.6,reaction:.22};
  footLocked=[false,false];footError=[0,0];gripError=0;animationLOD=false;footsteps=0;
  poseState=createPose();private desired=createPose();private entry=createPose();private delayed=createPose();private forecast=createPose();private styleEntry=createPose();private guardContact=new T.Vector3();private guardAim=false;private bindPoint=new T.Vector3();
  private buffered:AttackInput={};private bufferUntil=0;private tintMaterials:T.MeshStandardMaterial[]=[];
  private rest=new Map<string,{q:T.Quaternion;p:T.Vector3}>();private ik=new TwoBoneIK();
  private v=Array.from({length:15},()=>new T.Vector3());private q=Array.from({length:6},()=>new T.Quaternion());private e=new T.Euler();private matrix=new T.Matrix4();
  private footRotation:T.Quaternion[]=[];
  private feet=Array.from({length:2},()=>({anchor:new T.Vector3(),from:new T.Vector3(),target:new T.Vector3(),progress:1,duration:.25,lift:.12,locomotion:false,initialized:false,swinging:false,yaw:0}));
  private lastPosition=new T.Vector3();private travelVelocity=new T.Vector3();private nextFoot=1;private wasWalking=false;private footAttack=-1;private attackStep=0;private transition=1;private poseBudget=0;
  private wasGrounded=true;private landing=0;
  constructor(gltf:GLTF,enemy:boolean,scene:T.Scene){
    this.enemy=enemy;
    this.model=clone(gltf.scene) as T.Group;this.model.scale.setScalar(1.02);this.root.add(this.model);scene.add(this.root);
    this.model.traverse(o=>{
      if((o as T.Bone).isBone)this.bones.set(o.name.replace('mixamorig','').replaceAll(':',''),o as T.Bone);
      if((o as T.Mesh).isMesh){
        const m=o as T.Mesh;m.castShadow=m.receiveShadow=true;
        const material=(m.material as T.MeshStandardMaterial).clone();m.material=material;
        if(m.userData.character==='asterion'){material.metalness=.38;material.roughness=.65;}
        if(m.name.includes('visor')){material.metalness=.85;material.roughness=.2;}
        if(m.userData.character==='nyx'){
          material.color.set(m.name.includes('Joints')?'#182d2b':'#88c9ac');material.metalness=.65;material.roughness=.4;
        }
        if(m.userData.character==='bastion'){material.color.setScalar(1.8);material.metalness=.3;material.roughness=.6;}
        this.tintMaterials.push(material);
      }
    });
    const mixer=new T.AnimationMixer(this.model);
    mixer.clipAction(gltf.animations.find(clip=>clip.name==='Idle')!).play();mixer.update(0);
    this.model.rotation.y=Math.PI;this.root.updateMatrixWorld(true);
    for(const [name,bone] of this.bones)this.rest.set(name,{q:bone.quaternion.clone(),p:bone.position.clone()});
    for(const side of ['Left','Right'])this.footRotation.push(this.bones.get(side+'Foot')!.getWorldQuaternion(new T.Quaternion()));
    const gripMat=new T.MeshStandardMaterial({color:'#28343b',metalness:.86,roughness:.35});
    const hilt=new T.Mesh(new T.CylinderGeometry(.035,.045,.36,16),gripMat);hilt.rotation.x=Math.PI/2;hilt.position.z=-.02;hilt.castShadow=true;this.sword.add(hilt);
    for(let i=0;i<5;i++){const rib=new T.Mesh(new T.TorusGeometry(.041,.006,6,16),gripMat);rib.position.z=-.09+i*.04;this.sword.add(rib);}
    const steel=new T.MeshStandardMaterial({color:'#b1bec6',metalness:.7,roughness:.38});
    this.collar=new T.Mesh(new T.CylinderGeometry(.064,.049,.08,16),new T.MeshStandardMaterial({color:'#b8b5a5',metalness:.95,roughness:.23}));this.collar.rotation.x=Math.PI/2;this.collar.position.z=.17;this.sword.add(this.collar);
    const color=enemy?'#ffc28a':'#a1e9f0';
    this.bladeCore=new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(4),toneMapped:false});
    this.bladeAura=new T.MeshBasicMaterial({color,transparent:true,opacity:.24,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false});
    for(const flat of [false,true]){
      const shape=new T.Group();
      for(const aura of [false,true]){
        const mesh=new T.Mesh(flat?new T.BoxGeometry(1,.25,1):new T.CylinderGeometry(.34,.5,1,12),aura?this.bladeAura:this.bladeCore);
        if(!flat)mesh.rotation.x=Math.PI/2;mesh.position.z=.5;if(aura)mesh.scale.set(flat?1.45:1.7,flat?1.7:1,flat?1:1.7);shape.add(mesh);
      }
      this.bladeShape.add(shape);
    }
    const greatsword=new T.Group();greatsword.name='greatsword';
    const rings=[[0,.46],[.055,.5],[.74,.4],[.88,.3]],vertices:number[]=[],indices:number[]=[],edges:number[]=[];
    for(const [z,w] of rings)vertices.push(w,0,z,0,w*.16,z,-w,0,z,0,-w*.16,z);
    const tip=vertices.length/3;vertices.push(0,0,1);indices.push(0,2,1,0,3,2);
    for(let i=0;i<rings.length;i++)for(let j=0;j<4;j++){
      const a=i*4+j,b=i*4+(j+1)%4,c=(i+1)*4+j,d=(i+1)*4+(j+1)%4;
      if(i===rings.length-1)indices.push(a,b,tip);else indices.push(a,b,c,b,d,c);
    }
    for(let i=0;i<rings.length;i++)for(const side of [-1,1])for(const face of [-1,1]){
      const [z,w]=rings[i],[nz,nw]=rings[i+1]||[1,0],t=w*.16,nt=nw*.16;
      const a=[side*w,0,z],b=[side*w*.82,face*t*.18,z],c=[side*nw,0,nz],d=[side*nw*.82,face*nt*.18,nz];
      edges.push(...a,...b,...c);if(i<rings.length-1)edges.push(...b,...d,...c);
    }
    const indexed=new T.BufferGeometry();indexed.setAttribute('position',new T.Float32BufferAttribute(vertices,3));indexed.setIndex(indices);
    const bladeGeometry=indexed.toNonIndexed();indexed.dispose();bladeGeometry.computeVertexNormals();
    const solid=new T.Mesh(bladeGeometry,steel);solid.name='greatsword-steel';solid.castShadow=solid.receiveShadow=true;greatsword.add(solid);
    const edgeGeometry=new T.BufferGeometry();edgeGeometry.setAttribute('position',new T.Float32BufferAttribute(edges,3));
    const edge=new T.Mesh(edgeGeometry,this.bladeCore);edge.name='greatsword-edge';edge.scale.set(1.002,1.002,1);greatsword.add(edge);
    const halo=new T.Mesh(edgeGeometry,this.bladeAura);halo.scale.set(1.12,1.3,1);greatsword.add(halo);this.bladeShape.add(greatsword);
    this.bladeShape.position.z=.23;this.sword.add(this.bladeShape);
    this.crossguard=new T.Mesh(new T.BoxGeometry(.34,.045,.055),gripMat);this.crossguard.position.z=.18;this.sword.add(this.crossguard);
    this.ringGuard=new T.Mesh(new T.TorusGeometry(.11,.014,8,24),gripMat);this.ringGuard.position.z=.16;this.sword.add(this.ringGuard);
    const guardMetal=new T.MeshStandardMaterial({color:'#435360',metalness:.7,roughness:.46});
    for(const side of [-1,1]){
      const wing=new T.Mesh(new RoundedBoxGeometry(.17,.05,.065,2,.012),guardMetal);wing.position.set(side*.115,0,.185);wing.rotation.y=-side*.2;wing.castShadow=true;this.heavyGuard.add(wing);
    }
    const socket=new T.Mesh(new RoundedBoxGeometry(.14,.06,.09,2,.009),guardMetal);socket.position.z=.185;socket.castShadow=true;this.heavyGuard.add(socket);
    const pommel=new T.Mesh(new T.CylinderGeometry(.05,.04,.075,8),guardMetal);pommel.rotation.x=Math.PI/2;pommel.position.z=-.23;pommel.castShadow=true;this.heavyGuard.add(pommel);this.sword.add(this.heavyGuard);
    this.glow=new T.PointLight(color,2.4,3,2);this.glow.position.z=.7;this.sword.add(this.glow);this.root.add(this.sword);
    this.setCharacter(CHARACTERS[0]);
    this.root.updateMatrixWorld(true);this.pose(0);this.previous.a.copy(this.blade.a);this.previous.b.copy(this.blade.b);
  }
  get pos(){return this.root.position;}
  get maxHp(){return this.character.health;}
  get bladeColor(){return this.enemy&&this.character.id==='asterion'?'#ffc28a':this.character.color;}
  get mobility(){return STYLES[this.style].mobility*this.character.mobility;}
  setCharacter(character:Character){
    this.character=character;this.personality={...character.personality};this.setStyle(character.style);
    this.bladeShape.scale.set(character.bladeWidth,character.bladeWidth,character.bladeLength);
    const heavy=character.id==='bastion';
    this.bladeShape.children[0].visible=!character.flatBlade;this.bladeShape.children[1].visible=character.flatBlade&&!heavy;this.bladeShape.children[2].visible=heavy;
    this.heavyGuard.visible=heavy;this.collar.visible=!heavy;
    this.bladeCore.side=this.bladeAura.side=heavy?T.DoubleSide:T.FrontSide;this.bladeCore.needsUpdate=this.bladeAura.needsUpdate=true;
    this.crossguard.visible=character.flatBlade&&!heavy;this.crossguard.scale.x=.7;this.ringGuard.visible=character.id==='iris';
    this.bladeCore.color.set(this.bladeColor).multiplyScalar(heavy?1.4:character.flatBlade?2:4);this.bladeAura.color.set(this.bladeColor);
    this.model.traverse(o=>{
      if(!(o as T.Mesh).isMesh)return;
      o.visible=o.userData.character===character.id;
      if(o.userData.character==='asterion')(o as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>).material.color.set(o.name.includes('visor')?this.enemy?'#c39267':'#8facb6':this.enemy?'#c8a795':'#a5bac4');
    });
  }
  get spec(){return ATTACKS[this.attackIndex];}
  get forceActive(){return this.state==='attack'&&this.forceStep>=0;}
  get attackRate(){return STYLES[this.style].speed*this.character.speed*(this.forceActive?1.18:1);}
  get attackMoveSpeed(){return this.spec.heavy?.55:this.spec.id==='dash'?2.1:1.45;}
  get active(){return this.state==='attack'&&activeAttack(this.time,this.attackIndex)&&!this.connected;}
  get phase(){return this.blockRecovery>0?'rebound':this.state==='attack'?PHASES[phaseAt(this.attackIndex,this.time)]:this.state;}
  get damage(){return Math.round(this.spec.damage*STYLES[this.style].damage*this.character.damage*(this.forceActive?1.25:1));}
  setStyle(style:Style){if(!STYLES[style]||style===this.style)return;blendPose(this.styleEntry,this.poseState,this.poseState,0);this.style=style;this.transition=0;}
  setInput(input:AttackInput){this.buffered={...input};}
  attack(input:AttackInput={}){
    if(this.state==='attack'){this.queued=true;this.buffered={...input};this.bufferUntil=this.elapsed+.65;return false;}
    if(!['idle','guard','charge'].includes(this.state))return false;
    let index=selectAttack(this.style,input,!this.grounded,this.dodgeCounter>0,this.riposte>0);
    if(this.character.id==='iris'&&(index===0||index===2))index=12;
    this.combo=0;return this.beginAttack(index);
  }
  useForce(){
    if(this.force<FORCE_COST||!this.grounded||!['idle','guard','charge'].includes(this.state))return false;
    if(!this.beginAttack(FORCE_ATTACKS[0],0))return false;
    this.force-=FORCE_COST;this.forceRecovery=2;this.combo=0;this.charge=0;return true;
  }
  beginAttack(index=this.attackIndex,forceStep=-1){
    const spec=ATTACKS[index];if(!spec||(forceStep<0&&this.stamina<spec.cost))return false;
    if(spec.id!=='riposte'||this.riposte<=0)this.counterTarget=undefined;
    this.forceStep=forceStep;this.attackIndex=index;this.attackFacing=this.root.rotation.y;if(forceStep<0)this.stamina-=spec.cost;
    this.entry=structuredClone(this.poseState);this.state='attack';this.time=0;this.blockRecovery=0;this.evadeTime=0;
    this.velocity.clampLength(0,this.attackMoveSpeed*this.mobility);
    this.connected=false;this.hitTargets.clear();this.terrainHit=false;this.queued=false;this.attackSerial++;this.riposte=this.dodgeCounter=0;
    this.motionScale=this.opponent?T.MathUtils.clamp((this.pos.distanceTo(this.opponent.pos)-.95)/1.2,.25,1):1;return true;
  }
  startCharge(){if((this.state==='idle'||this.state==='guard')&&this.stamina>=15){this.state='charge';this.time=0;this.charge=0;return true;}return false;}
  releaseCharge(input:AttackInput={}){if(this.state!=='charge')return false;return this.attack({...input,charged:this.charge>=.48});}
  cancelAttack(){if(this.state!=='attack'||this.time>this.spec.phases[0]+this.spec.phases[1]*.65)return false;this.state='idle';this.forceStep=-1;this.time=0;this.queued=false;this.cooldown=.26;return true;}
  guard(held:boolean){
    if(!held){this.guardReleased=true;if(this.state==='guard'){this.state='idle';this.time=0;}return;}
    if(this.state==='charge'){this.state='idle';this.charge=0;}
    if(this.state==='idle'&&this.stamina>3){
      this.state='guard';this.time=0;
      if(this.guardReleased){
        this.guardTime=0;this.guardReleased=false;
        const other=this.opponent,to=other?this.v[0].subVectors(other.pos,this.pos).applyAxisAngle(T.Object3D.DEFAULT_UP,-this.root.rotation.y):undefined;
        if(this.evadeTime===0&&this.grounded&&this.stamina>=8&&other?.state==='attack'&&other.time>=other.spec.windup-.18*other.attackRate&&other.time<other.spec.windup+other.spec.active&&to!.z>to!.length()*.25&&to!.length()<other.character.bladeLength+1.3){
          this.evadeSide=this.v[1].copy(other.blade.b).add(other.blade.a).multiplyScalar(.5).sub(this.pos).applyAxisAngle(T.Object3D.DEFAULT_UP,-this.root.rotation.y).x>0?-1:1;
          const retreat=other.spec.thrust?.08:T.MathUtils.clamp(.30+(other.character.bladeLength-1.12)*.55,.14,.55);
          this.evadeStep.set(this.evadeSide*(other.spec.thrust?.44:.24),0,-retreat).applyAxisAngle(T.Object3D.DEFAULT_UP,this.root.rotation.y);
          this.evadeTime=this.evadeDuration=T.MathUtils.clamp((other.spec.windup+other.spec.active-other.time)/other.attackRate+.20,.36,.7);
          this.evadeFrom=other;this.evadeSerial=other.attackSerial;this.evadeNear=false;this.stamina-=8;
        }
      }
    }
  }
  dodge(dir:T.Vector3){
    if((this.state!=='idle'&&this.state!=='guard')||!this.grounded||this.stamina<24)return false;
    this.stamina-=24;this.dodgeDir.copy(dir).normalize();this.state='dodge';this.time=0;return true;
  }
  tick(dt:number){
    this.elapsed+=dt;this.guardTime+=dt;this.cooldown-=dt;this.decision-=dt;this.flash=Math.max(0,this.flash-dt);
    this.riposte=Math.max(0,this.riposte-dt);this.dodgeCounter=Math.max(0,this.dodgeCounter-dt);this.recoil=Math.max(0,this.recoil-dt*3);
    this.blockRecovery=Math.max(0,this.blockRecovery-dt);
    const recoveryDt=Math.max(0,dt-this.pressureRecovery);this.pressureRecovery=Math.max(0,this.pressureRecovery-dt);
    if(this.riposte===0&&this.state!=='attack')this.counterTarget=undefined;
    this.transition=Math.min(1,this.transition+dt*3);this.rootDelta.set(0,0,0);
    if(this.evadeTime>0){
      if(this.state==='guard'||this.state==='idle'){
        const age=this.evadeDuration-this.evadeTime;this.evadeTime=Math.max(0,this.evadeTime-dt);
        this.rootDelta.copy(this.evadeStep).multiplyScalar(curve((age+dt)/.13,1)-curve(age/.13,1));
      }else this.evadeTime=0;
    }
    if(this.forceActive)this.forceRecovery=2;
    else if(this.state!=='dead'){
      this.force=Math.min(100,this.force+Math.max(0,dt-this.forceRecovery)*12);
      this.forceRecovery=Math.max(0,this.forceRecovery-dt);
    }
    const before=this.time;this.time+=dt*(this.state==='attack'?this.attackRate:1);
    if(this.state==='charge')this.charge=Math.min(1.4,this.time);
    if(!['attack','dodge','dead','charge','bind'].includes(this.state))this.stamina=Math.min(100,this.stamina+recoveryDt*(this.state==='guard'?8:24)*this.character.staminaRecovery);
    if(this.state!=='guard')this.posture=Math.max(0,this.posture-recoveryDt*10);
    if(this.state==='attack'){
      const delta=motionProgress(this.time,this.attackIndex)-motionProgress(before,this.attackIndex);
      this.rootDelta.set(this.spec.move[0],0,this.spec.move[1]).multiplyScalar(delta*this.motionScale).applyAxisAngle(T.Object3D.DEFAULT_UP,this.root.rotation.y);
      const link=this.spec.windup+this.spec.active+this.spec.phases[4]*.65;
      if(this.forceActive&&this.forceStep<FORCE_ATTACKS.length-1&&this.time>=link){
        this.combo++;this.beginAttack(FORCE_ATTACKS[this.forceStep+1],this.forceStep+1);
      }else if(this.blockRecovery===0&&this.queued&&this.combo<4&&this.elapsed<=this.bufferUntil&&this.time>=link){
        const hasDirection=Math.abs(this.buffered.x||0)+Math.abs(this.buffered.z||0)>.2||this.buffered.heavy;
        let next=hasDirection?selectAttack(this.style,this.buffered):this.spec.next[0];
        if(!hasDirection){let best=Infinity;for(const candidate of this.spec.next){const p=POSES[ATTACKS[candidate].frames[0]];let score=0;for(let j=0;j<3;j++){score+=(p.hand[j]-this.poseState.hand[j])**2;score+=.07*((p.left[j]-this.poseState.left[j])**2+(p.right[j]-this.poseState.right[j])**2);}
          const bladeAngle=Math.atan2(Math.sin(p.blade[0]-this.poseState.blade[0]),Math.cos(p.blade[0]-this.poseState.blade[0]));score+=.018*bladeAngle*bladeAngle+.04*(p.hips[1]-this.poseState.hips[1])**2;score+=ATTACKS[candidate].style===this.style?0:.025;if(score<best){best=score;next=candidate;}}}
        if(this.stamina>=ATTACKS[next].cost){this.combo++;this.beginAttack(next);}
      }
      if(this.state==='attack'&&this.blockRecovery===0&&this.time>=attackDuration(this.attackIndex)){this.state='idle';this.forceStep=-1;this.time=0;this.queued=false;this.cooldown=Math.max(this.cooldown,.23);}
    }
    if(this.state==='dodge'&&this.time>.46){this.state='idle';this.time=0;this.dodgeCounter=.45;}
    if(this.state==='stagger'&&this.time>this.staggerDuration){if(this.guardBroken)this.stamina=Math.max(30,this.stamina);this.state='idle';this.time=0;this.guardBroken=false;}
    if(this.state==='bind'&&this.time>.24){this.state='idle';this.time=0;this.riposte=.25;}
    this.knockback.multiplyScalar(Math.exp(-dt*7));
  }
  react(direction:T.Vector3,strength:number,region='abdomen',broken=false){
    if(this.state==='dead')return;this.reactionDirection.copy(direction).applyAxisAngle(T.Object3D.DEFAULT_UP,-this.root.rotation.y);
    this.entry=structuredClone(this.poseState);this.blockRecovery=0;this.evadeTime=0;this.counterTarget=undefined;this.riposte=0;
    this.reaction=region;this.reactionStrength=strength;this.guardBroken=broken;this.staggerDuration=broken?1.1:strength>.85?.68:.38;
    this.state='stagger';this.forceStep=-1;this.time=0;this.queued=false;this.connected=true;
  }
  rebound(direction:T.Vector3){
    if(this.forceActive)this.queued=false;
    this.forceStep=-1;this.connected=true;this.counterTarget=undefined;this.recoil=0;this.blockRecovery=this.blockDuration=this.spec.heavy?.26:.18;
    blendPose(this.blockEntry,this.poseState,this.poseState,0);this.reactionDirection.copy(direction).applyAxisAngle(T.Object3D.DEFAULT_UP,-this.root.rotation.y);
    this.time=this.spec.windup+this.spec.active;this.rootDelta.set(0,0,0);this.attackStep=2;
    for(const foot of this.feet)if(foot.swinging)foot.locomotion=true;
  }
  whiff(){this.forceStep=-1;this.connected=true;this.queued=false;}
  bind(point:T.Vector3){this.bindPoint.copy(point);this.state='bind';this.forceStep=-1;this.blockRecovery=0;this.counterTarget=undefined;this.time=0;this.connected=true;this.queued=false;}
  stagger(){this.react(this.v[0].set(-Math.sin(this.root.rotation.y),0,-Math.cos(this.root.rotation.y)),.55);}
  die(){this.state='dead';this.forceStep=-1;this.blockRecovery=0;this.time=0;this.queued=false;this.velocity.set(0,0,0);}
  reset(x:number,z:number,yaw:number){
    this.pos.set(x,.02,z);this.root.rotation.set(0,yaw,0);this.model.rotation.set(0,Math.PI,0);this.model.position.set(0,0,0);
    this.state='idle';this.time=0;this.hp=this.maxHp;this.stamina=100;this.hitTargets.clear();this.posture=0;this.velocity.set(0,0,0);this.knockback.set(0,0,0);this.rootDelta.set(0,0,0);
    this.force=100;this.forceRecovery=0;this.forceStep=-1;
    this.vertical=0;this.grounded=this.wasGrounded=true;this.landing=0;this.combo=0;this.attackIndex=0;this.queued=this.connected=this.terrainHit=false;this.attackSerial=0;this.cooldown=1.2;this.decision=0;this.guardTime=99;this.guardReleased=true;this.ai='Approach';this.flash=0;
    this.riposte=this.dodgeCounter=this.recoil=this.charge=this.blockRecovery=this.pressureRecovery=this.evadeTime=0;this.counterTarget=undefined;this.evadeFrom=undefined;this.evadeSerial=-1;this.evadeNear=false;this.guardBroken=false;this.guardOverride=this.stanceOverride=-1;this.style=this.character.style;this.transition=1;this.elapsed=0;
    this.poseState=structuredClone(POSES.middle);this.entry=structuredClone(this.poseState);this.lastPosition.copy(this.pos);this.travelVelocity.set(0,0,0);this.nextFoot=1;this.wasWalking=false;this.footAttack=-1;this.attackStep=0;this.footsteps=0;
    for(const foot of this.feet){foot.initialized=false;foot.swinging=false;foot.progress=1;}
    this.pose(0);this.previous.a.copy(this.blade.a);this.previous.b.copy(this.blade.b);
    for(const box of this.hurtboxes){box.previous.a.copy(box.segment.a);box.previous.b.copy(box.segment.b);}
  }
  bonePos(name:string,out=new T.Vector3()){return this.bones.get(name)!.getWorldPosition(out);}
  private rotateJoint(name:string,angles:V3,weight=1){
    const b=this.bones.get(name);if(!b)return;
    const delta=this.q[0].setFromEuler(this.e.set(angles[0]*weight,angles[1]*weight,angles[2]*weight,'YXZ'));
    const rootQ=this.root.getWorldQuaternion(this.q[1]);delta.premultiply(rootQ).multiply(this.q[2].copy(rootQ).invert());
    const world=b.getWorldQuaternion(this.q[3]);b.parent!.getWorldQuaternion(this.q[4]).invert();b.quaternion.copy(this.q[4].multiply(delta.multiply(world)));b.updateWorldMatrix(false,true);
  }
  private chooseGuard(){
    if(this.guardOverride>=0){this.guardIndex=this.guardOverride;return;}
    const other=this.opponent;if(!other||other.state!=='attack')return;
    if(other.spec.heavy){this.guardIndex=other.spec.id.includes('sweep')?6:other.time<other.spec.windup?0:8;return;}
    if(other.spec.thrust){this.guardIndex=7;return;}
    const point=this.v[0].copy(other.blade.b).lerp(other.blade.a,.45);this.root.worldToLocal(point);
    const travel=this.v[1].subVectors(other.blade.b,other.previous.b).applyAxisAngle(T.Object3D.DEFAULT_UP,-this.root.rotation.y);
    const left=point.x+travel.x*.035>0;
    this.guardIndex=point.y>1.48?(left?1:2):point.y<.9?(left?5:6):(left?3:4);
  }
  private aimGuard(p:Pose){
    const other=this.opponent;if(this.guardOverride>=0||!other||other.state!=='attack')return;
    sampleAttack(this.forecast,other.attackIndex,Math.max(other.time,other.spec.windup),other.entry);
    const dir=directionOf(this.forecast,this.v[0]),grip=this.v[5].fromArray(this.forecast.hand),palm=this.v[6].set(0,0,1).addScaledVector(dir,-dir.z).normalize();
    for(let pass=0;pass<6;pass++)for(const side of this.forecast.grip>.5?['Right','Left']:['Right']){
      const shoulder=other.bonePos(side+'Arm',this.v[7]);other.root.worldToLocal(shoulder);
      const offset=this.v[8].copy(grip).addScaledVector(dir,side==='Left'?-.145:0).addScaledVector(palm,-.074).sub(shoulder);
      if(offset.length()>.453)grip.addScaledVector(offset,.453/offset.length()-1);
    }
    const a=this.v[1].copy(grip).addScaledVector(dir,.23),b=this.v[2].copy(grip).addScaledVector(dir,.23+other.character.bladeLength);
    other.root.localToWorld(a);other.root.localToWorld(b);
    if(other.time>other.spec.windup-.08){a.copy(other.blade.a);b.copy(other.blade.b);}
    this.root.worldToLocal(a);this.root.worldToLocal(b);
    const t=Math.abs(b.z-a.z)>.001?T.MathUtils.clamp((.54-a.z)/(b.z-a.z),0,1):.5;
    const contact=this.v[3].copy(a).lerp(b,t);contact.x=T.MathUtils.clamp(contact.x,-.55,.55);contact.y=T.MathUtils.clamp(contact.y,.65,1.7);contact.z=T.MathUtils.clamp(contact.z,.48,.68);
    p.hand[0]=-.12;p.hand[1]=T.MathUtils.clamp(contact.y+(contact.y<1? .2:-.16),1.02,1.43);p.hand[2]=.30;
    dir.copy(contact).sub(this.v[4].fromArray(p.hand)).normalize();p.blade[0]=Math.atan2(dir.x,dir.z);p.blade[1]=Math.asin(dir.y);this.guardContact.copy(contact);this.guardAim=true;
  }
  private targetPose(){
    const p=this.desired;this.guardAim=false;
    if(this.state==='attack'){
      sampleAttack(p,this.attackIndex,this.time,this.entry);
      sampleAttack(this.delayed,this.attackIndex,this.time+.055,this.entry);for(let j=0;j<3;j++){p.hips[j]=this.delayed.hips[j];p.center[j]=this.delayed.center[j];}
      sampleAttack(this.delayed,this.attackIndex,this.time+.032,this.entry);for(let j=0;j<3;j++)p.spine[j]=this.delayed.spine[j];
      sampleAttack(this.delayed,this.attackIndex,this.time+.015,this.entry);for(let j=0;j<3;j++)p.chest[j]=this.delayed.chest[j];
      sampleAttack(this.delayed,this.attackIndex,this.time-.014,this.entry);for(let j=0;j<3;j++)p.blade[j]=this.delayed.blade[j];
      if(this.blockRecovery>0){
        const t=1-this.blockRecovery/this.blockDuration,pulse=Math.sin(Math.PI*t);
        blendPose(p,this.blockEntry,POSES[this.spec.frames[5]],curve(t,1));
        p.hand[0]+=this.reactionDirection.x*.08*pulse;p.hand[2]-=.12*pulse;
        p.blade[0]+=this.reactionDirection.x*.42*pulse;p.blade[1]+=.24*pulse;p.chest[1]+=this.reactionDirection.x*.15*pulse;
      }
    }else{
      const distance=this.opponent?this.pos.distanceTo(this.opponent.pos):3;
      const stance=this.stanceOverride>=0?this.stanceOverride:this.character.id==='iris'&&this.style==='BALANCED'&&distance>=1.3?4:distance>4?5:this.riposte>0?4:distance<1.3?1:STYLES[this.style].stance;
      blendPose(p,POSES[STANCES[stance]],POSES[STANCES[stance]],0);
      if(this.state==='idle'&&this.grounded){
        const forward=this.v[0].copy(this.travelVelocity).applyAxisAngle(T.Object3D.DEFAULT_UP,-this.root.rotation.y).z;
        blendPose(p,p,POSES.runGuard,T.MathUtils.clamp((forward-2)/3,0,1));
      }
      if(this.state==='guard'){
        this.chooseGuard();blendPose(p,p,POSES[GUARDS[this.guardIndex]],1);
        const strain=T.MathUtils.clamp((this.posture-50)/50,0,1);p.center[1]-=.08*strain;p.chest[0]+=.12*strain;
        this.aimGuard(p);
      }
      if(this.evadeTime>0&&(this.state==='guard'||this.state==='idle')){
        const age=this.evadeDuration-this.evadeTime,weight=curve(age/.065,1)*(1-curve((age-this.evadeDuration+.18)/.18,1));
        blendPose(p,p,POSES[this.evadeSide>0?'slipL':'slipR'],weight);this.guardAim=false;
      }
      if(this.state==='charge')blendPose(p,p,POSES.roof,curve(this.charge/.55,1));
      if(this.state==='dodge'){
        const side=this.v[0].copy(this.dodgeDir).applyAxisAngle(T.Object3D.DEFAULT_UP,-this.root.rotation.y).x;
        blendPose(p,p,side>0?POSES.evadeL:POSES.evadeR,Math.min(1,this.time/.12));p.center[1]-=.09;
      }
      if(this.state==='bind'){blendPose(p,p,POSES.brace,1);this.guardContact.copy(this.bindPoint);this.root.worldToLocal(this.guardContact);this.guardAim=true;}
      if(this.state==='stagger'){
        blendPose(p,this.entry,p,curve(this.time/this.staggerDuration,1));
        const t=curve(this.time/.1,1)*(1-curve((this.time-.14)/Math.max(.1,this.staggerDuration-.14),4));
        p.center[0]+=this.reactionDirection.x*.09*t;p.center[2]+=this.reactionDirection.z*.1*t;
        p.chest[0]+=(this.reactionDirection.z*.48-this.reactionDirection.y*.25)*t;p.chest[2]-=this.reactionDirection.x*.4*t;
        p.hips[1]+=this.reactionDirection.x*.26*t;p.center[1]-=(this.reaction==='legs'?.22:.09)*t;
        p.hand[0]+=this.reactionDirection.x*.18*t;p.hand[1]-=.15*t;p.blade[0]+=this.reactionDirection.x*.7*t;
        if(this.reaction==='head')p.chest[0]-=.14*t;
        if(this.reaction==='left-shoulder')p.chest[1]+=.3*t;if(this.reaction==='right-shoulder')p.chest[1]-=.3*t;
        if(this.guardBroken){p.center[1]-=.43*t;p.chest[0]+=.3*t;p.left[2]=.4;p.right[2]=-.45;}
      }
    }
    if(this.state==='dead'){p.hand[1]=.25;p.hand[2]=.22;p.grip=0;p.offhand[1]=.3;}
    if(this.style==='POWER'){p.grip=1;p.left[0]+=.035;p.right[0]-=.035;p.hips[1]*=1.14;p.center[1]-=.045;}
    if(this.style==='SPEED'&&!this.spec.heavy&&this.state!=='guard'){p.grip=0;p.center[1]-=.03;}
    if(!this.grounded&&this.state!=='dead'){
      const tuck=T.MathUtils.clamp((this.vertical+2)/8,0,1);
      p.left[1]=.26+.28*tuck;p.left[2]=.30;p.right[1]=.24+.12*tuck;p.right[2]=-.22;
      p.center[1]*=.35;p.chest[0]-=.08*tuck;
    }else if(this.landing>0&&this.state!=='dead')p.center[1]-=.13*Math.sin(Math.PI*this.landing/.22);
    if(this.recoil>0){p.hand[2]-=.12*this.recoil;p.hand[1]+=.06*this.recoil;p.chest[0]-=.22*this.recoil;p.center[1]-=.08*this.recoil;p.blade[0]+=.24*this.recoil;}
    // Only the subtle additive breathing layer is periodic; combat uses keyframes.
    const breath=Math.sin(this.elapsed*1.7)*.004+Math.sin(this.elapsed*2.37+.8)*.002;
    if(this.state==='idle'||this.state==='guard'){p.center[1]+=breath;p.center[0]+=Math.sin(this.elapsed*.79)*.009;p.chest[0]+=breath*.8;p.chest[2]+=Math.sin(this.elapsed*1.07)*.006;p.hand[1]+=breath;p.blade[2]+=Math.sin(this.elapsed*1.13)*.009;}
    if(this.transition<1)blendPose(p,this.styleEntry,p,curve(this.transition,1));
    return p;
  }
  private startStep(index:number,target:T.Vector3,duration:number,lift:number,locomotion=false){
    const foot=this.feet[index];foot.from.copy(foot.anchor);foot.target.copy(target);foot.progress=0;foot.duration=duration;foot.lift=lift;foot.locomotion=locomotion;foot.swinging=true;this.nextFoot=1-index;
  }
  private solveFeet(dt:number){
    const recovering=this.state==='attack'&&this.attackStep>=2&&this.time>this.spec.windup+this.spec.active;
    const speed=this.travelVelocity.length(),mobileAttack=this.state==='attack'&&!this.spec.heavy&&this.velocity.length()>.9;
    const walking=speed>.18&&(['idle','guard','charge','dodge'].includes(this.state)||recovering||mobileAttack);
    const ground=this.pos.y+.13;
    const starting=walking&&!this.wasWalking;this.wasWalking=walking;
    if(starting&&!recovering){
      const direction=this.v[0].copy(this.travelVelocity);
      if(mobileAttack)direction.copy(this.velocity).add(this.v[1].set(this.spec.move[0],0,this.spec.move[1]).multiplyScalar(this.motionScale/.3).applyAxisAngle(T.Object3D.DEFAULT_UP,this.root.rotation.y));
      direction.applyAxisAngle(T.Object3D.DEFAULT_UP,-this.root.rotation.y);this.nextFoot=Math.abs(direction.x)>Math.abs(direction.z)?(direction.x>0?0:1):direction.z>0?1:0;
    }
    for(let i=0;i<2;i++){
      const foot=this.feet[i];
      if(!foot.initialized){foot.anchor.fromArray(i===0?this.poseState.left:this.poseState.right);foot.anchor.y=.13;this.root.localToWorld(foot.anchor);foot.initialized=true;foot.yaw=this.root.rotation.y;}
    }
    if(this.state==='attack'&&this.footAttack!==this.attackSerial){
      this.footAttack=this.attackSerial;this.attackStep=0;
      // Complete a step already in flight instead of dropping the foot at combo links.
      for(const foot of this.feet)if(foot.swinging)foot.locomotion=true;
    }
    if(mobileAttack)for(const foot of this.feet)if(foot.swinging)foot.locomotion=true;
    // A planted support foot must finish carrying the body before the other lifts.
    if(this.grounded&&!this.feet.some(f=>f.swinging)){
      if(this.state==='attack'&&!mobileAttack&&this.attackStep<2){
        const a=this.spec,contact=POSES[a.frames[3]],lead=contact.left[2]>contact.right[2]?0:1,plantAt=a.windup-a.phases[2];
        const liftAt=this.attackStep===0?a.phases[0]*.35:plantAt+.045;
        if(this.time>=liftAt){
          const index=this.attackStep===0?lead:1-lead;
          const landAt=this.attackStep===0?plantAt:a.id==='dash'?a.windup+a.active*.5:a.windup+a.active+a.phases[4]*.5;
          const end=POSES[a.frames[this.attackStep===0?3:5]];
          const target=this.v[0].fromArray(index===0?end.left:end.right);target.y=.13;this.root.localToWorld(target);
          const remaining=motionProgress(landAt,this.attackIndex)-motionProgress(this.time,this.attackIndex);
          target.add(this.v[1].set(a.move[0],0,a.move[1]).multiplyScalar(remaining*this.motionScale).applyAxisAngle(T.Object3D.DEFAULT_UP,this.root.rotation.y));
          target.addScaledVector(this.velocity,Math.max(0,(landAt-this.time)/this.attackRate));
          this.startStep(index,target,Math.max(.12,(landAt-this.time)/this.attackRate),this.attackStep===0?(a.heavy?.18:.14):.09);this.attackStep++;
        }
      }else if(this.state!=='attack'||recovering||mobileAttack){
        const duration=mobileAttack?.18:starting?Math.min(.25,.45/speed):T.MathUtils.clamp(.34-speed*.037,.17,.32);
        let index=this.nextFoot;
        const target=this.v[0];
        if(walking){
          // Predict the landing point; only early swing may adapt to acceleration.
          target.set(index===0?.19:-.19,.13,0);this.root.localToWorld(target);
          target.addScaledVector(mobileAttack?this.velocity:this.travelVelocity,duration*1.5);
          if(mobileAttack)target.add(this.v[1].set(this.spec.move[0],0,this.spec.move[1]).multiplyScalar((motionProgress(this.time+duration*1.5*this.attackRate,this.attackIndex)-motionProgress(this.time,this.attackIndex))*this.motionScale).applyAxisAngle(T.Object3D.DEFAULT_UP,this.root.rotation.y));
          this.startStep(index,target,duration,speed>4?.20:speed>2?.15:.10,true);
        }else{
          let error=.20;
          for(let j=0;j<2;j++){
            this.v[1].fromArray(j===0?this.poseState.left:this.poseState.right);this.v[1].y=.13;this.root.localToWorld(this.v[1]);
            const turn=Math.atan2(Math.sin(this.root.rotation.y-this.feet[j].yaw),Math.cos(this.root.rotation.y-this.feet[j].yaw));
            // Replant a turned foot even when its ankle has barely moved.
            const distance=Math.max(this.v[1].distanceTo(this.feet[j].anchor),Math.abs(turn)*.6);
            if(distance>error){index=j;error=distance;target.copy(this.v[1]);}
          }
          if(error>.20)this.startStep(index,target,.25,.08);
        }
      }
    }
    for(let i=0;i<2;i++){
      const side=i===0?'Left':'Right',foot=this.feet[i],coords=i===0?this.poseState.left:this.poseState.right;
      if(foot.swinging){
        if(this.grounded&&speed>.18){
          // Land sooner when acceleration is about to pull the support leg out of reach.
          const support=this.bonePos(i===0?'RightUpLeg':'LeftUpLeg',this.v[0]).sub(this.feet[1-i].anchor).setY(0);
          const away=this.travelVelocity.dot(support)/Math.max(.001,support.length());
          if(away>0)foot.duration=Math.min(foot.duration,Math.max(.05,(.6-support.length())/away)/Math.max(.01,1-foot.progress));
        }
        if(this.state==='attack'&&!foot.locomotion&&foot.progress<.7){
          const remaining=(1-foot.progress)*foot.duration,landAt=this.time+remaining*this.attackRate;
          const end=POSES[this.spec.frames[this.attackStep===1?3:5]],landing=this.v[0].fromArray(i===0?end.left:end.right);
          landing.y=.13;this.root.localToWorld(landing);
          landing.add(this.v[1].set(this.spec.move[0],0,this.spec.move[1]).multiplyScalar((motionProgress(landAt,this.attackIndex)-motionProgress(this.time,this.attackIndex))*this.motionScale).applyAxisAngle(T.Object3D.DEFAULT_UP,this.root.rotation.y));
          landing.addScaledVector(this.velocity,remaining);foot.target.lerp(landing,1-Math.exp(-dt*22));
        }
        if(foot.locomotion&&walking&&foot.progress<.7){
          foot.duration=T.MathUtils.damp(foot.duration,Math.min(foot.duration,T.MathUtils.clamp(.34-speed*.037,.17,.32)),18,dt);
          foot.lift=T.MathUtils.damp(foot.lift,speed>4?.20:speed>2?.15:.10,18,dt);
          const landing=this.v[0].set(i===0?.19:-.19,.13,0);this.root.localToWorld(landing);
          const remaining=foot.duration*(1.5-foot.progress);
          landing.addScaledVector(mobileAttack?this.velocity:this.travelVelocity,remaining);
          if(mobileAttack)landing.add(this.v[1].set(this.spec.move[0],0,this.spec.move[1]).multiplyScalar((motionProgress(this.time+remaining*this.attackRate,this.attackIndex)-motionProgress(this.time,this.attackIndex))*this.motionScale).applyAxisAngle(T.Object3D.DEFAULT_UP,this.root.rotation.y));
          foot.target.lerp(landing,1-Math.exp(-dt*22));
        }
        foot.progress=Math.min(1,foot.progress+dt/foot.duration);
        const t=curve(foot.progress,1);foot.anchor.lerpVectors(foot.from,foot.target,t);
        foot.anchor.y+=16*t*t*(1-t)*(1-t)*foot.lift;
        const turn=Math.atan2(Math.sin(this.root.rotation.y-foot.yaw),Math.cos(this.root.rotation.y-foot.yaw));foot.yaw+=turn*(1-Math.exp(-dt*16));
        if(foot.progress>=1){foot.swinging=false;if(foot.from.distanceTo(foot.target)>.12)this.footsteps++;}
      }
      if(!this.grounded){foot.anchor.fromArray(coords);foot.anchor.y=Math.max(coords[1],i===0?.27:.22);this.root.localToWorld(foot.anchor);foot.swinging=false;}
      else if(!foot.swinging)foot.anchor.y=ground;
      this.footLocked[i]=!foot.swinging&&this.grounded;
    }
    // Lower the pelvis into the support legs' reach instead of sliding locked ankles.
    if(this.grounded){
      let lower=0;
      for(let i=0;i<2;i++){
        const side=i===0?'Left':'Right',hip=this.bonePos(side+'UpLeg',this.v[0]),knee=this.bonePos(side+'Leg',this.v[1]),ankle=this.bonePos(side+'Foot',this.v[2]);
        const reach=(hip.distanceTo(knee)+knee.distanceTo(ankle))*.995,anchor=this.feet[i].anchor;
        const height=Math.sqrt(Math.max(.04,reach*reach-(hip.x-anchor.x)**2-(hip.z-anchor.z)**2));
        lower=Math.max(lower,hip.y-anchor.y-height);
      }
      this.model.position.y-=Math.min(.32,lower);this.root.updateMatrixWorld(true);
    }
    for(let i=0;i<2;i++){
      const side=i===0?'Left':'Right',foot=this.feet[i];
      const pole=this.v[1].set(i===0?.25:-.25,this.guardBroken&&i===1?0:.45,1).applyMatrix4(this.root.matrixWorld);
      this.ik.solve(this.bones.get(side+'UpLeg')!,this.bones.get(side+'Leg')!,this.bones.get(side+'Foot')!,foot.anchor,pole);
      const bone=this.bones.get(side+'Foot')!;
      const rot=this.q[0].setFromAxisAngle(T.Object3D.DEFAULT_UP,foot.yaw+(i===0?.08:-.08));rot.multiply(this.footRotation[i]);
      bone.parent!.getWorldQuaternion(this.q[1]).invert();bone.quaternion.copy(this.q[1].multiply(rot));bone.updateWorldMatrix(false,true);
      this.footError[i]=this.bonePos(side+'Foot',this.v[2]).distanceTo(foot.anchor);
      const toe=this.bones.get(side+'ToeBase');if(toe&&foot.swinging)toe.rotateX(-.22*4*foot.progress*(1-foot.progress));
    }
  }
  private solveHands(){
    const p=this.poseState,dir=directionOf(p,this.v[3]),palm=this.v[4].set(0,0,1).addScaledVector(dir,-dir.z);
    if(palm.lengthSq()<.001)palm.set(0,-1,0);palm.normalize();
    const across=this.v[5].crossVectors(palm,dir).normalize();
    const gripQ=this.q[0].setFromRotationMatrix(this.matrix.makeBasis(across,palm,dir));
    gripQ.multiply(this.q[1].setFromAxisAngle(this.v[6].set(0,0,1),p.blade[2]));
    palm.set(0,1,0).applyQuaternion(gripQ);
    const hand=this.v[7].fromArray(p.hand),grip=this.v[8].copy(hand);
    // Project the grip into both arm reach spheres before solving, never scale bones.
    for(let pass=0;pass<12;pass++)for(let i=0;i<(p.grip>.5?2:1);i++){
      const side=i?'Left':'Right',shoulder=this.bonePos(side+'Arm',this.v[9]);this.root.worldToLocal(shoulder);
      const wrist=this.v[10].copy(grip).addScaledVector(dir,i?-.145:0).addScaledVector(palm,-.074);
      const d=this.v[11].subVectors(wrist,shoulder);if(d.length()>.453)grip.addScaledVector(d,(.453/d.length()-1));
    }
    if(this.guardAim){
      dir.subVectors(this.guardContact,grip).normalize();
      palm.set(0,0,1).addScaledVector(dir,-dir.z);if(palm.lengthSq()<.001)palm.set(0,-1,0);palm.normalize();
      across.crossVectors(palm,dir).normalize();gripQ.setFromRotationMatrix(this.matrix.makeBasis(across,palm,dir));
    }
    const worldQ=this.q[2].copy(this.root.quaternion).multiply(gripQ);
    const solve=(side:'Left'|'Right',target:T.Vector3)=>{
      const wrist=this.v[10].copy(target).addScaledVector(palm,-.074);this.root.localToWorld(wrist);
      const pole=this.v[11].set(side==='Right'?p.elbow[0]:-p.elbow[0],p.elbow[1],p.elbow[2]);this.root.localToWorld(pole);
      this.ik.solve(this.bones.get(side+'Arm')!,this.bones.get(side+'ForeArm')!,this.bones.get(side+'Hand')!,wrist,pole);
      const b=this.bones.get(side+'Hand')!;b.parent!.getWorldQuaternion(this.q[3]).invert();b.quaternion.copy(this.q[3].multiply(worldQ));b.updateWorldMatrix(false,true);
    };
    solve('Right',grip);
    const actual=this.bonePos('RightHand',this.v[12]);this.root.worldToLocal(actual);actual.addScaledVector(palm,.074);
    this.sword.position.copy(actual);this.sword.quaternion.copy(gripQ);
    const support=this.v[13].copy(actual).addScaledVector(dir,-.145),off=this.v[14].fromArray(p.offhand).lerp(support,p.grip);
    solve('Left',off);
    const actualLeft=this.bonePos('LeftHand',this.v[9]);this.root.worldToLocal(actualLeft);actualLeft.addScaledVector(palm,.074);this.gripError=p.grip>.999?actualLeft.distanceTo(support):0;
  }
  pose(dt:number){
    if(dt>0&&this.animationLOD&&this.state==='idle'){this.poseBudget+=dt;if(this.poseBudget<1/30)return;dt=this.poseBudget;}
    else dt+=this.poseBudget;this.poseBudget=0;
    if(this.grounded&&!this.wasGrounded)this.landing=.22;
    this.wasGrounded=this.grounded;this.landing=Math.max(0,this.landing-dt);
    this.previous.a.copy(this.blade.a);this.previous.b.copy(this.blade.b);
    if(dt>0)this.travelVelocity.subVectors(this.pos,this.lastPosition).setY(0).multiplyScalar(1/dt);
    this.lastPosition.copy(this.pos);
    // The foot planner owns the lower body; a second gait cannot overwrite its support leg.
    for(const [name,b] of this.bones){const rest=this.rest.get(name)!;b.quaternion.copy(rest.q);b.position.copy(rest.p);}
    this.model.rotation.set(0,Math.PI,0);this.model.position.set(0,0,0);
    blendPose(this.poseState,this.poseState,this.targetPose(),dt===0?1:1-Math.exp(-dt*(this.state==='attack'?45:this.state==='guard'?42:18)));
    const p=this.poseState;
    this.model.position.set(p.center[0],p.center[1],p.center[2]);
    const speed=this.travelVelocity.length(),walking=this.grounded&&speed>.18&&(['idle','guard','charge'].includes(this.state)||(this.state==='attack'&&!this.spec.heavy&&this.velocity.length()>.9));
    if(walking){
      const swing=this.feet.findIndex(f=>f.swinging),support=swing===0?-1:1,t=swing<0?0:this.feet[swing].progress;
      const weight=16*t*t*(1-t)*(1-t),pace=Math.min(1,this.travelVelocity.length()/2);
      this.model.position.x+=support*.035*weight*pace;this.model.position.y+=.022*weight*pace;
    }
    if(this.state==='dead'){const fall=curve(this.time/1.1,1);this.model.rotation.x=-fall*1.48;this.model.position.y-=.28*fall;}
    this.root.updateMatrixWorld(true);
    this.rotateJoint('Hips',p.hips);this.rotateJoint('Spine',p.spine);this.rotateJoint('Spine1',p.chest,.45);this.rotateJoint('Spine2',p.chest,.55);
    if(walking){
      const left=this.root.worldToLocal(this.v[0].copy(this.feet[0].anchor)),right=this.root.worldToLocal(this.v[1].copy(this.feet[1].anchor));
      const stride=T.MathUtils.clamp(left.z-right.z,-.8,.8);
      this.rotateJoint('Hips',[0,stride*.16,0]);this.rotateJoint('Spine2',[.025,-stride*.13,0]);
      const travel=this.v[2].copy(this.travelVelocity).applyAxisAngle(T.Object3D.DEFAULT_UP,-this.root.rotation.y);
      const turn=T.MathUtils.clamp(travel.x/3,-1,1);
      this.rotateJoint('Hips',[0,turn*.25,-turn*.06]);this.rotateJoint('Spine2',[Math.min(.08,speed*.015),-turn*.16,turn*.04]);
    }
    this.rotateJoint('RightShoulder',[0,p.chest[1]*.22,-p.blade[1]*.06]);this.rotateJoint('LeftShoulder',[0,p.chest[1]*.18,p.blade[1]*.04]);
    if(this.state!=='dead')this.solveFeet(dt);
    if(this.opponent){const look=this.v[0].subVectors(this.opponent.pos,this.pos);const yaw=Math.atan2(look.x,look.z)-this.root.rotation.y;const turn=T.MathUtils.clamp(Math.atan2(Math.sin(yaw),Math.cos(yaw))-p.hips[1]-p.chest[1],-.65,.65);const pitch=T.MathUtils.clamp(Math.atan2(look.y,Math.hypot(look.x,look.z)),-.35,.35);this.rotateJoint('Neck',[-pitch*.35,turn*.35,0]);this.rotateJoint('Head',[-pitch*.65,turn*.65,0]);}
    this.solveHands();
    for(const side of ['Left','Right'])for(const digit of ['Index','Middle','Ring','Pinky'])for(let i=1;i<4;i++)this.bones.get(side+'Hand'+digit+i)?.rotateZ(side==='Right'?-.95:.95);
    this.root.updateMatrixWorld(true);
    this.blade.a.set(0,0,.23);this.sword.localToWorld(this.blade.a);this.blade.b.set(0,0,.23+this.character.bladeLength);this.sword.localToWorld(this.blade.b);
    this.bladeSpeed=dt>0?this.blade.b.distanceTo(this.previous.b)/dt:0;
    this.bladeVelocity.subVectors(this.blade.b,this.previous.b).multiplyScalar(dt>0?1/dt:0);this.hiltVelocity.subVectors(this.blade.a,this.previous.a).multiplyScalar(dt>0?1/dt:0);
    for(let i=0;i<PARTS.length;i++){
      const [a,b,radius,region]=PARTS[i];if(!this.hurtboxes[i])this.hurtboxes[i]={segment:{a:new T.Vector3(),b:new T.Vector3()},previous:{a:new T.Vector3(),b:new T.Vector3()},radius,region};
      const box=this.hurtboxes[i];box.previous.a.copy(box.segment.a);box.previous.b.copy(box.segment.b);this.bonePos(a,box.segment.a);this.bonePos(b,box.segment.b);
      if(dt===0){box.previous.a.copy(box.segment.a);box.previous.b.copy(box.segment.b);}
    }
    for(const m of this.tintMaterials){m.emissive.set(this.enemy?'#9c451e':'#357d89');m.emissiveIntensity=this.flash>0?.28:0;}
    this.bladeAura.color.set(this.forceActive?'#b8a1ff':this.bladeColor);this.bladeAura.opacity=this.forceActive?.38:this.character.id==='bastion'?.12:this.character.flatBlade?.16:.24;
    this.glow.color.copy(this.bladeAura.color);this.glow.intensity=this.state==='dead'?.5:this.forceActive?3.2:2.1+this.charge*.4;
  }
}
