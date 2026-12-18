import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type RAPIER from '@dimforge/rapier3d-compat';

export interface Obstacle { center: T.Vector3; half: T.Vector3 }
export async function buildHangar(scene: T.Scene, renderer: T.WebGLRenderer) {
  const loader = new T.TextureLoader();
  const [diff, normal, arm, hdr] = await Promise.all([
    loader.loadAsync(import.meta.env.BASE_URL+'assets/metal-diff.jpg'), loader.loadAsync(import.meta.env.BASE_URL+'assets/metal-normal.jpg'),
    loader.loadAsync(import.meta.env.BASE_URL+'assets/metal-arm.jpg'), new RGBELoader().loadAsync(import.meta.env.BASE_URL+'assets/hangar.hdr'),
  ]);
  diff.colorSpace = T.SRGBColorSpace;
  for (const tex of [diff, normal, arm]) { tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.repeat.set(3, 3); tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); }
  const pmrem = new T.PMREMGenerator(renderer); scene.environment = pmrem.fromEquirectangular(hdr).texture; hdr.dispose(); pmrem.dispose();
  scene.environmentIntensity = .38;
  scene.background = new T.Color('#071018'); scene.fog = new T.FogExp2('#14232c', .012);
  const steel = new T.MeshStandardMaterial({ color: '#52616b', map: diff, normalMap: normal, roughnessMap: arm, metalnessMap: arm, aoMap: arm, roughness: .83, metalness: .85, normalScale: new T.Vector2(.45, .45) });
  const dark = steel.clone(); dark.color.set('#26343d'); dark.roughness = .9;
  const pale = steel.clone(); pale.color.set('#8c999b'); pale.metalness = .62;
  const copper = steel.clone(); copper.color.set('#9e7350'); copper.roughness = .7;
  const light = new T.MeshStandardMaterial({ color:'#ffdeae', emissive:'#ffd39a', emissiveIntensity:3.1, roughness:.4 });
  const cool = new T.MeshStandardMaterial({ color:'#add5dd', emissive:'#9bcfdb', emissiveIntensity:2.4 });
  const obstacles: Obstacle[] = [];
  const geometries = new Map<string,T.BufferGeometry>();
  const box = (x:number,y:number,z:number,w:number,h:number,d:number,mat:T.Material,bevel=.04,solid=false) => {
    const key = [w,h,d,bevel].join(); let geo=geometries.get(key);
    if(!geo){ geo=bevel ? new RoundedBoxGeometry(w,h,d,1,Math.min(bevel,w/4,h/4,d/4)) : new T.BoxGeometry(w,h,d); geometries.set(key,geo); }
    const mesh = new T.Mesh(geo,mat); mesh.position.set(x,y,z); mesh.castShadow = mesh.receiveShadow = true; scene.add(mesh);
    if(solid) obstacles.push({center:mesh.position.clone(),half:new T.Vector3(w/2,h/2,d/2)});
    return mesh;
  };
  // Structural shell: a 30 m square with an 11 m clear span.
  box(0,-.3,0,30,.6,30,dark,0,true);
  box(-15.3,5.5,0,.6,11,31,dark,0,true); box(15.3,5.5,0,.6,11,31,dark,0,true);
  box(0,5.5,15.3,30,11,.6,dark,0,true); box(0,10.8,0,30,.4,30,dark,0,true);
  box(0,1.2,-15.3,30,2.4,.6,dark,0,true); box(0,10,-15.3,30,2,.6,dark,0,true);
  // The observation aperture is physically sealed, even though its glass is almost invisible.
  obstacles.push({center:new T.Vector3(0,5.5,-15.25),half:new T.Vector3(15,5.5,.25)});
  const floorMat = steel.clone(); floorMat.color.set('#65747c');
  for(let x=-12.5;x<15;x+=5) for(let z=-12.5;z<15;z+=5) box(x,-.045,z,4.97,.08,4.97,floorMat,.02);
  // Flush landing guidance strips and recessed channels.
  for(const x of [-8,8]) {
    box(x,.006,0,.22,.012,28,dark,0);
    for(let z=-12;z<=12;z+=3) box(x,.017,z,.065,.012,1.3,light,0);
  }
  const marking=new T.MeshStandardMaterial({color:'#b99b63',roughness:.86,metalness:.15,map:diff});
  for(const z of [-9,9]) for(let x=-5.5;x<6;x+=1.1) box(x,.009,z,.55,.012,.12,marking,0);
  for(const x of [-5.7,5.7]) box(x,.008,0,.055,.012,17.5,marking,0);
  const ring=new T.Mesh(new T.RingGeometry(4.6,4.63,100),marking);ring.rotation.x=-Math.PI/2;ring.position.y=.013;scene.add(ring);
  const lineMat=new T.MeshStandardMaterial({color:'#253840',roughness:.8});
  for(const side of [-1,1]) {
    for(let z=-12;z<=12;z+=6) {
      box(side*14.6,4.8,z,.5,9.6,.55,pale,.06,true);
      const brace=box(side*13.6,8.8,z,.4,3,.45,pale);brace.rotation.z=side*-.65;
      box(side*14.75,3.6,z+2.7,.23,5.5,4.9,steel,.05);
      box(side*14.55,.7,z+2.6,.5,1.3,5.1,dark);
      box(side*14.4,5.7,z+2.6,.12,.1,3.7,cool,0);
      for(let k=0;k<6;k++) box(side*14.49,1.35+k*.14,z+2.6,.12,.055,2.5,lineMat,0);
      box(side*12.8,9.9,z,3.8,.3,.55,pale);
    }
    box(side*12.5,4.65,0,3,.24,28,dark,.04);
    box(side*11.05,5.3,0,.07,.07,28,pale,0);
    for(let z=-13;z<15;z+=2) box(side*11.05,4.98,z,.055,.65,.055,pale,0);
    for(const y of [6.8,7.15]) {
      const pipe=new T.Mesh(new T.CylinderGeometry(.11,.11,29,12),copper);pipe.rotation.x=Math.PI/2;pipe.position.set(side*14.4,y,0);scene.add(pipe);
    }
    for(const z of [-10,9]) {
      const center=new T.Vector3(side*12.3,.9,z),detail=new T.Group(),lod=new T.LOD();lod.position.copy(center);
      const pieces=[box(side*12.3,.9,z,2.8,1.8,3.7,dark,.1,true),box(side*12.3,1.84,z,2.6,.08,3.5,steel),box(side*10.87,1,z,.08,1.3,2.9,pale)];
      for(const dz of [-1.2,1.2])pieces.push(box(side*12.3,.9,z+dz,2.85,.2,.13,copper,.02));
      for(const piece of pieces){piece.position.sub(center);detail.add(piece);}
      const low=new T.Mesh(new T.BoxGeometry(2.8,1.8,3.7),dark);low.castShadow=low.receiveShadow=true;
      lod.addLevel(detail,0);lod.addLevel(low,22);scene.add(lod);
    }
  }
  for(const z of [-12,-6,0,6,12]) {
    box(0,10,z,29,.5,.4,steel);
    for(const x of [-7,7]) { box(x,9.8,z,5,.16,.7,dark);box(x,9.69,z,4.6,.04,.37,cool,0); }
  }
  // A pressure door and layered service panels give the rear wall an architectural purpose.
  box(0,3.6,14.9,7.4,7.2,.35,pale); box(0,3.5,14.64,6.8,6.8,.3,dark);
  for(const x of [-1.68,1.68]) {box(x,3.5,14.4,3.29,6.4,.2,steel);box(x,3.5,14.25,2.8,.08,.04,copper,0);}
  box(0,7.4,14.5,7.5,.1,.2,light,0);
  for(const x of [-10,-6,6,10]) {box(x,3.3,14.83,2.8,5.5,.22,steel);box(x,6.4,14.7,2.7,.08,.08,cool,0);}
  // Window mullions, beyond which the orbital body is visible.
  for(const x of [-14.5,-7.25,0,7.25,14.5]) box(x,6,-15,.23,8,.45,pale);
  box(0,2.45,-15,30,.22,.55,pale);box(0,9,-15,30,.22,.55,pale);
  const glass = new T.Mesh(new T.PlaneGeometry(29,6.4),new T.MeshPhysicalMaterial({color:'#5e91a3',transparent:true,opacity:.065,roughness:.18,metalness:.15,depthWrite:false}));glass.position.set(0,5.7,-15.06);scene.add(glass);
  const planet = new T.Mesh(new T.SphereGeometry(17,80,48),new T.ShaderMaterial({
    uniforms:{sun:{value:new T.Vector3(-.7,.4,.8).normalize()}},
    vertexShader:'varying vec3 n; varying vec3 p; void main(){n=normalize(normalMatrix*normal);p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 n;varying vec3 p;uniform vec3 sun;
      float h(vec3 v){return fract(sin(dot(v,vec3(127.1,311.7,74.7)))*43758.5453);}
      float noise(vec3 v){vec3 i=floor(v),f=fract(v);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
      void main(){float f=noise(p*.27)+noise(p*.7)*.45+noise(p*2.)*.15;vec3 c=mix(vec3(.023,.08,.13),vec3(.18,.30,.32),smoothstep(.56,.85,f));float cloud=smoothstep(.6,.86,noise(p*.36+vec3(30.))+noise(p*1.7)*.2);c=mix(c,vec3(.65,.73,.73),cloud*.85);float lit=max(.025,dot(normalize(n),sun));float rim=pow(1.-max(0.,n.z),3.);gl_FragColor=vec4(c*(lit*1.6+.07)+vec3(.04,.25,.38)*rim,1.);}`
  }));planet.position.set(9,8,-47);scene.add(planet);
  const stars=new Float32Array(900);for(let i=0;i<300;i++){stars[i*3]=(Math.random()-.5)*180;stars[i*3+1]=Math.random()*70;stars[i*3+2]=-85-Math.random()*40;}
  const starGeo=new T.BufferGeometry();starGeo.setAttribute('position',new T.BufferAttribute(stars,3));scene.add(new T.Points(starGeo,new T.PointsMaterial({color:'#bad4dc',size:.1,sizeAttenuation:true,fog:false})));
  const label=(text:string,w:number,h:number,x:number,y:number,z:number,rotation=0) => {
    const c=document.createElement('canvas');c.width=1024;c.height=256;const ctx=c.getContext('2d')!;ctx.clearRect(0,0,1024,256);ctx.fillStyle='#c7c9bd';ctx.font='bold 150px Arial';ctx.textAlign='center';ctx.fillText(text,512,185);
    const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshStandardMaterial({map:t,transparent:true,depthWrite:false,roughness:.9,polygonOffset:true,polygonOffsetFactor:-1}));m.position.set(x,y,z);m.rotation.y=rotation;scene.add(m);return m;
  };
  label('07',3.8,1.1,-9,7.8,14.55,Math.PI);label('ASTERION',5,1.1,0,8.3,14.5,Math.PI);
  const floorLabel=label('BAY 07',4.4,1.1,0,.025,8);floorLabel.rotation.set(-Math.PI/2,0,Math.PI);
  scene.add(new T.HemisphereLight('#adc4db','#1b2429',1.15));
  const key=new T.DirectionalLight('#d8e9f5',3.0);key.position.set(-8,14,-9);key.castShadow=true;key.shadow.mapSize.set(2048,2048);Object.assign(key.shadow.camera,{left:-19,right:19,top:19,bottom:-19,near:1,far:55});key.shadow.bias=-.00025;key.shadow.normalBias=.035;key.shadow.radius=3;scene.add(key);
  const warm=new T.PointLight('#ffc184',95,26,2);warm.position.set(-7,6,7);scene.add(warm);
  const fill=new T.PointLight('#94c9df',85,28,2);fill.position.set(8,7,-8);scene.add(fill);
  // shortcut: depth fog and translucent shafts approximate scattering; upgrade after GPU profiling and art review.
  const shaftMat=new T.MeshBasicMaterial({color:'#adcbd4',transparent:true,opacity:.018,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending});
  for(const x of [-7,7]) {const shaft=new T.Mesh(new T.CylinderGeometry(.4,3.8,9,24,1,true),shaftMat);shaft.position.set(x,5,0);scene.add(shaft);}
  const dustGeo=new T.BufferGeometry(),dust=new Float32Array(420);for(let i=0;i<140;i++){dust[i*3]=(Math.random()-.5)*28;dust[i*3+1]=Math.random()*9;dust[i*3+2]=(Math.random()-.5)*28;}dustGeo.setAttribute('position',new T.BufferAttribute(dust,3));
  const motes=new T.Points(dustGeo,new T.PointsMaterial({color:'#becdd2',size:.023,transparent:true,opacity:.35,depthWrite:false}));scene.add(motes);
  // Batch static architecture by material; retain independently culled prop LODs.
  const batches=new Map<T.Material,T.BufferGeometry[]>();
  for(const object of [...scene.children]){
    if(!(object instanceof T.Mesh)||!(object.material instanceof T.MeshStandardMaterial)||object.material.transparent)continue;
    object.updateMatrixWorld(true);const geometry=(object.geometry.index?object.geometry.toNonIndexed():object.geometry.clone()).applyMatrix4(object.matrixWorld);
    const group=batches.get(object.material)||[];group.push(geometry);batches.set(object.material,group);scene.remove(object);
  }
  for(const [material,geometries] of batches){const geometry=mergeGeometries(geometries);if(!geometry)throw new Error('격납고 지오메트리 병합 실패');const mesh=new T.Mesh(geometry,material);mesh.castShadow=mesh.receiveShadow=true;scene.add(mesh);for(const g of geometries)g.dispose();}
  return {obstacles,motes};
}

export function addPhysicsShell(R: typeof RAPIER, world: RAPIER.World, obstacles: Obstacle[]) {
  for(const o of obstacles) world.createCollider(R.ColliderDesc.cuboid(o.half.x,o.half.y,o.half.z).setTranslation(o.center.x,o.center.y,o.center.z));
}
