// Rebind authored Mixamo meshes to the calibrated combat rig; no runtime retargeting.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

const names=['nyx','bastion','iris'],paths=process.argv.slice(2);
assert.equal(paths.length,3,'Usage: node scripts/prepare-characters.mjs Xbot.glb Paladin.glb Eve.glb');
const normalName=name=>name.replace(/^mixamorig[:_]?/,'');
function unpack(path){const b=readFileSync(path),length=b.readUInt32LE(12);return {json:JSON.parse(b.subarray(20,20+length)),binary:b.subarray(28+length)};}
function pack(json,binary){
  const text=Buffer.from(JSON.stringify(json)),padding=Buffer.alloc((4-text.length%4)%4,32),header=Buffer.alloc(20),tail=Buffer.alloc(8);
  header.write('glTF');header.writeUInt32LE(2,4);header.writeUInt32LE(28+text.length+padding.length+binary.length,8);header.writeUInt32LE(text.length+padding.length,12);header.write('JSON',16);
  tail.writeUInt32LE(binary.length);tail.write('BIN\0',4);return Buffer.concat([header,text,padding,tail,binary]);
}
async function load(data){
  const json=structuredClone(data.json);json.materials=json.materials.map(m=>({name:m.name}));delete json.images;delete json.textures;
  const b=pack(json,data.binary),gltf=await new GLTFLoader().parseAsync(new Uint8Array(b).buffer,'');gltf.scene.updateMatrixWorld(true);return gltf;
}
const base=unpack(new URL('../public/assets/operative.glb',import.meta.url)),out=base.json,target=await load(base);
const chunks=[base.binary];let offset=base.binary.length;
function view(bytes){
  const data=Buffer.from(bytes.buffer,bytes.byteOffset,bytes.byteLength),index=out.bufferViews.length;
  out.bufferViews.push({buffer:0,byteOffset:offset,byteLength:data.length});const pad=Buffer.alloc((4-data.length%4)%4);chunks.push(data,pad);offset+=data.length+pad.length;return index;
}
function accessor(data,type,componentType){
  const index=out.accessors.length,item={bufferView:view(data),componentType,count:data.length/({SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16}[type]),type};
  if(type==='VEC3'){item.min=[Infinity,Infinity,Infinity];item.max=[-Infinity,-Infinity,-Infinity];for(let i=0;i<data.length;i++){const j=i%3;item.min[j]=Math.min(item.min[j],data[i]);item.max[j]=Math.max(item.max[j],data[i]);}}
  out.accessors.push(item);return index;
}
const bones=[],boneByName=new Map();target.scene.traverse(o=>{if(o.isBone){boneByName.set(normalName(o.name),o);bones.push(o);}});
const jointIndices=new Map(bones.map((b,i)=>[normalName(b.name),i]));
const inverse=new Float32Array(bones.length*16);bones.forEach((b,i)=>new T.Matrix4().copy(b.matrixWorld).invert().toArray(inverse,i*16));
const skin=out.skins.length;out.skins.push({inverseBindMatrices:accessor(inverse,'MAT4',5126),joints:bones.map(b=>out.nodes.findIndex(n=>normalName(n.name||'')===normalName(b.name)))});
assert.ok(out.skins[skin].joints.every(i=>i>=0));
for(const node of out.nodes)if(node.mesh!==undefined)node.extras={...node.extras,character:'asterion'};
const headHeight=boneByName.get('Head').getWorldPosition(new T.Vector3()).y-boneByName.get('LeftFoot').getWorldPosition(new T.Vector3()).y;
const report=[];
for(let k=0;k<names.length;k++){
  const id=names[k],source=unpack(paths[k]),gltf=await load(source),src=source.json,materialOffset=out.materials.length;
  const samplerOffset=(out.samplers??=[]).length,textureOffset=(out.textures??=[]).length,imageOffset=(out.images??=[]).length;
  out.samplers.push(...(src.samplers||[]));
  for(const img of src.images||[]){assert.ok(img.bufferView!==undefined,'Embedded source texture required');const v=src.bufferViews[img.bufferView];out.images.push({...img,bufferView:view(source.binary.subarray(v.byteOffset||0,(v.byteOffset||0)+v.byteLength))});}
  out.textures.push(...(src.textures||[]).map(t=>({...t,source:t.source+imageOffset,...(t.sampler===undefined?{}:{sampler:t.sampler+samplerOffset})})));
  function remapTextures(object){for(const [key,value] of Object.entries(object))if(value&&typeof value==='object'){if(key.endsWith('Texture'))value.index+=textureOffset;else remapTextures(value);}}
  for(const mat of src.materials){const m=structuredClone(mat);remapTextures(m);out.materials.push(m);}
  out.extensionsUsed=[...new Set([...(out.extensionsUsed||[]),...(src.extensionsUsed||[])])];
  const sourceBones=new Map();gltf.scene.traverse(o=>{if(o.isBone)sourceBones.set(normalName(o.name),o);});
  const scale=headHeight/(sourceBones.get('Head').getWorldPosition(new T.Vector3()).y-sourceBones.get('LeftFoot').getWorldPosition(new T.Vector3()).y);
  const across=map=>map.get('LeftArm').getWorldPosition(new T.Vector3()).sub(map.get('RightArm').getWorldPosition(new T.Vector3()));
  const from=across(sourceBones),to=across(boneByName);
  // Mixamo exports use different bone roll conventions, so align the T-poses in world space.
  const rotation=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),Math.atan2(from.z,from.x)-Math.atan2(to.z,to.x));
  const meshes=[];gltf.scene.traverse(o=>{if(o.isSkinnedMesh)meshes.push(o);});let vertices=0,triangles=0;
  for(const mesh of meshes){
    assert.ok(!Array.isArray(mesh.material));assert.equal(mesh.geometry.morphAttributes.position?.length||0,0);mesh.skeleton.update();
    const transforms=mesh.skeleton.bones.map(b=>{
      let sourceBone=b;while(!boneByName.has(normalName(sourceBone.name)))sourceBone=sourceBone.parent;
      const name=normalName(sourceBone.name),to=boneByName.get(name);
      return {index:jointIndices.get(name),from:sourceBone.getWorldPosition(new T.Vector3()),to:to.getWorldPosition(new T.Vector3()),rotation};
    });
    const geo=mesh.geometry,n=geo.attributes.position.count,positions=new Float32Array(n*3),normals=new Float32Array(n*3),joints=new Uint16Array(n*4),weights=new Float32Array(n*4);
    const p=new T.Vector3(),normal=new T.Vector3(),v=new T.Vector3(),result=new T.Vector3(),resultNormal=new T.Vector3(),normalMatrix=new T.Matrix3().getNormalMatrix(mesh.matrixWorld);
    for(let i=0;i<n;i++){
      mesh.getVertexPosition(i,p).applyMatrix4(mesh.matrixWorld);normal.fromBufferAttribute(geo.attributes.normal,i).applyNormalMatrix(normalMatrix);result.set(0,0,0);resultNormal.set(0,0,0);let total=0;
      for(let j=0;j<4;j++)total+=geo.attributes.skinWeight.getComponent(i,j);assert.ok(total>.99&&total<1.01);
      for(let j=0;j<4;j++){
        const t=transforms[geo.attributes.skinIndex.getComponent(i,j)],weight=geo.attributes.skinWeight.getComponent(i,j)/total;
        joints[i*4+j]=t.index;weights[i*4+j]=weight;
        result.addScaledVector(v.copy(p).sub(t.from).applyQuaternion(t.rotation).multiplyScalar(scale).add(t.to),weight);
        resultNormal.addScaledVector(v.copy(normal).applyQuaternion(t.rotation),weight);
      }
      result.toArray(positions,i*3);resultNormal.normalize().toArray(normals,i*3);
    }
    assert.ok(positions.every(Number.isFinite));assert.ok(positions.every(x=>Math.abs(x)<3),'Rebound mesh must fit a human-sized rig');
    const attributes={POSITION:accessor(positions,'VEC3',5126),NORMAL:accessor(normals,'VEC3',5126),JOINTS_0:accessor(joints,'VEC4',5123),WEIGHTS_0:accessor(weights,'VEC4',5126)};
    if(geo.attributes.uv)attributes.TEXCOORD_0=accessor(new Float32Array(geo.attributes.uv.array),'VEC2',5126);
    const primitive={attributes,material:materialOffset+src.materials.findIndex(m=>m.name===mesh.material.name)};
    if(geo.index)primitive.indices=accessor(geo.index.array,'SCALAR',geo.index.array instanceof Uint32Array?5125:5123);
    const meshIndex=out.meshes.length;out.meshes.push({name:`${id}_${mesh.name}`,primitives:[primitive]});
    const node=out.nodes.length;out.nodes.push({name:`${id}_${mesh.name}`,mesh:meshIndex,skin,extras:{character:id}});out.scenes[out.scene||0].nodes.push(node);
    vertices+=n;triangles+=(geo.index?.count||n)/3;
  }
  report.push({character:id,meshes:meshes.length,vertices,triangles,scale});
}
out.buffers=[{byteLength:offset}];out.asset.generator='ASTERION authored-model combat-rig binding';
const result=pack(out,Buffer.concat(chunks));await load({json:out,binary:Buffer.concat(chunks)});
writeFileSync(new URL('../public/assets/roster.glb',import.meta.url),result);
console.log(JSON.stringify({bytes:result.length,characters:report},null,2));
