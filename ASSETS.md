# Asset provenance and use

Checked 2026-12-23. All runtime assets are local under `public/assets`; the game makes no CDN, analytics or font requests.

| Local file | Source / creator | Terms and use |
| --- | --- | --- |
| `operative.glb` | Adobe Mixamo, Vanguard / Soldier; [Three.js r180 example asset](https://github.com/mrdoob/three.js/blob/r180/examples/models/gltf/Soldier.glb) | Mixamo royalty-free use in games. [Adobe FAQ](https://helpx.adobe.com/creative-cloud/faq/mixamo-faq.html). The [upstream example](https://github.com/mrdoob/three.js/blob/r180/examples/webgl_animation_skinning_blending.html) explicitly credits Mixamo. Used as an integrated game character, not offered as a standalone asset pack. Do not treat the model as CC0 or assume Three.js's MIT license replaces the model's terms. |
| `metal-diff.jpg`, `metal-normal.jpg`, `metal-arm.jpg` | [Metal Plate, Poly Haven](https://polyhaven.com/a/metal_plate) | [CC0](https://polyhaven.com/license). 1K albedo, OpenGL normal, packed ambient occlusion/roughness/metallic maps. |
| `hangar.hdr` | [Industrial Sunset 02, Poly Haven](https://polyhaven.com/a/industrial_sunset_02) | [CC0](https://polyhaven.com/license). 1K HDR environment, prefiltered for PBR reflections. |

The original `operative.glb` contains 11,376 triangles across two skinned meshes, 65 skeleton joints, embedded albedo/normal textures and Idle/Walk/Run/TPose clips. It is retained as the source rig for `roster.glb`. Player and enemies use independent skeleton clones. Character designs are third-party art; the original project identity is ASTERION. No claim is made that the borrowed characters were authored for this project.

Hangar architecture, markings, energy sword, planet shader, effects and combat poses are authored in project code. Locomotion uses the supplied skeletal clips, with inverse kinematics for hands and the sword. The map uses local Poly Haven PBR maps. Sounds are synthesized with Web Audio; no film/game recordings or music are used.

Production art remains subject to visual review: the existing rig/texture resolution and authored combat poses have not yet been approved against the user's quality bar. No primitive character substitutes are present.

## 2026-12-23 distinct character models

`roster.glb` (31,716,532 bytes) integrates four different authored body meshes, embedded source textures and the original calibrated skeleton/clips. Only the selected body's meshes are rendered. The short blade, broad greatsword, rapier guard and adjustable blade geometry are authored in project code.

| Character / appearance | Integrated source | Body triangles |
| --- | --- | ---: |
| Asterion — tactical suit and visor / longsword | `operative.glb`, credited above | 11,376 |
| Nyx — slender synthetic body, dark joints and mint alloy panels / short blade | Mixamo Xbot, [Three.js r180](https://github.com/mrdoob/three.js/blob/r180/examples/models/gltf/Xbot.glb) | 49,112 |
| Bastion — closed helmet, plate cuirass, large pauldrons and armored boots / greatsword | Mixamo Paladin J Nordstrom, [Holtburg GLB conversion](https://github.com/kicknwing913/holtburg-assets/blob/5dee44284c6ab33c1db4eac0704e90e804cbaf72/character/character_male.glb); [source credit](https://github.com/kicknwing913/holtburg-assets#source--licensing) | 14,660 |
| Iris — female space-pirate combat outfit, tied hair and fitted armor / rapier | Mixamo Eve (SpacePirate material), [vid2anim sample](https://github.com/mehulcode12/vid2anim/blob/f7c80fae1b7b3584391976e8dacaee72b73a5c8d/samples/models/eve.glb); [sample credits](https://github.com/mehulcode12/vid2anim/blob/main/samples/README.md#-credits--license) | 27,207 |

All four are integrated game characters under the [Adobe Mixamo royalty-free use terms](https://helpx.adobe.com/creative-cloud/faq/mixamo-faq.html), not standalone asset-pack downloads. The hosting repositories' code licenses do not replace the character terms. Source body topology, texture artwork and skin weights are retained. `scripts/prepare-characters.mjs` aligns the source T-poses in world space, adjusts mesh proportions to the existing combat skeleton, remaps joint indices and binds the meshes to that skeleton. It does not generate primitive replacement bodies or import the sources' animation clips. The original foot/hand calibration and combat poses remain in use.

Rebuild from the pinned source files, in repository root:

```sh
curl -L --fail 'https://raw.githubusercontent.com/mrdoob/three.js/r180/examples/models/gltf/Xbot.glb' -o /private/tmp/asterion-xbot.glb
curl -L --fail 'https://raw.githubusercontent.com/kicknwing913/holtburg-assets/5dee44284c6ab33c1db4eac0704e90e804cbaf72/character/character_male.glb' -o /private/tmp/asterion-paladin.glb
curl -L --fail 'https://raw.githubusercontent.com/mehulcode12/vid2anim/f7c80fae1b7b3584391976e8dacaee72b73a5c8d/samples/models/eve.glb' -o /private/tmp/asterion-eve.glb
node scripts/prepare-characters.mjs /private/tmp/asterion-xbot.glb /private/tmp/asterion-paladin.glb /private/tmp/asterion-eve.glb
```

## 2026-12-18 combat revision

Combat poses, styles, directional guards, two-bone IK and trajectory data in `src/moves.ts`, `src/ik.ts` and `src/fighter.ts` are newly authored project code. No reference-game character, animation clip or art was copied or downloaded. The offline rig review images are derived renders of the existing integrated model, with no new asset licensing assumptions.
