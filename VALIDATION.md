# 포스 검술 추가 — 2026-12-18 (최신)

사용자가 요청한 소모·자동 회복 자원과 검술 특수 기술을 추가했습니다. 포스 최대 100, F 발동 비용 45, 기술 종료/중단 후 2초부터 초당 12 회복입니다. 일반 기력과 독립적이며, 일반 공격 중에도 회복합니다.

- **섬광 연참:** 기존 전신 키포즈의 사선 베기 → 올려베기 → 찌르기를 자동 연결합니다. 속도 +18%, 피해 +25%. 기존 스타일, 발/손 IK, 이동 및 검 충돌을 사용합니다. 보랏빛 검 궤적·검 주변 광원·전용 발동음을 추가했습니다.
- **중단:** 일반 방어, 패링, 피격, 검 맞대기, 벽 충돌에서 연참과 강화 효과가 종료됩니다. 소비한 포스는 환불되지 않습니다. 보통 공격으로 연결하면 기력을 사용하며 강화 효과가 남지 않습니다.
- **UI/입력:** F 안내, 포스 수치/게이지/필요량 표시, 발동 중 몇 번째 타격인지, 회복 대기·회복 중 상태, 포스 부족 안내를 표시합니다. 일시정지에서는 회복도 정지하며 재시작하면 100으로 복구합니다.
- **테스트:** `npm test` **45개 통과**, `npm run build` 성공. 세 스타일의 자동 연결·그립/발 도달 범위, 소비/부족/회복/상한/30·60·120Hz 일치, 중단·초기화·일반 콤보 연결, 실제 검 충돌·방어·패링·벽을 검사했습니다. [테스트 로그](artifacts/force/tests.txt), [빌드 로그](artifacts/force/build.txt). 기존 큰 번들 경고는 유지됩니다.
- **브라우저:** headless Chrome의 실제 F 입력으로 100 → 55 → 10 소비, 추가 발동 차단, 대기 후 회복, 일시정지/재개를 확인했습니다. AI를 끈 근접 대상에게 실제 Rapier 이동과 검 충돌로 3회 적중하여 체력 100 → 28, 포스 100 → 55를 확인했습니다. 실시간 AI 전투에서도 패링에 의한 중단을 확인했습니다. 브라우저 오류 0건입니다.
- **시각 검토:** BALANCED 연참 정면/측면/후면 각 12프레임, UI/실시간 화면 5장. 전신 동작 검토는 효과를 끈 상태로 촬영하고, 효과는 별도의 실시간 렌더링 화면에서 확인했습니다. [화면 모음](artifacts/force/index.html), [측정 데이터](artifacts/force/report.json).
- **성능:** Chrome headless / 1440×900 / DPR 1, 실시간 AI 전투 8.006초, 481프레임, 평균 **60.08FPS**, 99백분위 프레임 시간 16.8ms. 짧은 단일 환경 측정입니다.

장시간 직접 플레이, 발동음 청취, 다양한 기기 성능은 미검증입니다. 기술의 피해·회복량은 실제 플레이 피드백에 따라 추가 조정할 수 있습니다. 신규 의존성은 없습니다.

재현: `PLAYWRIGHT_MODULE=<설치된 playwright/index.mjs> node scripts/check-force.mjs` (Vite 서버 실행 필요).

---

# 보행 떨림·공격 체중 이동 수정 — 2026-12-18

사용자가 제공한 28.46초 영상의 초반 전투 구간과 기존 코드를 비교한 후 수정했습니다. 원본 영상에는 오디오 트랙이 없습니다.

## 원인과 수정

- 양발이 같은 프레임에 스텝을 시작할 수 있었고, 이동량 0.27m마다 짧은 발 이동을 반복했습니다. Walk/Run의 하체 포즈도 매 프레임 별도 IK에 덮어써졌습니다.
- 하체를 하나의 스텝 계획기로 통합했습니다. 지지 발은 월드 위치를 고정하고 반대 발만 이동합니다. 출발 방향에 맞춰 첫발을 선택하고, 속도에 맞춘 보폭·발 들기·착지 시간을 적용합니다. 가속에 대한 착지점 보정은 스윙 전반에만 적용합니다.
- 다리가 닿지 않는 목표로 발목이 미끄러지는 대신 골반 높이를 조정합니다. 정지 후에는 불필요한 스텝을 다시 시작하지 않습니다.
- 공격의 앞발은 칼이 가속되기 전에 착지하고, 뒤이어 뒷발을 회수합니다. 이동 입력을 유지한 강공격·돌진·공격 종료 후 보행도 연결했습니다. 공격 진입 시 남은 보행 속도를 제한해 몸만 먼저 미끄러지는 현상을 줄였습니다.
- 준비/종료 키포즈의 골반·상체 회전과 앞뒤 체중 이동을 키웠습니다. 골반→척추→가슴→검의 시간차를 유지하고, 발소리를 실제 착지 이벤트에 연결했습니다.
- 변경 코드: `src/fighter.ts`, `src/moves.ts`, `src/main.ts`. 맵·캐릭터 에셋·조작 키는 유지했습니다. [수정 전 소스 백업](artifacts/footwork-fix/before-src.tar.gz).

