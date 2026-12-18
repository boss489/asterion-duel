# ASTERION 전투 개편 기록 · 2026-12-18

**후속 수정:** 보행 떨림과 공격 체중 이동을 수정했습니다. 최신 결과와 실제 브라우저 촬영은 [VALIDATION.md](VALIDATION.md), [동작 영상](artifacts/footwork-fix/motion-review.mp4)을 확인하세요. 아래 내용은 최초 개편 시점의 기록이며 당시 브라우저 차단은 이후 해제되었습니다.

게임 코드를 수정하고 수학·리그·충돌·입력 핸들러·AI 시뮬레이션을 검증한 개발본입니다. **브라우저 실행이 macOS 샌드박스에서 차단되어, 실제 게임 화면과 수동 플레이 검증은 완료되지 않았습니다.** AAA 품질이나 60 FPS 달성을 주장하지 않습니다.

## 결과물과 실행

- [변경 전 소스·테스트 백업](artifacts/combat-v2/source-before.tar.gz). 기존 에셋은 수정하지 않았습니다.
- 전체 게임: 이 프로젝트의 `src/`, `public/`, `index.html`. 기존 격납고, GLB 캐릭터, 검 디자인, UI 구성을 유지했습니다. 새 의존성을 추가하지 않았습니다.
- [오프라인 리그 연속 이미지 갤러리](artifacts/combat-v2/rig-review/index.html): 24개 공격 × 8개 시점 × 정면/측면/후면 = 576뷰. 원본 스킨 메시를 실제 코드로 변형해 CPU로 렌더링했습니다. **브라우저 스크린샷이나 플레이 영상이 아닙니다.** 방어 10개와 대기 6개도 포함합니다.
- [자동 테스트](artifacts/combat-v2/tests.txt), [프로덕션 빌드](artifacts/combat-v2/build.txt), [AI/CPU 측정](artifacts/combat-v2/simulation.json).
- [브라우저 차단 기록](artifacts/combat-v2/browser/report.json), [Chrome 시도](artifacts/combat-v2/browser/chrome-report.json).
- 실제 브라우저 촬영: `scripts/browser-combat-check.mjs`. 실행 가능한 환경에서 576개 공격 화면, 30개 방어 화면, 실제 전투 화면 2개 및 프레임 시간을 기록하도록 준비했습니다. 현재는 0장, 성능 결과는 `null`입니다.

```sh
npm run dev -- --port 5177
npm test
npm run build
node scripts/simulation-check.mjs
```

`http://127.0.0.1:5177`에서 플레이합니다. 사용 중인 포트는 Vite 출력에 표시됩니다.

| 입력 | 동작 |
| --- | --- |
| WASD / Shift | 이동 / 달리기. 공격할 때 이동 방향을 캐릭터 기준으로 변환 |
| LMB 짧게 누르고 떼기 | 방향별 검격 |
| LMB 0.48초 이상 유지 후 떼기 | 충전 공격 |
| 공격 중 LMB | 최대 5회 콤보 입력 예약. 이후 방향 입력 변경을 다음 검격에 반영 |
| E | 양손 강공격 |
| C | SPEED → BALANCED → POWER 순환, 실제 자세를 보간 |
| RMB | 공격 방향에 맞춘 방어. 실제 검 충돌 직전 180ms 이내의 새 입력은 패링 |
| Q / Space | 방향 회피 / 점프. 회피 종료 후 450ms 내 공격은 반격, 공중 공격은 내려찍기 |
| Tab / Esc / R | 락온 전환 / 일시정지 / 재시작 |
| F2 (개발 모드) | Combat Lab 열기 |

## 기존 문제와 변경

