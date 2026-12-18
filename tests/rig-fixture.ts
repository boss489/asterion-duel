import {readFileSync} from 'node:fs';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

// Keep the production mesh, rig and clips; image decoding alone needs a browser.
export async function loadRig(){
  const original=readFileSync(new URL('../public/assets/operative.glb',import.meta.url));
  const length=original.readUInt32LE(12),json=JSON.parse(original.subarray(20,20+length).toString());
  for(const material of json.materials){delete material.normalTexture;delete material.pbrMetallicRoughness.baseColorTexture;}
  delete json.textures;delete json.images;delete json.samplers;
  const text=JSON.stringify(json),padded=Buffer.from(text+' '.repeat((4-text.length%4)%4));
  const binary=original.subarray(20+length),header=Buffer.from(original.subarray(0,20));
  header.writeUInt32LE(20+padded.length+binary.length,8);header.writeUInt32LE(padded.length,12);
  const packed=Buffer.concat([header,padded,binary]);
  return new GLTFLoader().parseAsync(packed.buffer.slice(packed.byteOffset,packed.byteOffset+packed.byteLength),'');
}
