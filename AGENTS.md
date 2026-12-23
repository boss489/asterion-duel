# ASTERION development boundary

The user's top priority is Phase 1: one 30 m × 30 m SF hangar, one player, one enemy, one energy sword design, third-person camera, movement/jump/dodge, basic attacks/combo, block/parry, real blade collisions, impact effects/audio, basic tactical AI and restart.

- Work only on Phase 1 until the user explicitly approves its completion.
- Priorities: visual quality, character/animation quality, camera/controls, impact feel, AI/fun, performance.
- Do not add maps, characters, weapons, powers, story/missions, skill trees, inventory, unnecessary menus or multiplayer.
- Exception explicitly authorized by the user on 2026-12-18: a consumable, regenerating Force resource for special sword techniques. Keep these within the existing melee combat and blade collision system.
- Exception explicitly authorized by the user on 2026-12-23: add characters with different traits/weapons and assess and implement one-versus-many combat. The user also explicitly requested different character appearances reflecting their weapons. The current scope is four distinct authored character meshes bound to the calibrated combat rig and 1v1 / 1v2 / 1v3 in the same hangar, with target switching and squad AI. This does not approve Phase 1 completion or unrelated Phase 2 features.
- Characters must be actual externally authored rigged GLB models, never assembled primitive placeholders. Keep downloaded assets local and document provenance/terms in ASSETS.md.
- Damage must follow the rendered blade, including swept collision and one hit per target per attack. Never replace it with radius damage. A block, parry or wall collision still interrupts the strike against the whole group.
- Each iteration must run the existing result, inspect screenshots/gameplay, and improve shortcomings. Revert visual regressions. Automated math tests do not establish visual quality or playability.
- Do not claim Phase 1 complete, AAA quality or 60 FPS without evidence. Record browser/tool blockers and outstanding quality gates honestly.
- Keep TypeScript, Three.js, Rapier, Vite and Web Audio. Keep changes scoped and covered by meaningful checks.

Browser access was restored on 2026-12-17. Screenshots, browser simulation checks and short frame samples are recorded in VALIDATION.md. Long manual play, audio review and final art approval remain required.

Browser testing preference: use headless browsers without visible windows or popups. Do not open or focus headed Chrome/Orca windows for automated tests. Record any input or perceptual checks that headless execution cannot establish.