| 기존 문제 | 구현 |
| --- | --- |
| 보행 클립 위에 팔 IK와 3개 검 궤적을 얹어 몸통·발 동작이 빈약함 | 전신 핵심 자세와 공격별 6단계 타이밍. 골반·척추·흉곽·어깨·팔·손목에 시간차 적용 |
| 3회 고정 콤보, 매번 기본 자세를 경유 | 현재 포즈를 다음 공격의 첫 키로 저장. 검 방향, 손·발 위치, 골반 회전과 스타일을 함께 평가해 연결. 650ms 입력 버퍼 |
| 한 가지 방어, 보조 손은 손잡이와 무관 | 방어 10종 + 실제 블레이드 위치로 교차점을 구함. 주손을 기준으로 검을 배치하고 보조 손을 뒤쪽 그립에 IK로 고정 |
| 공격의 이동과 발 애니메이션이 별개 | 공격 루트 이동 곡선을 Rapier 캐릭터 컨트롤러에 전달. 실제 이동량으로 스텝 주기를 진행하고 지지 발의 월드 위치와 방향을 고정 |
| 충돌마다 같은 경직 | 머리, 좌우 어깨, 복부, 등, 다리, 강한 충격, 방어 붕괴의 반응. 충격 벡터, 몸통 기울기, 무릎 및 뒷걸음에 반영 |
| 단순 공격/방어 AI | 관찰 후 220–310ms 반응 지연, 접근·원형 이동·견제·페인트·취소 방어·패링·반격·후퇴·스타일 변경. 3개 성향 프로필 |
| 매 프레임 파티클/궤적 벡터 생성 | 800개 파티클과 양쪽 검의 궤적 샘플 재사용. 충돌/IK 스크래치 객체 재사용 |
| 공격자 뒤에 붙은 고정 구도 | 살아 있는 전투원 범위를 사용한 거리·중심 조절, 검 방향으로 작은 시선 이동, 강공격 FOV +1.8°, 최대 진동 0.045 |

검-신체 판정은 렌더링한 검의 이전/현재 위치를 사용합니다. 빠른 이동에 따라 분할 수를 늘리는 캡슐 스윕과, 검 전체 17개 지점의 지형 구체 스윕을 사용합니다. 한 공격당 한 번 피해, 지형 우선 차단, 후방/범위 밖 빗나감은 유지합니다. 블록, 패링, 흘리기, 대등한 공격의 240ms 검 맞대기, 강약 충돌 및 자세 붕괴를 구분합니다. 충돌하면 해당 공격의 진행을 끊고 접촉 방향에 따른 반동으로 전환합니다.

타격 효과는 실제 블레이드 속도로 궤적 농도와 스윙 음색을 바꿉니다. 기존 HRTF 공간 음향을 사용하며 블록/패링 음색을 구분합니다. Hit stop은 약 25–65ms, 패링 후 짧은 0.42배 감속을 적용합니다. Bloom 강도는 기존 0.25를 유지했습니다.

## 애니메이션 구조

- `moves.ts`: 24개 공격, 6개 대기, 10개 방어, 스타일, 전신 포즈와 타이밍/커브.
- `fighter.ts`: 상태 머신, 포즈 보간, 지연된 관절 체인, 콤보·루트 이동, 리그 구동과 IK.
- `ik.ts`: 길이를 보존하는 two-bone IK. 양손은 공통 그립 도달 가능 영역에 투영합니다.
- `combat.ts` / `collision.ts`: 검·신체·환경 스윕, 접촉점 및 충격 반응.
- `ai.ts`: 입력 장치를 읽지 않고 적의 상태·공격 동작·거리·자원을 관찰합니다.
- `debug.ts`: 개발 모드 전용 검사 UI. 프로덕션 JS에서 제외됨을 확인했습니다.

Root는 캐릭터 그룹, Hips는 원본 Hips, Spine/Chest/UpperChest는 원본 Spine/Spine1/Spine2에 대응합니다. 나머지는 기존 65개 Mixamo 관절을 사용합니다. 추가 프리미티브 캐릭터나 새 모델은 사용하지 않습니다.

이동 중 하체는 기존 Walk/Run 클립과 발 IK를 사용하고 상체는 전투 포즈를 유지합니다. 공격은 키프레임을 샘플링하고 골반·척추·흉곽·손·검을 순차적으로 진행합니다. 관절과 검의 회전은 Quaternion SLERP, 상태 변경은 현재 자세에서 감쇠 보간합니다. 주기 함수는 미세 호흡·체중 이동·검끝 흔들림에만 사용합니다. 원거리 비전투 Idle 캐릭터는 22m 이후 30Hz로 포즈를 갱신합니다.

물리 반응은 접촉 기반의 애니메이션 반동과 Rapier 이동을 결합한 방식입니다. 전신 래그돌이나 물리 관절 체인은 추가하지 않았습니다.

## 개발용 검사

F2 패널: 0.25배속, 일시정지, 1/60초 단위 진행(내부 120Hz), 공격/방어/대기 개별 재생, 자유 Orbit 카메라, 정면/측면/후면 전환, 관절, 검끝 궤적, 충돌 영역, 상태/단계/콤보/검속도/그립오차/발 고정 표시, 효과 끄기. 개별 동작 검사는 상대를 숨기고, 종료 버튼은 실제 결투 상태를 초기화합니다. 공격 검사에서 공중 내려찍기는 점프 궤적도 재생합니다.

