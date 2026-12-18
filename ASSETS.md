# Asset provenance and use

Checked 2026-12-17. All runtime assets are local under `public/assets`; the game makes no CDN, analytics or font requests.

| Local file | Source / creator | Terms and use |
| --- | --- | --- |
| `operative.glb` | Adobe Mixamo, Vanguard / Soldier; [Three.js r180 example asset](https://github.com/mrdoob/three.js/blob/r180/examples/models/gltf/Soldier.glb) | Mixamo royalty-free use in games. [Adobe FAQ](https://helpx.adobe.com/creative-cloud/faq/mixamo-faq.html). The [upstream example](https://github.com/mrdoob/three.js/blob/r180/examples/webgl_animation_skinning_blending.html) explicitly credits Mixamo. Used as an integrated game character, not offered as a standalone asset pack. Do not treat the model as CC0 or assume Three.js's MIT license replaces the model's terms. |
| `metal-diff.jpg`, `metal-normal.jpg`, `metal-arm.jpg` | [Metal Plate, Poly Haven](https://polyhaven.com/a/metal_plate) | [CC0](https://polyhaven.com/license). 1K albedo, OpenGL normal, packed ambient occlusion/roughness/metallic maps. |
| `hangar.hdr` | [Industrial Sunset 02, Poly Haven](https://polyhaven.com/a/industrial_sunset_02) | [CC0](https://polyhaven.com/license). 1K HDR environment, prefiltered for PBR reflections. |

The GLB contains 11,376 triangles across two skinned meshes, 65 skeleton joints, embedded albedo/normal textures and Idle/Walk/Run/TPose clips. Player and enemy use independent skeleton clones with separate material tones. The character design is third-party art; the original project identity is ASTERION. No claim is made that the borrowed character was authored for this project.

Hangar architecture, markings, energy sword, planet shader, effects and combat poses are authored in project code. Locomotion uses the supplied skeletal clips, with inverse kinematics for hands and the sword. The map uses local Poly Haven PBR maps. Sounds are synthesized with Web Audio; no film/game recordings or music are used.

Production art remains subject to visual review: the existing rig/texture resolution and authored combat poses have not yet been approved against the user's quality bar. No primitive character substitutes are present.

## 2026-12-18 combat revision

Combat poses, styles, directional guards, two-bone IK and trajectory data in `src/moves.ts`, `src/ik.ts` and `src/fighter.ts` are newly authored project code. No reference-game character, animation clip or art was copied or downloaded. The offline rig review images are derived renders of the existing integrated model, with no new asset licensing assumptions.
