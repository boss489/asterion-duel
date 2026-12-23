import * as T from 'three';
import type {Fighter} from './fighter.ts';

export class Effects {
  particles=Array.from({length:800},()=>({p:new T.Vector3(),v:new T.Vector3(),life:0,max:1,color:new T.Color()}));private next=0;
  geometry=new T.BufferGeometry();positions=new Float32Array(1600*3);colors=new Float32Array(1600*3);points:T.Points;
  trails:{mesh:T.Mesh;positions:Float32Array;colors:Float32Array;history:{a:T.Vector3;b:T.Vector3;time:number}[];count:number;serial:number}[]=[];
  flash:T.PointLight;
  constructor(scene:T.Scene,fighterCount=2){
    this.geometry.setAttribute('position',new T.BufferAttribute(this.positions,3).setUsage(T.DynamicDrawUsage));this.geometry.setAttribute('color',new T.BufferAttribute(this.colors,3).setUsage(T.DynamicDrawUsage));
    this.geometry.setDrawRange(0,0);this.points=new T.Points(this.geometry,new T.PointsMaterial({size:.035,vertexColors:true,transparent:true,opacity:.9,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false}));this.points.frustumCulled=false;scene.add(this.points);
    this.flash=new T.PointLight('#ffe4bd',0,5,2);scene.add(this.flash);
    for(let i=0;i<fighterCount;i++){
      const positions=new Float32Array(12*6*3),colors=new Float32Array(positions.length),geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage));geo.setAttribute('color',new T.BufferAttribute(colors,3).setUsage(T.DynamicDrawUsage));geo.setDrawRange(0,0);
      const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({color:i?'#ffc18a':'#9de8ef',vertexColors:true,transparent:true,opacity:.2,side:T.DoubleSide,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false}));mesh.frustumCulled=false;scene.add(mesh);
      this.trails.push({mesh,positions,colors,history:Array.from({length:12},()=>({a:new T.Vector3(),b:new T.Vector3(),time:0})),count:0,serial:-1});
    }
  }
  burst(point:T.Vector3,kind:'hit'|'clash'|'parry'|'wall',direction:T.Vector3){
    const n=kind==='parry'?48:kind==='hit'?25:32;
    for(let i=0;i<n;i++){
      const p=this.particles[this.next++%this.particles.length];p.p.copy(point);p.v.set((Math.random()-.5)*6,Math.random()*4,(Math.random()-.5)*6).addScaledVector(direction,2);
      p.life=.18+Math.random()*.35;p.max=p.life;p.color.set(kind==='hit'?'#ffc786':kind==='parry'?'#d5faff':'#ffe5af').multiplyScalar(2.2);
    }
    this.flash.position.copy(point);this.flash.intensity=kind==='parry'?15:8;
  }
  update(dt:number,fighters:Fighter[],visible=true){
    this.points.visible=this.flash.visible=visible;this.flash.intensity*=Math.exp(-dt*22);
    let index=0;
    for(const p of this.particles){if(p.life<=0)continue;p.life-=dt;p.v.y-=12*dt;p.p.addScaledVector(p.v,dt);
      if(p.p.y<.02){p.p.y=.02;p.v.y=Math.abs(p.v.y)*.25;p.v.x*=.75;p.v.z*=.75;}
      for(let j=0;j<2;j++){const offset=index++*3,fade=Math.max(0,p.life/p.max);this.positions[offset]=p.p.x-p.v.x*j*.012;this.positions[offset+1]=p.p.y-p.v.y*j*.012;this.positions[offset+2]=p.p.z-p.v.z*j*.012;this.colors[offset]=p.color.r*fade;this.colors[offset+1]=p.color.g*fade;this.colors[offset+2]=p.color.b*fade;}
    }
    this.geometry.setDrawRange(0,index);this.geometry.attributes.position.needsUpdate=this.geometry.attributes.color.needsUpdate=true;
    fighters.forEach((f,i)=>{
      const trail=this.trails[i];trail.mesh.visible=visible&&f.enabled&&f.root.visible;
      if(trail.serial!==f.attackSerial){trail.count=0;trail.serial=f.attackSerial;}
      if(f.state==='attack'&&f.bladeSpeed>2&&f.time>f.spec.phases[0]&&(trail.count===0||trail.history[0].b.distanceToSquared(f.blade.b)>.000001)){
        const last=trail.history.pop()!;last.a.copy(f.blade.a).lerp(f.blade.b,.38);last.b.copy(f.blade.b);last.time=f.elapsed;trail.history.unshift(last);trail.count=Math.min(12,trail.count+1);
      }
      const life=f.forceActive?.20:.12;
      while(trail.count>0&&f.elapsed-trail.history[trail.count-1].time>life)trail.count--;
      const material=trail.mesh.material as T.MeshBasicMaterial;
      material.color.set(f.forceActive?'#bc9fff':f.spec.id==='riposte'?'#d5faff':f.bladeColor);
      material.opacity=f.forceActive?.32:.23;
      let offset=0;for(let j=0;j<trail.count-1;j++){
        const a=trail.history[j],b=trail.history[j+1];for(let k=0;k<6;k++){
          const sample=k===0||k===1||k===3?a:b,inner=k===0||k===3||k===5,p=inner?sample.a:sample.b;
          p.toArray(trail.positions,offset);const fade=Math.max(0,1-(f.elapsed-sample.time)/life)**2*(inner?.08:1);trail.colors.fill(fade,offset,offset+3);offset+=3;
        }
      }
      trail.mesh.geometry.setDrawRange(0,offset/3);trail.mesh.geometry.attributes.position.needsUpdate=trail.mesh.geometry.attributes.color.needsUpdate=true;
    });
  }
  clear(){for(const p of this.particles)p.life=0;this.flash.intensity=0;for(const t of this.trails){t.count=0;t.mesh.geometry.setDrawRange(0,0);}this.geometry.setDrawRange(0,0);}
}