브라우저가 실행 가능한 환경에서:

```sh
# Playwright가 설치되어 있으면 그대로 실행. 별도 설치 위치는 PLAYWRIGHT_MODULE로 지정.
node scripts/browser-combat-check.mjs
# 선택: GAME_URL, CHROME_EXECUTABLE
```

현재 설치된 Playwright 경로를 쓰는 예:

```sh
PLAYWRIGHT_MODULE=<설치된 playwright/index.mjs> node scripts/browser-combat-check.mjs
```

오프라인 진단 이미지 재생성(Python에 이미 설치된 NumPy, Pillow, Numba 사용):

```sh
node scripts/export-rig-review.mjs
python3 scripts/render-rig-review.py
```

## 검증 결과와 한계

35개 자동 테스트와 TypeScript/Vite 빌드가 통과했습니다. 실제 GLB를 사용해 모든 공격의 골반/무릎 변화, 검 이동, 그립 오차 <2mm, 고정된 발목의 프레임간 이동 <8mm, 검과 자신의 신체 캡슐 간 여유 >25mm를 검사했습니다. 이 값은 리그/수학 검사 기준이며 피부 메시의 모든 삼각형에 대한 충돌 검사를 뜻하지 않습니다. 24개 공격의 정면 방어, 패링, 한 번만 피해, 뒤쪽 빗나감, 검 맞대기, 스태미나 붕괴, 환경 차단, 카메라/이동 벽 충돌도 검사했습니다. 실제 진입점의 LMB/RMB 핸들러는 브라우저 없이 추출 실행해 짧은 입력, 충전 해제, 콤보 예약을 확인했습니다.

AI끼리 수행한 3개 CPU 시뮬레이션은 11.5–25.1초에 결투가 끝났고, 총 22회 신체 타격, 8회 패링, 2회 일반 방어를 기록했습니다. 접근, 측면 이동, 후퇴, 페인트, 회피, 반격 및 스타일 전환이 관측됐습니다. 이는 실제 사람이 조작한 플레이 테스트가 아닙니다.

Apple M5 / Node 24에서 두 캐릭터의 리그·AI·Rapier·충돌을 합친 1/120초 시뮬레이션 스텝은 기록된 실행에서 평균 0.138–0.154ms, p99 0.230–0.376ms였습니다. WebGL·그림자·SSAO·Bloom·음향을 제외한 수치입니다. **브라우저 FPS와 1% low는 측정하지 못했습니다.** GC/OS 지연을 포함한 최대값과 각 실행값은 JSON에 보존했습니다.

| 요청한 확인 항목 | 현재 확인 범위 |
| --- | --- |
| 발 이동, 골반/어깨 회전, 무릎과 무게중심 | 리그 수치 및 오프라인 3방향 연속 이미지 확인 |
| 검 궤적, 준비, 가속/감속 | 키프레임/속도 커브와 연속 이미지 확인. 실시간 체감 검증은 남음 |
| 콤보에서 기본 자세를 거치지 않음 | 전환 직전/직후 궤적 연속성 자동 검사 |
| 양손 손잡이 고정, 몸 관통 방지 | IK 및 신체 캡슐 수치 검사. 메시/갑옷의 미세 관통 수동 검토는 남음 |
| 발 미끄러짐 | 고정 구간 발목 검사. 급회전·상자 가장자리·경사면은 미검증 |
| 방향성 방어와 양쪽 검 반동 | 24개 정면 방어, 패링, 충돌/맞대기 검사. 실제 시각적 공방은 미검증 |
| 방향에 맞는 피격 | 충격 방향과 관절/자세 붕괴 테스트 |
| 적과 플레이어의 공방 | 공통 전투 코드를 쓰는 AI 대 AI 시뮬레이션. 사람의 조작감은 미검증 |
| 효과를 꺼도 검술 자체가 자연스러운가 | 효과 없는 리그 이미지 확인. 동작 감상/최종 아트 승인은 남음 |

남은 필수 확인: 실제 WebGL에서 모든 공격/콤보의 연속 움직임, Pointer Lock 및 마우스 조작, 카메라 구도·모든 장애물, 발/손/갑옷의 미세 관통, 사운드 청취, 난이도·스태미나·타격 리듬, 장시간 플레이와 실제 FPS. 현재 맵은 1대1이며 다수 적 구도의 실전 검증은 하지 않았습니다. 발은 평면 격납고의 접촉 고정을 우선하며 경사면 법선에 맞추는 지형 IK는 추가하지 않았습니다. 빌드는 기존 Three.js/Rapier를 포함한 큰 번들 경고를 출력합니다.