## 실제 실행 검증

- `npm test`: **39개 통과**. 교대 보행, 지지 발 고정, 전후좌우/대각 이동, 달리기, 가속/감속, 정지 시 떨림 방지, 24개 이동 공격과 보행 복귀를 추가 검사했습니다. 기존 양손 그립·자기 몸 충돌·검 충돌·방어·AI·입력 검사도 통과했습니다.
- `npm run build`: 성공. 기존 대형 번들 경고는 남아 있습니다.
- Headless Chrome에서 실제 WebGL 화면과 Rapier 이동 컨트롤러를 실행했습니다. 11개 보행/공격 시나리오 모두 발목 IK 목표 오차 5mm 이하, 브라우저 오류 0건입니다.
- [18.25초 동작 영상 및 연속 화면](artifacts/footwork-fix/index.html): 전진, 후진, 횡이동, 달리기, 사선 베기의 정면/측면/후면, 강공격, 이동 강공격, 이동 돌진, 3회 연격. **120Hz 시뮬레이션을 24fps로 촬영한 동작 검사이며 성능 측정 영상은 아닙니다.**
- 전체 공격 24개 × 8시점 × 3방향, 방어 10개 × 3방향, 실시간 플레이 2장 = **608장 촬영**. 측면 연속 화면 전체와 주요 동작의 정면/후면을 시각적으로 검토했습니다. [브라우저 결과](artifacts/combat-v2/browser/report.json).
- 키보드 이동·스타일 전환·점프·강공격 입력과 15초 방어 유지 전투를 실행했습니다. 해당 측정 구간에는 일반 방어 1회가 발생했으며, 모든 전투 상황을 포함하는 벤치마크는 아닙니다.

## 성능과 한계

Apple M5 / Chrome headless / ANGLE Metal / 1440×900 / DPR 1에서 15.001초, 901프레임: **평균 60.06FPS, 99백분위 프레임 시간 16.8ms**. 이 짧은 측정값을 다른 기기나 장시간 플레이 성능으로 일반화하지 않습니다.

장시간 직접 플레이, 소리 청취, 다양한 기기에서의 조작감/성능 검토는 남아 있습니다. 발목 IK 수치는 목표점 일치 검사이며 신발 메시 전체의 지면 접촉을 보증하는 수치는 아닙니다. 사용자의 Phase 1 완료 승인을 대신하지 않습니다.

재현: `npm test`, `npm run build`, `PLAYWRIGHT_MODULE=<설치된 playwright/index.mjs> node scripts/check-footwork.mjs`, `PLAYWRIGHT_MODULE=<설치된 playwright/index.mjs> node scripts/browser-combat-check.mjs`.

---

## 이하 최초 개편 시점의 기록 (현재 상태 아님)

# 전투 개편 검증 · 2026-12-18

현재 결과는 [COMBAT-V2.md](COMBAT-V2.md)에 기록했습니다. 35개 테스트와 빌드를 통과했고, 실제 GLB의 24개 공격을 8시점 × 3방향으로 오프라인 렌더링했습니다. [진단 이미지](artifacts/combat-v2/rig-review/index.html)는 브라우저 화면이 아닙니다.

이번 버전의 실제 브라우저 플레이, 영상/스크린샷, FPS 및 오디오 검증은 미완료입니다. Chrome은 SIGABRT, Chromium headless shell은 MachPort `Permission denied (1100)`로 종료됐습니다. [로그](artifacts/combat-v2/browser/report.json). Vite HTTP 응답은 200을 확인했습니다. 아래 2026-12-17의 플레이/FPS는 변경 전 버전의 역사적 기록입니다.

---

# Phase 1 validation — 2026-12-17

Status: implementation iteration, **not Phase 1 approval**.

## Executed

- `npm test`: 20 passing tests, using the production GLB rig and Rapier.
- `npm run build`: TypeScript and Vite production bundle succeeded.
- Vite development server started at `http://127.0.0.1:5177`; HTTP response checked.
- 11,376 triangles and actual skinned geometry verified in the source model.
- Corrections from checks: imported forward direction, guard geometry for the reverse slash, collision order at static walls, reset state, and swept camera clipping.

## Earlier browser attempts — historical restriction, now resolved

