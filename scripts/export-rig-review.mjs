// Exports the actual skinned GLB poses for an offline geometry review, not gameplay.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {Scene,Vector3,MeshBasicMaterial} from 'three';
import {loadRig} from '../tests/rig-fixture.ts';
import {Fighter} from '../src/fighter.ts';
import {CHARACTERS} from '../src/characters.ts';
import {ATTACKS,GUARDS,STANCES,attackDuration} from '../src/moves.ts';
const output=process.argv[2]||'/private/tmp/asterion-rig-review';mkdirSync(output,{recursive:true});
const character=CHARACTERS.find(c=>c.id===(process.argv[3]||'asterion'));assert.ok(character,'Unknown character');const quick=process.argv.includes('--quick');
const original=readFileSync(new URL('../public/assets/roster.glb',import.meta.url)),length=original.readUInt32LE(12),source=JSON.parse(original.subarray(20,20+length)),binary=original.subarray(28+length);
const textures={};for(const mat of source.materials){const tex=mat.pbrMetallicRoughness?.baseColorTexture;if(!tex)continue;const image=source.images[source.textures[tex.index].source],view=source.bufferViews[image.bufferView],file=`${Object.keys(textures).length}.${image.mimeType==='image/png'?'png':'jpg'}`;writeFileSync(`${output}/${file}`,binary.subarray(view.byteOffset,view.byteOffset+view.byteLength));textures[mat.name]=file;}
const f=new Fighter(await loadRig(),false,new Scene());f.setCharacter(character);f.reset(0,0,0);const meshes=[];f.root.traverseVisible(o=>{if(o.isMesh&&!(o.material.transparent&&o.material.opacity<.5))meshes.push(o);});
const faces=[],uvs=[],materials=[],meshOffsets=[];let count=0;
for(const mesh of meshes){const geo=mesh.geometry,n=geo.attributes.position.count,uv=geo.attributes.uv;meshOffsets.push(count);for(let i=0;i<n;i++)uvs.push(uv?[uv.getX(i),uv.getY(i)]:[0,0]);
 const mat=mesh.material,mi=materials.length;materials.push({color:mat.color.toArray().map(v=>Math.min(1,v)),texture:textures[mat.name]||null,emissive:mat instanceof MeshBasicMaterial});
 const ix=geo.index;for(let i=0;i<(ix?ix.count:n);i+=3)faces.push([count+(ix?ix.getX(i):i),count+(ix?ix.getX(i+1):i+1),count+(ix?ix.getX(i+2):i+2),mi]);count+=n;}
const samples=[],buffers=[],point=new Vector3();let grip=0,slip=0,minClearance=99;
function capture(label,kind,index,frame){f.root.updateMatrixWorld(true);for(const mesh of meshes)if(mesh.isSkinnedMesh)mesh.skeleton.update();const data=new Float32Array(count*3);for(let m=0;m<meshes.length;m++){const mesh=meshes[m];for(let i=0;i<mesh.geometry.attributes.position.count;i++){mesh.getVertexPosition(i,point).applyMatrix4(mesh.matrixWorld).toArray(data,(meshOffsets[m]+i)*3);}}
 assert.ok(data.every(Number.isFinite));buffers.push(Buffer.from(data.buffer));samples.push({label,kind,index,frame,time:f.time,phase:f.phase,root:f.pos.toArray(),gripError:f.gripError,footError:f.footError});grip=Math.max(grip,f.gripError);}
function advance(seconds){for(let left=seconds;left>1e-8;){const dt=Math.min(1/120,left);left-=dt;f.tick(dt);f.pos.add(f.rootDelta);if(!f.grounded){f.vertical-=20*dt;f.pos.y+=f.vertical*dt;if(f.pos.y<=.02){f.pos.y=.02;f.grounded=true;f.vertical=0;}}f.pose(dt);}}
for(let index=0;index<24;index++){if(quick&&![0,4,12].includes(index))continue;f.reset(0,0,0);f.setStyle(ATTACKS[index].style);advance(.5);f.beginAttack(index);if(index===10){f.grounded=false;f.vertical=6.5;}const a=ATTACKS[index],times=quick?[a.windup,a.windup+a.active*.55,attackDuration(index)-.01]:[0,a.phases[0]*.8,a.windup-a.phases[2],a.windup,a.windup+a.active*.55,a.windup+a.active,a.windup+a.active+a.phases[4],attackDuration(index)-.01];let last=0;for(let frame=0;frame<times.length;frame++){advance((times[frame]-last)/f.attackRate);last=times[frame];capture(a.id,'attack',index,frame);}}
for(let index=0;index<10;index++){if(quick&&index!==8)continue;f.reset(0,0,0);f.guardOverride=index;f.guard(true);advance(.5);capture(GUARDS[index],'guard',index,0);}
for(let index=0;index<6;index++){if(quick&&index!==3)continue;f.reset(0,0,0);f.stanceOverride=index;advance(.5);capture(STANCES[index],'stance',index,0);}
writeFileSync(`${output}/geometry.json`,JSON.stringify({count,faces,uvs,materials,samples,textures}));writeFileSync(`${output}/poses.bin`,Buffer.concat(buffers));console.log(JSON.stringify({samples:samples.length,vertices:count,triangles:faces.length,maxSeatedGripError:grip,output}));