Chrome은 실행 직후 SIGABRT, 설치된 Chromium headless shell은 `bootstrap_check_in … Permission denied (1100)`로 종료되었습니다. 허용된 실행 환경에서 위 검증을 마치기 전까지 **전체 요청 완료 또는 Phase 1 완료로 간주하지 않습니다.**

## 공격 목록

선호 스타일은 설계 기준입니다. 방향 입력/상황/콤보에 따라 다른 스타일에서도 해당 동작을 사용하며, 자세 폭·양손 사용·회복과 기동성이 현재 스타일에 맞게 조정됩니다. 전후좌우는 캐릭터 기준입니다. 루트 이동은 거리와 장애물에 따라 줄어듭니다.

| # | 공격 | 선호 스타일 | 입력/연계 | 핵심 자세 순서 |
| --- | --- | --- | --- | --- |
| 1 | 사선 베기 | BALANCED | 기본 BALANCED | rear → coilR → cutR → endL → lowL |
| 2 | 물러나 올려베기 | BALANCED | 후진 / 사선 연계 | evadeL → lowL → rise → riseEnd → high |
| 3 | 전진 내려베기 | BALANCED | 전진 | high → roof → drop → buried → low |
| 4 | 좌측 횡베기 | BALANCED | 좌측 | rear → sideLoad → sideCut → sideExit → vertical |
| 5 | 우측 역횡베기 | BALANCED | 우측 | coilL → reverseLoad → reverseCut → reverseExit → rear |
| 6 | 좌측 대각 진입 | BALANCED | 전진 좌측 | sideLoad → coilR → crossL → endL → lowL |
| 7 | 우측 대각 진입 | BALANCED | 전진 우측 | coilL → roof → crossR → endR → rear |
| 8 | 좌후방 회피 반격 | SPEED | 후진 좌측 | evadeL → sideLoad → crossL → sideExit → point |
| 9 | 우후방 역반격 | SPEED | 후진 우측 | evadeR → coilL → crossR → endR → low |
| 10 | 질주 돌진 베기 | BALANCED | 달리기 | runLoad → coilR → runCut → endL → lowL |
| 11 | 공중 내려찍기 | POWER | 공중 | airborne → roof → drop → landing → buried |
| 12 | 회피 측면 반격 | SPEED | 회피 직후 | evadeR → lowL → rise → crossR → riseEnd |
| 13 | 직선 찌르기 | SPEED | SPEED 연계 | retract → pull → point → thrust → retract |
| 14 | 찌르기 회수 측면베기 | BALANCED | 찌르기 회수 연계 | retract → sideLoad → sideCut → sideExit → vertical |
| 15 | 양손 중량 베기 | POWER | E / 기본 POWER | brace → roof → hammerImpact → buried → landing |
| 16 | 충전 파쇄 베기 | POWER | LMB 유지 후 해제 | rear → roof → crossR → buried → landing |
| 17 | 패링 빈틈 찌르기 | SPEED | 패링 직후 | counterLoad → pull → counterCut → thrust → retract |
| 18 | 손목 회수 사선연격 | SPEED | 기본 SPEED | retract → coilR → cutR → endL → lowL |
| 19 | 교차 발바꿈 올려베기 | SPEED | SPEED 교차 연계 | retract → crossStep → reverseCut → backhand → retract |
| 20 | 낮은 양손 쓸어베기 | POWER | POWER 하단 연계 | evadeL → sweepLoad → sweepCut → sweepExit → lowL |
| 21 | 골반 반전 양손 올려베기 | POWER | POWER 올려베기 연계 | landing → lowL → rise → roof → high |
| 22 | 어깨 위 교차 파쇄 | POWER | POWER + E | coilL → reverseLoad → crossR → buried → low |
| 23 | 측면 통과 찌르기 | SPEED | SPEED 전진 | evadeL → pull → counterCut → thrust → sideExit |
| 24 | 후퇴 견제 역베기 | POWER | POWER 후진 | absorb → coilL → reverseCut → reverseExit → high |

## 방어 및 대기 목록

방어: 머리 위 상단, 좌측 상단 사선, 우측 상단 사선, 좌측 측면, 우측 측면, 좌측 하단, 우측 하단, 정면 찌르기 흘리기, 양손 버티기, 뒷걸음 충격 흡수.

대기: 낮게 내리기, 얼굴 앞 수직, 어깨 뒤 상단, 양손 중단, 검끝 겨누기, 몸을 틀고 뒤로 빼기.