- `orca status --json`: `app.running: false`.
- `orca open --json`: `runtime_open_timeout`.
- Orca tab commands: `runtime_unavailable`, no runtime metadata.
- Chrome headless: process exited with code 134 without a screenshot.
- Installed Chromium headless shell: process exited with code 133, `bootstrap_check_in … Permission denied (1100)` at MachPortRendezvousServer registration.

At that earlier stage, no screenshot was produced and browser validation was unavailable. After the session permissions changed, the retry below succeeded.

## Remaining quality review

1. Inspect 1440×900 and 1920×1080 screenshots: model facing, hilt alignment, fingers, feet, scene scale, material response, exposure, shadows, bloom and HUD.
2. Walk, run, jump, strafe and dodge while locked/unlocked; inspect foot sliding and animation blending.
3. Play full duels. Confirm telegraph readability, side slashes/overhead, misses, one-hit-per-swing, guard, timed parry, counterattack and defeat/restart.
4. Walk into all walls and equipment; rotate the camera near each wall/corner/window and check clipping/occlusion.
5. Check Pointer Lock, Escape/resume, focus loss, simultaneous inputs and repeat restarts.
6. Listen to positional hits, steps, swing pitch, room reflections and pause/resume. Tune levels by ear.
7. Measure foreground average FPS and 1% lows on identified target hardware; optimize based on measured bottlenecks. Current 60 FPS target is unverified.
8. Compare screenshots/gameplay after each adjustment; revert regressions. User approval is required before leaving Phase 1.

Known art limits: shared third-party character rig, 1K environment maps, authored IK combat poses instead of dedicated sword mocap, no approved final combat animation pass. Distance LOD currently applies to peripheral equipment. The fog solution is a low-cost depth fog/light-shaft substitute. These are pending quality review, not completion claims.


## Browser retry — 2026-12-17, approximately 15:31–15:36 KST

The original sandbox/Mach bootstrap restriction is resolved. Orca connects and renders the game; Google Chrome launches successfully. No game source changes were made during this verification pass.

### Evidence and results

- [Chrome screenshot, native display scale](artifacts/browser-1440.png), [1920×1080 combat screenshot](artifacts/browser-combat-1920.png).
- [Initial headed Chrome measurements and input checks](artifacts/browser-check.json). WASD movement, jump (y ≈ 0.98 m while airborne), dodge, target lock toggle, reset and Escape pause worked. This first run used viewport emulation, which rejected Pointer Lock; its mouse attack/guard and resume checks therefore failed. Do not count them as passing.
- A separate Chrome run with `viewport: null` succeeded at Pointer Lock (`request → success → pointerlockchange, locked: true`). This isolates the observed rejection to the tested automated/emulated configuration. It does not establish support in every embedded browser. Subsequent headed sequences ended with `Target page, context or browser has been closed`; their incomplete input/performance results are excluded. No cause for these window closures was established.
- [Browser combat checks](artifacts/browser-combat.json), run in actual headless Chrome/WebGL using the development API and the production simulation: one sword hit reduced HP 100 → 81 exactly once; held guard blocked without HP loss; a late guard produced a parry without HP loss; movement into the back wall stopped at z ≈ 14.655 inside the 15 m boundary. All assertions passed. These checks use simulation control, not physical mouse input.
- During the 10-second AI encounter, 3 blocks were recorded and no JavaScript page errors occurred. The initial headed run had two HTTP 404 console entries without recorded resource URLs; do not claim completely clean networking.

### Short performance samples — not a universal 60 FPS guarantee

| Browser mode | Viewport / DPR | Duration | Average FPS | 99th percentile frame time |
| --- | --- | --- | --- | --- |
| Headed Google Chrome 159, viewport emulation, Apple M5 Metal, AI disabled | 1440×900 / 1 | 10.01 s | 75.02 | 14.4 ms |
| Headless installed Chrome, AI encounter with held guard | 1920×1080 / 1 | 10 s | 60.04 | 16.8 ms |

The headed sample reported visible/focused. Native Retina scaling, long sessions, other GPUs and mobile performance remain unmeasured. Headless timing is a separate diagnostic result, not a substitute for a foreground desktop play benchmark. Orca's embedded capture produced about 1 rendered frame per second in one interval despite its HUD showing 10–16 FPS; this is excluded from game performance claims. The HUD uses a clamped simulation delta and should not be used for benchmarking long stalls.

### Visual review and open gates

Screenshots confirm both rigged characters, held swords, PBR surfaces, dynamic lighting and the hangar render. Current presentation still needs refinement: floor tread scale is too large, light shafts have visible polygon boundaries, distant surfaces are dark, the procedural planet is soft, and combat pose/trail naturalness needs motion review. These observations are recorded without claiming final art quality.

Long manual duels, complete mouse input regression, audio listening/mix review, every wall/camera corner, and animation/foot-slip evaluation remain open. Phase 1 is not approved or complete. No mobile support was added.
