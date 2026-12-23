import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {ATTACKS,GUARDS,STANCES,attackDuration,type Style} from './moves';
import type {Fighter} from './fighter';

interface DebugContext {scene:T.Scene;camera:T.PerspectiveCamera;canvas:HTMLCanvasElement;player:Fighter;enemy:Fighter;fighters:Fighter[];step:(dt:number)=>void;reset:()=>void;render:()=>void;setAI:(v:boolean)=>void;show:()=>void}
export class CombatDebug {
  paused=false;slow=false;freeCamera=false;preview=false;effects=true;
  private panel:HTMLElement;private status:HTMLElement;private controls:OrbitControls;
  private skeletons:T.SkeletonHelper[]=[];private volumes:T.Group;private capsules:T.Mesh[]=[];
  private trajectory:T.Line;private trailData=new Float32Array(240*3);private trailCount=0;private showTrajectory=false;private viewIndex=0;
  private scratch=new T.Vector3();private up=new T.Vector3(0,1,0);
  constructor(private context:DebugContext){
    const {scene,camera,canvas,fighters}=context;
    this.controls=new OrbitControls(camera,canvas);this.controls.enabled=false;this.controls.enableDamping=true;this.controls.minDistance=1.5;this.controls.maxDistance=18;
    for(const f of fighters){const helper=new T.SkeletonHelper(f.model);helper.visible=false;scene.add(helper);this.skeletons.push(helper);}
    this.volumes=new T.Group();this.volumes.visible=false;scene.add(this.volumes);
    const geometry=new T.SphereGeometry(1,8,6);
    for(const f of fighters)for(let j=0;j<9;j++){const mesh=new T.Mesh(geometry,new T.MeshBasicMaterial({color:j===8?0x75fbff:0xffbb66,wireframe:true,transparent:true,opacity:.65,depthTest:false}));this.volumes.add(mesh);this.capsules.push(mesh);}
    const lineGeo=new T.BufferGeometry();lineGeo.setAttribute('position',new T.BufferAttribute(this.trailData,3).setUsage(T.DynamicDrawUsage));lineGeo.setDrawRange(0,0);
    this.trajectory=new T.Line(lineGeo,new T.LineBasicMaterial({color:0xa4efff,depthTest:false}));this.trajectory.frustumCulled=false;scene.add(this.trajectory);
    this.panel=document.createElement('aside');this.panel.id='combat-debug';this.panel.hidden=true;
    this.panel.innerHTML=`<strong>COMBAT LAB · F2</strong><label>스타일 <select data-style>${['SPEED','BALANCED','POWER'].map(s=>`<option ${s==='BALANCED'?'selected':''}>${s}</option>`).join('')}</select></label><label>공격 <select data-attack>${ATTACKS.map((a,i)=>`<option value="${i}">${i+1}. ${a.name}</option>`).join('')}</select></label><button data-play>공격 재생</button><label>방어 <select data-guard>${GUARDS.map((s,i)=>`<option value="${i}">${i+1}. ${s}</option>`).join('')}</select></label><button data-defend>방어 재생</button><label>대기 <select data-stance>${STANCES.map((s,i)=>`<option value="${i}">${s}</option>`).join('')}</select></label><button data-idle>대기 재생</button><div><button data-pause>재생 / 정지</button><button data-step>1 프레임</button></div><label><input type="checkbox" data-slow> 0.25× 슬로 모션</label><label><input type="checkbox" data-camera> 자유 카메라</label><button data-view>정면 / 측면 / 후면</button><label><input type="checkbox" data-bones> 관절</label><label><input type="checkbox" data-trail> 검 궤적</label><label><input type="checkbox" data-collision> 충돌 영역</label><label><input type="checkbox" data-fx checked> 전투 효과</label><button data-exit>검사 종료 · 전투 복귀</button><output></output>`;
    document.body.append(this.panel);this.status=this.panel.querySelector('output')!;
    const select=(name:string)=>this.panel.querySelector(`[data-${name}]`) as HTMLSelectElement;
    const click=(name:string,fn:()=>void)=>this.panel.querySelector(`[data-${name}]`)!.addEventListener('click',fn);
    select('style').onchange=()=>context.player.setStyle(select('style').value as Style);
    click('play',()=>this.playAttack(Number(select('attack').value)));
    click('defend',()=>this.playGuard(Number(select('guard').value)));
    click('idle',()=>{this.prepare();context.player.stanceOverride=Number(select('stance').value);this.paused=false;});
    click('pause',()=>this.paused=!this.paused);click('step',()=>{this.paused=true;this.advance(1/60);});
    click('view',()=>this.view(['front','side','rear'][this.viewIndex++%3] as 'front'|'side'|'rear'));
    click('exit',()=>{this.preview=false;this.paused=false;this.freeCamera=false;this.controls.enabled=false;context.enemy.root.visible=true;context.setAI(true);context.reset();});
    const checkbox=(name:string,fn:(v:boolean)=>void)=>(select(name) as unknown as HTMLInputElement).onchange=e=>fn((e.target as HTMLInputElement).checked);
    checkbox('slow',v=>this.slow=v);checkbox('camera',v=>{this.freeCamera=v;this.controls.enabled=v;this.controls.target.copy(context.player.pos).y+=1;});
    checkbox('bones',v=>this.skeletons.forEach(h=>h.visible=v));checkbox('collision',v=>this.volumes.visible=v);checkbox('trail',v=>this.showTrajectory=v);checkbox('fx',v=>this.effects=v);
    window.addEventListener('keydown',e=>{if(e.code==='F2'){e.preventDefault();this.panel.hidden=!this.panel.hidden;if(!this.panel.hidden)document.exitPointerLock();}if(!this.panel.hidden&&e.code==='Period'){e.preventDefault();this.paused=true;this.advance(1/60);}});
  }
  private prepare(){
    const {player,fighters,reset,show,setAI}=this.context;const style=player.style;reset();player.reset(0,0,0);player.setStyle(style);fighters.filter(f=>f.enemy).forEach(f=>f.root.visible=false);show();setAI(false);
    this.preview=true;this.paused=false;this.advance(.4);this.trailCount=0;this.freeCamera=true;this.controls.enabled=true;this.view('front');
  }
  playAttack(index:number){if(!ATTACKS[index])throw new RangeError('Unknown attack');this.prepare();this.context.player.beginAttack(index);if(index===10){this.context.player.grounded=false;this.context.player.vertical=6.5;}}
  playGuard(index:number){if(!GUARDS[index])throw new RangeError('Unknown guard');this.prepare();this.context.player.guardOverride=index;this.context.player.guard(true);}
  seek(index:number,seconds:number,view:'front'|'side'|'rear'='front'){
    this.playAttack(index);this.paused=true;this.advance(Math.min(seconds,attackDuration(index)/this.context.player.attackRate));this.view(view);this.update(0);this.context.render();return this.snapshot();
  }
  view(view:'front'|'side'|'rear'){
    const {camera,player}=this.context;this.freeCamera=true;this.controls.enabled=true;
    this.controls.target.copy(player.pos);this.controls.target.y+=1;
    camera.position.copy(player.pos).add(this.scratch.set(view==='side'?4.3:.25,1.7,view==='front'?4.5:view==='rear'?-4.5:0));camera.lookAt(this.controls.target);this.controls.update();
  }
  advance(seconds:number){
    const {player,step}=this.context;for(let remaining=seconds;remaining>1e-7;){const dt=Math.min(1/120,remaining);remaining-=dt;
      if(this.preview){player.tick(dt);player.pos.add(player.rootDelta);if(!player.grounded){player.vertical-=20*dt;player.pos.y+=player.vertical*dt;if(player.pos.y<=.02){player.pos.y=.02;player.grounded=true;player.vertical=0;}}player.pose(dt);}else step(dt);
      this.recordTrail();
    }
  }
  private recordTrail(){if(!this.showTrajectory)return;if(this.trailCount===240){this.trailData.copyWithin(0,3);this.trailCount--;}
    this.context.player.blade.b.toArray(this.trailData,this.trailCount++*3);this.trajectory.geometry.setDrawRange(0,this.trailCount);this.trajectory.geometry.attributes.position.needsUpdate=true;
  }
  snapshot(){const p=this.context.player;return {state:p.state,phase:p.phase,attack:p.spec.id,combo:p.combo+1,time:p.time,style:p.style,gripError:p.gripError,footError:p.footError,footLocked:p.footLocked,bladeSpeed:p.bladeSpeed,position:p.pos.toArray(),blade:[p.blade.a.toArray(),p.blade.b.toArray()]};}
  update(dt:number){
    if(this.preview&&!this.paused)this.advance(dt*(this.slow?.25:1));
    this.controls.enabled=this.freeCamera;if(this.freeCamera)this.controls.update();
    this.trajectory.visible=this.showTrajectory;
    this.skeletons.forEach((helper,i)=>{helper.visible=(this.panel.querySelector('[data-bones]') as HTMLInputElement).checked&&this.context.fighters[i].root.visible;});
    if(this.volumes.visible){let i=0;for(const f of this.context.fighters){for(const box of [...f.hurtboxes,{segment:f.blade,radius:f.character.bladeWidth/2}]){const m=this.capsules[i++];m.visible=f.root.visible;m.position.copy(box.segment.a).lerp(box.segment.b,.5);this.scratch.subVectors(box.segment.b,box.segment.a);m.scale.set(box.radius,this.scratch.length()*.5+box.radius,box.radius);m.quaternion.setFromUnitVectors(this.up,this.scratch.normalize());}}}
    if(!this.panel.hidden){const p=this.context.player;this.status.textContent=`${p.style} · ${p.state} / ${p.phase}\n${p.spec.name} · COMBO ${p.combo+1}/5\n${p.time.toFixed(3)} s · 검 ${p.bladeSpeed.toFixed(1)} m/s\n그립 ${(p.gripError*1000).toFixed(1)} mm\n발 ${p.footLocked.map(v=>v?'LOCK':'STEP').join(' / ')}`;}
  }
}
