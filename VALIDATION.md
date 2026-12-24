# 방어 압박·붕괴 추격·강공격·반격 보상 — 2026-12-24 (최신)

[수정 전후 영상과 반격 보상 화면](artifacts/guard-pressure-20261224/index.html). 기준 코드는 `e5c4a1c`이며, 원본 소스는 `artifacts/guard-pressure-20261224/before-code.tar`에 보관했습니다.

## 직접 참고한 두 게임

- **세키로**: [공식 Steam 페이지](https://store.steampowered.com/app/814380/)의 **Gameplay 101 Trailer** 중 164–172초를 프레임으로 다시 확인했습니다. 머리 위로 크게 준비하는 공격, 가까운 검 교환, 몸을 낮춘 뒤 이어지는 대응을 참고했습니다. 영상에는 자세 HUD가 없어 게이지 규칙은 [Activision 공식 전투 설명](https://support.activision.com/sekiro/articles/sekiro-shadows-die-twice-game-mechanics)에서 확인했습니다. 막기/튕겨내기로 자세를 압박하고, 자세 붕괴가 공격 기회가 되며 이후 회피로 복귀하는 흐름을 참고했습니다.
- **Sifu**: [공식 Steam 페이지](https://store.steampowered.com/app/2138710/)의 **Gameplay Teaser** 중 52.5–53.83초를 다시 확인했습니다. 짧게 몸을 비킨 뒤 가까운 무릎 반격으로 이어지는 장면입니다. [Sloclap 개발자의 전투 설명](https://blog.playstation.com/2021/11/18/how-sifus-kung-fu-combat-works/)에서 방어 누적에 따른 구조 붕괴, 회피·패링과 공격 사이의 전환을 확인했습니다.
- 기존에 확보한 영상을 사용했고 소리는 청취하지 않았습니다. 아래 수치와 찌르기 선택은 현재 게임의 검 길이·충돌·속도에 맞춘 조정이며 원작 수치나 애니메이션 에셋을 복제한 것이 아닙니다.

## 반영한 네 가지

1. **방어 압박과 경고**: 막기/피격 후 기력·균형 회복을 1.2초 지연합니다. 방어 유지 중에는 균형 압박이 줄지 않고, 방어를 풀면 지연이 끝난 뒤 초당 10 회복합니다. 70 이상이면 위험 문구와 주황 게이지, 100 또는 기력 고갈이면 붕괴입니다. 높은 압박에서 몸을 조금 낮추되 검의 실제 방어 조준은 유지합니다.
2. **붕괴 뒤 추격**: AI가 일반 결정 대기보다 붕괴 틈을 우선합니다. 막힌 검의 회수 동작을 마친 다음 기존 직선 찌르기를 연결합니다. 실제 검이 닿아야 피해를 주며, 맞힌 뒤에는 연격을 끊고 다음 공격에 최소 1초 간격을 둡니다. 피해자는 기력 최소 30으로 다시 행동할 수 있습니다. 일반 피격 중인 상대에게 AI가 새 연격을 예약하지 않게 했습니다.
3. **방어에 강공격 섞기**: 상대 압박 35 이상에서 강공격을 섞습니다. 보통 방어 2–3회 뒤입니다. 기존 큰 준비 동작과 상단 문구·표적 표시·다수전 목록으로 예고합니다. 강공격 헛치기는 AI가 다음 공격으로 즉시 연결하지 못하며 회수 동작을 마쳐야 합니다.
4. **성공한 반격의 보상**: 정밀 회피로 얻은 반격을 같은 상대에게 실제로 적중시키면 내 압박 35 회복, 반격 기력 비용 반환, 상대 압박 추가 35입니다. 일반 반격의 기본 압박 13과 합쳐 48이 됩니다. 상대 압박이 100에 닿으면 붕괴합니다. 헛공격·방어당한 반격·다른 대상·일반 연격으로 재생한 동일 동작에는 보상이 없습니다.

## 확인 결과

- `npm test`: **80개 통과**. [로그](artifacts/guard-pressure-20261224/tests-final.log). 네 캐릭터 각각 최대 45초의 실제 전투 함수에서 방어 경고·붕괴·체력 피해를 확인했습니다. 붕괴 후 빠른 찌르기 1회 적중 및 재회피 가능, 강공격 준비/헛친 뒤 회수, 반격 보상 조건, 기존 다수전·벽 충돌·손/발·포스·입력 회귀 검사를 포함합니다.
- `npm run build`: 성공. [로그](artifacts/guard-pressure-20261224/build-final.log). 기존 대형 번들 경고는 남아 있습니다.
- **동일한 시작 조건·난수·RMB 유지, 10초 비교**: 수정 전은 방어 11회 후에도 체력 100, 수정 후는 강공격과 붕괴 후 실제 찌르기로 체력 **82**였습니다. 최종 저장 샘플은 9.79초입니다. [이전 결과](artifacts/guard-pressure-20261224/before/report.json), [이후 결과](artifacts/guard-pressure-20261224/after/report.json). 의도적으로 가만히 방어한 한 가지 조건의 비교이며 평균 전투 시간은 아닙니다.
- **실제 RMB → RMB 유지 중 LMB 클릭**: 압박 75에서 회피 성공 뒤 반격 1회 적중, 내 압박 즉시 35 감소, 상대 압박 40 → 88, 체력 100 / 76. 회피만 성공한 시점에는 압박 75를 유지했습니다. [결과](artifacts/guard-pressure-20261224/counter/report.json).
- Chrome headless 화면에서 강공격 준비 → 방어 압박 경고 → 몸이 낮아지는 붕괴 → 찌르기 적중 → 방어 복귀와 회피 후 반격 장면을 직접 확인했습니다. 두 최종 녹화의 페이지 오류는 0건입니다. 반격 녹화에서는 매 프레임 발 오차 2mm 미만, 손 오차 3mm 미만을 검사했습니다.
- 녹화는 **1280×800, 24fps, 무음, 120Hz 수동 고정 시뮬레이션**입니다. 화면의 FPS는 이 검증의 성능 측정값으로 사용하지 않습니다. 실시간 입력 지연이나 슬로 모션 체감에 대한 검증도 아닙니다.

로컬 서버: `http://127.0.0.1:5177`. 이번 변경은 아직 공개 배포하지 않았습니다. 장시간 직접 플레이와 사운드 청취는 남아 있습니다. 다수전에서 이미 시작된 다른 적의 공격은 계속 실제 충돌하므로 연속 피격이 가능하며, 모든 무기·거리 조합의 추격 성공을 보장하지 않습니다.

---

# 간파 회피·근접 반격 — 2026-12-24 (이전 기록)

[수정 전후 영상·회피 후 상대의 동작·참고 영상 구간](artifacts/precision-evade-20261224/index.html).

## 직접 확인한 자료

- [Sifu 공식 Steam 배포 페이지](https://store.steampowered.com/app/2138710/)의 **Sifu Gameplay Teaser**(80.87초)를 내려받아 전체를 8초 간격으로 살펴본 뒤 관련 구간을 촘촘히 확인했습니다. 44–46초의 낮게 몸을 숙이는 동작, 52.5–54.5초의 짧은 상체 이동과 가까운 무릎 반격을 참고했습니다. 맨손 전투의 무게 이동을 검술에 맞춰 새 포즈로 작성했으며, 이 영상에서 게임의 입력 타이밍이나 판정 수치를 추정하지 않았습니다.
- [Sloclap 개발자의 Sifu 전투 설명](https://blog.playstation.com/2021/11/18/how-sifus-kung-fu-combat-works/)은 방어·패링·몸을 비키는 회피의 차이를 설명합니다. [스텔라 블레이드 공식 전투 가이드](https://www.playstation.com/en-us/games/stellar-blade/stellar-blade-beginners-guide-to-combat/)의 마지막 순간 회피로 거리를 유지하고 반격하는 설계도 참고했습니다.
- 스텔라 블레이드 Steam 출시 영상도 내려받아 일부 장면을 확인했으나 정밀 회피를 확정할 장면은 찾지 못했습니다. 이 게임의 동작을 영상에서 직접 확인했다고 주장하지 않습니다. 영상 소리는 청취하지 않았으며 외부 모델·애니메이션 에셋은 추가하지 않았습니다.

## 구현

- 가까운 정면 상대가 공격 준비 끝 180ms 이내 또는 타격 중일 때 RMB를 새로 누르면 기력 8로 짧게 비킵니다. 횡베기는 뒤·옆으로, 찌르기는 옆으로 발을 옮깁니다. 무기 길이에 맞춰 뒤로 빼는 거리를, 공격 속도에 맞춰 자세 유지 시간을 조정합니다. 검은 몸 옆으로 거두고 상체를 뒤로 틉니다.
- 실제 렌더링된 검과 신체 캡슐 사이의 **swept collision**을 그대로 사용합니다. 16cm 이내로 스친 기록이 있고 해당 공격의 타격 구간 전체를 피해 없이 넘겨야 성공입니다. 중간에 잠깐 빗나갔다가 뒤에 닿는 경우도 피해를 받습니다. 무적 시간을 추가하지 않았습니다.
- 성공 시 기력 8을 돌려받고 0.75초의 기존 일섬 반격 기회가 열립니다. 상대는 현재 동작을 끝까지 수행하며 예약·포스 후속 연격이 취소됩니다. 성공 순간 화면 정지는 0초, 짧은 슬로 모션은 0.16초입니다. 금속 불꽃을 없애고 기존 회피 음원을 연결했습니다.
- RMB를 유지하면 기존 일반 방어입니다. 누르고 있는 동안 회피가 재발동하지 않습니다. 실제 이동은 기존 Rapier 캐릭터 컨트롤러를 통과하므로 벽을 관통하지 않습니다.

## 확인 결과

- `npm test`: **74개 통과**. [로그](artifacts/precision-evade-20261224/tests-final.log). 실제 가까운 칼날 회피·전용 반격 1회 적중·늦은 입력·공간이 막힌 이동·회피 도중 후속 신체 접촉·먼 헛공격·기력 부족·후방 공격·버튼 유지·재시작 초기화·포스 중단을 검사합니다. 실제 게임 이동 함수에서 네 캐릭터의 회피 체력 유지, 발 오차 2mm 미만 및 손 오차 3mm 미만을 확인했습니다. 기존 일반 방어·연격·다수전 검사도 통과했습니다.
- `npm run build`: 성공. [로그](artifacts/precision-evade-20261224/build-final.log). 기존 큰 번들 경고가 남아 있습니다.
- Chrome headless에서 실제 **RMB 누르기 → RMB 유지 중 LMB 클릭**으로 간파 회피 1회 후 일섬 1회 적중, 체력 **100 / 76**, 페이지 오류 **0건**을 확인했습니다. 일반 방어 3타 연결과 바스티온 후퇴 강공격도 같은 녹화에서 확인했습니다. [결과](artifacts/precision-evade-20261224/after/report.json).
- 장검의 베기·반대 베기·찌르기·내려베기 및 여러 무기 길이를 탐색했습니다. 가까운 거리의 빠른 찌르기나 넓은 역방향 베기에는 피격될 수 있습니다. 모든 공격에 같은 시점의 입력이 성공한다는 보장은 없습니다. 몸에 닿는 공격을 무시하도록 보정하지 않았습니다.
- 직접 확인한 화면에서 상체를 뒤로 비키며 검을 옆으로 거두고, 짧은 스텝 뒤 반격으로 복귀하는 흐름을 확인했습니다. 녹화는 1280×800, 120Hz 고정 시뮬레이션, 24fps, 무음입니다. 수동 프레임 진행 영상이므로 실시간 성능·슬로 모션 체감 자료가 아닙니다.

로컬 서버: `http://127.0.0.1:5177`. 공개 배포는 `main` 푸시 후 기존 GitHub Actions에서 테스트·빌드를 거쳐 실행됩니다. 장시간 직접 플레이, 사운드 청취, 모든 공격·거리 조합의 밸런스 검증은 남아 있습니다.

---

# 방어 뒤 공방 연결·미반영 발 정렬 보완 — 2026-12-24 (이전 기록)

[수정 전후 9.5초 영상·실제 마우스 방어·참고 자료](artifacts/guard-flow-20261224/index.html).

## 직접 조사한 자료

- [라이즈 오브 더 로닌 공식 시스템 페이지](https://www.teamninja-studio.com/ronin/us/system/)의 **Battles with powerful enemies**(9.61초)와 **Counterspark**(4.04초)를 로컬에 받아 실제 프레임을 확인했습니다. 각각 전체 구간을 초당 4·6프레임 연속 화면으로 검토했습니다. 검 충돌 후 팔과 어깨가 돌아가고, 무게를 다시 받으며 다음 공방으로 복귀하는 흐름을 참고했습니다. [원본 영상 주소와 확인 범위](artifacts/guard-flow-20261224/references/sources.json).
- [고스트 오브 쓰시마: Mastering the katana](https://blog.playstation.com/2020/06/23/ghost-of-tsushima-mastering-the-katana/)의 개발자 설명에서 입력 반응과 애니메이션 연결, 일반 방어·패링·정확한 패링의 차이를 참고했습니다. 이 게임에서 내려받아 살펴본 짧은 영상은 도입 화면이므로 전투 동작의 근거로 사용하지 않았습니다.
- 로닌의 동작을 그대로 복제한 것은 아니며, 외부 게임의 모델이나 애니메이션 에셋은 제품에 추가하지 않았습니다. 이번 영상 검토에서 소리 청취는 하지 않았습니다.

## 문제와 수정

1. 일반 방어에도 공격자를 피격 경직 상태로 바꾸면서 예약된 연격을 지우고 있었습니다. 이제 현재 검의 타격 판정은 즉시 끝내고, 접촉 자세에서 **0.18초 / 강공격 0.26초**의 반동·회수 동작으로 넘어갑니다. 예약한 일반 공격은 회수 후 이어집니다. 포스 자동 연격은 방어에 막히면 기존처럼 중단됩니다.
2. 일반 방어의 화면 정지는 **0.018초**, 정확한 패링은 **0.055초**로 구별했습니다. 패링·피격의 자세 무너짐도 충돌 순간 자세에서 시작해 갑자기 대기 자세로 바뀌지 않도록 했습니다. 정확한 패링은 연격 예약을 취소하고 전용 반격 기회를 줍니다.
3. AI는 가까운 상대에게 막혔을 때 기력이 충분하면 최대 3타까지 좌우 공격을 이어갑니다. 기존 최대 동시 공격자 수, 기력 소비와 실제 검 충돌 규칙은 유지됩니다.
4. 전후 영상 검사에서 두 번째 올려베기를 방어할 때 체력이 줄어드는 문제를 발견했습니다. 플레이어 방어 자세가 상대의 전 프레임 검 위치를 사용하고 있었습니다. 물리 이동을 반영한 뒤 공격 자세를 먼저 계산하고 방어 자세가 이를 따르도록 바꿨습니다. 실제 게임 함수를 사용하는 회귀 검사도 추가했습니다.
5. 앞선 기록에 남긴 후퇴·측면 강공격 발 정렬을 수정했습니다. 두 번째 공격 스텝 뒤 발 교대가 늦어지거나 재시작되던 부분을 고쳤고, 가속으로 지지 다리가 과하게 벌어지기 전에 들린 발을 빨리 착지시킵니다. 지지 발 위치를 미끄러뜨리는 방식은 사용하지 않습니다.

## 확인 결과

- `npm test`: **69개 통과**. [로그](artifacts/guard-flow-20261224/tests.log). 일반 방어 후 연격 유지·막힌 타격의 추가 피해 차단·AI 3타 제한·실제 이동과 밀려남 중 3연속 방어를 검사합니다. 아스테리온의 27개 공격을 전후좌우 이동으로 검사하고, 충전·후퇴 강공격은 나머지 세 캐릭터도 같은 네 방향에서 검사했습니다. 발 IK 목표 오차는 각 프레임 2mm 미만입니다. 기존 지지 발 고정·보행·손 IK·패링 반격·벽 충돌·포스 중단·다수전 검사도 통과했습니다.
- `npm run build`: 성공. [로그](artifacts/guard-flow-20261224/build.log). 기존 큰 번들 경고가 남아 있습니다.
- 동일한 예약 입력으로 촬영한 일반 방어 장면: 수정 전에는 첫 타 방어 후 경직으로 연격이 끝났고, 수정 후에는 **3타 모두 방어, 플레이어 체력 100 유지**입니다. [전](artifacts/guard-flow-20261224/before/report.json) · [후](artifacts/guard-flow-20261224/after/report.json).
- 별도 Chrome headless 장면에서 **실제 오른쪽 마우스 버튼을 유지**했습니다. 첫 공격만 검사에서 시작시키고 후속 공격은 실제 AI가 선택했습니다. **3연속 방어·체력 100·페이지 오류 0건**을 확인했습니다. [AI 결과](artifacts/guard-flow-20261224/ai/report.json).
- 패링 장면은 **패링 1회 → 일섬 1회 적중, 체력 100 / 76**입니다. 바스티온 후퇴 강공격 장면의 발 오차는 수정 전 기록에서 최대 약 14cm였고, 수정 후 촬영의 매 프레임에서 2mm 미만을 확인했습니다. 세 장면의 연속 화면을 직접 검토했습니다.
- 촬영은 **1280×800 / 120Hz 고정 시뮬레이션 / 24fps / 무음**입니다. 프레임을 기다리며 촬영하므로 실시간 성능 자료가 아닙니다. 개발 서버 `http://127.0.0.1:5177`에서 확인할 수 있습니다.

위 구현 검증은 로컬에서 수행했습니다. 공개 배포는 `main` 푸시 후 기존 GitHub Actions에서 테스트·빌드를 거쳐 실행됩니다. 장시간 직접 조작·사운드 청취·다른 기기 성능과 새 AI 연격의 장기 대전 밸런스는 미검증입니다. 아래 이전 기록의 후퇴 강공격 발 정렬 미반영 항목은 이번 수정으로 보완했습니다.

---

# 외부 영상 참고 반격·이동 검술 — 2026-12-24 (이전 기록)

[수정 전후 영상·실제 마우스 반격·네 캐릭터 자세](artifacts/reference-combat-20261224/index.html).

## 직접 확인한 영상과 적용

| 공식 배포처의 영상 | 집중 확인 구간 | 관찰과 적용 |
| --- | --- | --- |
| [Onimusha: Warlords Trailer_No Rating](https://store.steampowered.com/app/761600/) | 1:02.75–1:05.75 | 방어 직후 짧게 파고드는 수평 베기. 반격의 긴 준비를 줄이고 전진하는 일섬으로 변경했습니다. |
| [Sekiro — Gameplay 101 Trailer](https://store.steampowered.com/app/814380/) | 2:48–2:51 | 몸 가까이에서 검을 튕겨내고 바로 되치는 연결. 패링 직후 받쳐 든 자세와 짧은 회수, 방어 유지 중 즉시 반격 입력을 적용했습니다. |
| [Jedi Academy Gameplay](https://store.steampowered.com/app/6020/) | 0:00–0:02.5, 0:20.5–0:23.5 | 공중 자세와 방향 전환, 베는 동안의 횡이동·거리 변화·몸통 회전. 가벼운 공격의 이동과 발 교대, 달리기·공중·착지 자세에 반영했습니다. |

Steam에 게시된 영상 스트림을 로컬 검사 자료로 저장하고 `video-understanding`으로 실제 프레임을 확인한 뒤, 주요 구간을 초당 6프레임의 연속 화면으로 다시 검토했습니다. 영상 제목·원본 주소는 [sources.json](artifacts/reference-combat-20261224/references/sources.json)에 기록했습니다. 제다이 아카데미 장면은 양날검 전투이며 이동 원리를 기존 단일 무기에 맞춰 적용했습니다. 영상 전체 시청이나 소리 청취를 주장하지 않습니다. 외부 게임의 애니메이션·캐릭터 파일을 제품에 포함하지 않았습니다.

## 변경

- 반격 준비 시간: 균형형 기준 **0.210초 → 0.125초**. 몸 가까운 준비에서 전진하며 가르는 경로로 변경했습니다. 기본 피해 24·기력 12는 유지합니다. 실제 반격 적중의 짧은 정지는 0.075초로 설정했습니다.
- 패링 성공 직후 왼쪽 버튼을 누르는 순간 반격합니다. 오른쪽 방어 버튼 유지 중에도 발동하고, 왼쪽 버튼을 뗄 때 추가 공격이나 충전 공격이 발생하지 않습니다. 반격 창이 만료되면 기존 클릭/길게 충전 조작으로 돌아갑니다.
- 가벼운 베기의 이동 입력 속도는 기본 0.55→1.45m/s, 질주 베기는 2.1m/s로 조정했습니다. 스타일·캐릭터 이동 배율과 기술 자체 전진량은 별도로 적용됩니다. 강공격의 입력 이동 속도는 0.55m/s입니다. 타격 중 방향 보정 범위는 가벼운 공격에서 약 33도로 넓혔습니다.
- 이동 공격은 교대 보행과 몸통 회전을 연결합니다. 기술의 실제 남은 전진량으로 착지점을 예측해 순간 가속을 그대로 연장했을 때 생기던 과도한 보폭을 줄였습니다. 정지 상태의 공격은 기존 앞발 지지 타이밍을 사용합니다.
- 달릴 때 검을 몸 가까이 낮추고, 점프 상승 때 다리를 모았다가 하강 때 펴며 착지 후 짧게 무게를 받습니다.

## 검사

- `npm test`: **66개 통과**. [로그](artifacts/reference-combat-20261224/tests.log). 27개 공격의 기존 리그·검 충돌 검사를 유지하고, 가벼운 공격은 전후좌우 이동 중 발 IK 도달 범위를 검사합니다. 강공격은 기존 전진 검사 범위입니다. 방어 버튼 유지 중 반격, 버튼을 뗄 때 중복 공격 방지, 반격 창 만료, 점프 자세·착지 회복, 실제 게임 이동 함수의 가벼운/강공격 속도 차이와 감속을 추가했습니다.
- `npm run build`: 성공. [로그](artifacts/reference-combat-20261224/build.log). 기존 대형 번들 경고가 남아 있습니다.
- Chrome headless에서 전후 각각 12.5초의 반격·일반 연격·포스·대검 포스와 7초의 횡이동 연격·질주 공격·점프 착지를 촬영했습니다. 주요 연속 프레임을 직접 비교했습니다. [공격 결과](artifacts/reference-combat-20261224/after/report.json) · [이동 결과](artifacts/reference-combat-20261224/after/movement.json).
- 별도 2.5초 장면에서 **실제 마우스 오른쪽 버튼을 유지한 채 왼쪽 버튼을 클릭**했습니다. 실제 Rapier·검 충돌로 패링 1회→반격 1회 적중, 플레이어 체력 100, 상대 체력 76, 공격 입력 1회를 확인했습니다. [결과](artifacts/reference-combat-20261224/parry.json). 최초 검사에서는 개발용 OrbitControls가 입력을 함께 받아 `setPointerCapture` 오류가 발생했습니다. 검사 카메라 조작을 끈 뒤 재실행했고 최종 페이지 오류는 0건입니다.
- 네 캐릭터의 반격 진입·회수 8개 자세에서 손·발 IK 오차 5mm 미만, 페이지 오류 0건입니다. [결과](artifacts/reference-combat-20261224/poses/report.json).
- 촬영은 **1280×800 / 120Hz 시뮬레이션 / 24fps / 무음**입니다. 프레임을 기다리며 촬영한 영상으로, 표시 FPS나 영상 길이를 실시간 성능 측정으로 사용하지 않습니다.

## 남은 한계

장시간 직접 조작, 오디오 청취, 다른 기기 성능과 이동 공격 속도 변화의 대전 밸런스는 미검증입니다. 강공격 전체의 측면·후진 조합이 통과한 것은 아닙니다. 기존 `retreat-cleave`를 계속 측면/후진 입력하며 실행하면 발 IK 목표 오차가 남습니다. 수정 전 `ea6fd80` 소스로도 각각 약 5cm/16cm를 재현했으며 이번 가벼운 공격 이동 수정에서 해결했다고 주장하지 않습니다. 발 IK 오차는 신발 메시 전체의 지면 접촉을 보증하지 않습니다.

무기 메시·캐릭터 제원·피해 판정 방식은 그대로이며 신규 의존성은 없습니다. 이번 작업은 로컬 수정이며 공개 배포하지 않았습니다. Phase 1 완료 승인을 대신하지 않습니다.

---

# 패링 반격·공격 연결·연격 개선 — 2026-12-23 (이전 기록)

[수정 전후 영상과 실제 패링 반격, 네 캐릭터 자세](artifacts/combat-flow-20261223/index.html).

- **패링 반격:** 기존 직선 찌르기를 검을 걷어 올린 뒤 몸통을 틀어 깊게 가르는 동작으로 변경했습니다. 패링 성공 직후 기존 반격 입력 창에서 왼쪽 클릭으로 발동하며, 적중 시 `패 링 반 격` 문구를 표시합니다. 피해 24·기력 비용 12는 유지하고 동작 시간과 발 디딤 방향은 새 베기에 맞췄습니다.
- **일반 공격:** 인접 자세를 이용해 손·보조 손의 경로를 제한된 곡선으로 보간합니다. 연격 전환 때 진행 중인 발 디딤을 취소하지 않아 들린 발이 갑자기 바닥으로 내려오던 현상을 수정했습니다. 일반 올려베기·내려베기와 빠른 사선연격의 준비·타격·회수 자세를 크게 잡았습니다.
- **포스 연참:** 기존 기본기 재사용을 전용 사선베기 → 반전 올려베기 → 머리 위 종결베기로 교체했습니다. 전신 공격 정의는 총 27개이며 기존 24개 인덱스는 유지됩니다. 기존 포스 비용 45, 강화 피해 규칙·자동 회복·중단 규칙을 사용합니다. 새 궤적과 시간은 달라졌으므로 실제 거리별 조작감은 플레이 피드백이 필요합니다.
- **잔상:** 실제 움직인 검의 궤적만 기록하고, 끝부분과 최신 궤적을 밝게 하며 안쪽·오래된 궤적은 점차 흐려집니다. 공격이 바뀌면 이전 잔상을 이어 붙이지 않습니다. 포스는 보라색, 반격은 옅은 청백색으로 구분합니다.
- **참고:** [Ghost of Tsushima 공식 개발 글](https://blog.playstation.com/2020/06/23/ghost-of-tsushima-mastering-the-katana/)과 [Rise of the Ronin 공식 시스템 설명](https://teamninja-studio.com/ronin/us/system/)을 검색했습니다. 후자의 공식 Counterspark·Martial Skill 클립을 연속 프레임으로 확인해 발 디딤·몸통 회전·공격 준비와 후속 타격의 리듬을 참고했습니다. 외부 게임의 애니메이션 에셋을 가져오지 않았습니다.
- **자동 검사:** `npm test` **63개 통과**, `npm run build` 성공. [테스트 로그](artifacts/combat-flow-20261223/tests.txt) · [빌드 로그](artifacts/combat-flow-20261223/build.txt). 손 경로의 단계 경계 연속성, 걷기/연격 중 발 디딤 유지, 실제 패링→반격 및 입력 창 만료·거리 밖 빗맞음, 잔상 감쇠·정지·공격 전환을 추가 검사했습니다. 기존 검 충돌·방어·벽·다수전 검사가 통과했으며 포스 연참은 실제 검 접촉 3회로 대상 체력 100→28을 확인했습니다. 네 캐릭터의 새 반격·연참에서도 표시 정점·바닥 침범·리그 연결 검사를 통과했습니다. 기존 큰 번들 경고는 남아 있습니다.
- **브라우저:** Chrome headless에서 동일 입력 시나리오의 전후 12.5초 영상을 만들고 주요 연속 프레임을 직접 비교했습니다. 별도 2.5초 장면은 실제 전투·Rapier·검 충돌 함수로 패링 1회→전용 반격 1회 적중을 확인했습니다. 플레이어 체력 100, 상대 체력 76, 브라우저 오류 0건입니다. [충돌 재현 결과](artifacts/combat-flow-20261223/parry.json). 네 캐릭터의 반격·종결 자세에서도 손잡이와 발 IK 오차 5mm 미만을 확인했습니다. [자세 결과](artifacts/combat-flow-20261223/poses/report.json). 촬영은 120Hz 시뮬레이션 / 24fps / 무음이며 실시간 성능 측정이 아닙니다.
- **범위:** 캐릭터·무기 제원 파일은 이번 작업 전과 동일하고, `Fighter`의 무기 메시 생성 코드는 변경하지 않았습니다. 기존 광선검과 앞서 수정한 바스티온 금속 대검을 유지합니다. 신규 의존성이나 공개 배포는 없습니다.

장시간 직접 조작, 사운드 청취, 다른 기기 성능과 최종 시각 품질 승인은 남아 있습니다. Phase 1 완료 승인을 대신하지 않습니다.

---

# 바스티온 대검 형태 개선 — 2026-12-23 (이전 기록)

- **대상 정정:** 처음에 요청 대상을 아스테리온의 광선검으로 잘못 해석했습니다. 사용자 정정에 따라 아스테리온을 원래 원통형 광선검·발광·1.12m 길이·5cm 폭으로 복구하고, 바스티온의 대검에만 변경을 적용했습니다. 앞선 `artifacts/longsword-20261223/` 자료는 폐기한 시안 기록입니다.
- **수정:** 기존 발광 직육면체 대검을 넓은 금속 양날, 중앙 능선, 뾰족한 검끝과 얇은 주황색 에너지 날로 변경했습니다. 대검 비례에 맞는 어두운 가드·칼날 연결부·폼멜을 추가했습니다. [전후 비교와 광선검 복구 화면](artifacts/greatsword-20261223/index.html).
- **충돌:** 기존 대검 길이 1.42m, 최대 폭 15cm, 공격력과 사거리를 유지합니다. 기존 검 중심선 기반 swept collision을 사용하며 테이퍼를 따라 반경이 바뀌는 정밀 메시 충돌은 아닙니다. 손잡이 위치와 손 IK도 유지됩니다.
- **검사:** `npm test` **59개 통과**, `npm run build` 성공. [테스트](artifacts/greatsword-20261223/tests.txt) · [빌드](artifacts/greatsword-20261223/build.txt). 바스티온에게만 새 메시가 표시되는지, 아스테리온의 원통형 광선검·길이·폭·광량이 복구됐는지 검사합니다. 새 대검 정점·노멀, 베기·역베기·찌르기 중 렌더링과 충돌 중심선의 양 끝 일치, 최대 폭, 캐릭터 전환도 검사했습니다. 기존 피격·방어·패링·벽 충돌 검사도 통과했습니다. 기존 큰 번들 경고는 남아 있습니다.
- **화면:** Chrome headless에서 대검 대기·근접·베기·방어·포스와 다른 세 무기의 전환을 촬영했습니다. 아스테리온의 원래 광선검 복구와 대검 전체 윤곽을 직접 확인했습니다. 강공격·방어·포스의 [6초 영상](artifacts/greatsword-20261223/motion.mp4)과 연속 프레임도 확인했으며 JavaScript 오류는 0건입니다. 영상은 120Hz 시뮬레이션을 24fps로 촬영한 것으로 성능·오디오 검증 자료가 아닙니다. 모든 캐릭터·무기 제원 파일이 작업 전과 정확히 같은 것도 확인했습니다.

장시간 직접 플레이·사운드 청취·다른 기기의 성능은 이번 검사 범위에 포함하지 않았습니다. 신규 의존성이나 공개 배포는 없습니다. Phase 1 완료 승인을 대신하지 않습니다.

---

# 화면·검술 자세·방향 전환 개선 — 2026-12-23 (이전 기록)

창을 띄우지 않는 Chrome에서 기존 게임을 실행하고, 화면 기록 → 수정 → 같은 구도의 재촬영을 반복했습니다. 아래 과거 항목의 브라우저 차단은 당시 환경 기록이며, 이번 실행에서는 해소됐습니다. [수정 전후 비교와 동작 영상](artifacts/visual-pass-20261223/index.html).

## 화면에서 확인한 문제와 수정

- **캐릭터와 무기:** 바스티온의 어두운 갑옷이 배경에 묻혔습니다. 기존 텍스처의 색 강도·금속성·거칠기와 전면 보조 조명을 조정했습니다. 닉스·바스티온의 넓은 검은 중심 발광과 외곽 광량을 낮췄습니다. 실제 검의 크기와 충돌 궤적은 유지됩니다.
- **격납고:** 상세 바닥 패널의 윗면이 구조물 바닥보다 5mm 낮아 가려져 있었습니다. 패널 윗면을 구조물 위 5mm로 배치하고, 별도 텍스처 반복과 약한 노멀로 무늬 크기를 줄였습니다. 바닥 안내선은 계속 보입니다. 경계가 드러나던 반투명 원뿔 광선 두 개를 제거했습니다.
- **세검:** 이리스의 BALANCED 대기 자세는 1.3m 이상 거리에서 기존 한손 겨눔 자세를 사용합니다. 기본 찌르기, 근접 자세, 방어와 POWER 스타일은 기존 경로를 사용합니다.
- **방향 전환:** 기존에는 몸을 30도 돌려도 발의 회전이 거의 0도로 남았습니다. 발목 위치뿐 아니라 방향 차이를 검사해 한 발씩 다시 디딥니다. 지지 발 고정, 좌우 30/90도 회전, 정지 후 불필요한 발 디딤 방지를 회귀 검사했습니다.
- **검증 스크립트:** 미리보기로 숨겨진 편성 선택기에 접근하다 멈추던 검사를 수정했습니다. 실제 키보드 이동 검사는 고정된 400ms 대신 이동 발생을 기다리므로 첫 렌더링 지연에 영향을 덜 받습니다.

## 실행 결과

- `npm test`: **58개 통과**. [로그](artifacts/visual-pass-20261223/tests.txt). 제자리 회전과 세검 자세에 대한 회귀 검사 2개를 추가했습니다. 기존 리그·발/손 IK·24개 공격·실제 검 충돌·다수전 검사도 통과했습니다.
- `npm run build`: 성공. [로그](artifacts/visual-pass-20261223/build.txt). 기존 큰 번들 경고는 남아 있습니다.
- **편성 및 전투:** 네 캐릭터 메시와 무기 길이, 1대1/2/3, 키보드 이동·T·Tab·F·Escape·R, 일시정지·재개, 전원 제압 조건을 실제 브라우저에서 확인했습니다. 30초 고정 시간 다수전 시뮬레이션에서 동시 공격 최대 2명, 최소 적 간격 0.80m, 적 아군 피해 없음, 실제 피격을 확인했습니다. [결과](artifacts/roster/report.json).
- **실제 입력:** 마우스 공격·방어, Q 회피와 Space 점프를 확인했습니다. [실행 결과와 성능](artifacts/visual-pass-20261223/live.json). 두 브라우저 검사에서 JavaScript 오류는 0건입니다.
- **시각 검토:** 네 요원의 정면/측면 대기와 대표 공격 6프레임씩, 제자리 회전 전후를 촬영하고 주요 자세를 직접 비교했습니다. 이동·달리기·강공격·돌진·연격 등 11개 시나리오의 [18.25초 영상](artifacts/visual-pass-20261223/motion/motion-review.mp4)을 생성하고 대표 연속 프레임을 확인했습니다. 영상은 120Hz 시뮬레이션을 24fps로 촬영한 것이며 성능 측정이나 오디오 검증 자료는 아닙니다. 모든 시나리오의 발목 IK 목표 오차는 5mm 미만입니다. [측정값](artifacts/visual-pass-20261223/motion/browser-motion.json).
- **성능:** Apple M5 / ANGLE Metal / Chrome headless / 1440×900 / DPR 1에서 실시간 1대3 전투를 10초 측정했습니다. 평균 약 **60FPS**, 99백분위 프레임 시간 약 **16.8ms**입니다. 측정 도중 전투가 끝나지 않도록 플레이어 체력을 높였으며, 체력 수치를 복구한 뒤 화면을 저장했습니다. 단일 환경의 짧은 진단이며 다른 기기나 장시간 성능을 보증하지 않습니다.

장시간 직접 플레이, 사운드 청취, 다른 기기의 성능과 최종 아트 승인은 남아 있습니다. 신규 의존성·캐릭터 에셋·공개 배포는 없습니다. Phase 1 완료 승인을 대신하지 않습니다.

---

# 무기에 맞춘 개별 캐릭터 외형 — 2026-12-23 (이전 기록)

사용자의 추가 요청에 따라 기존 아스테리온과 다른 캐릭터 모델 3개를 도입했습니다. 닉스는 경량 인조체(Xbot), 바스티온은 투구와 판금 갑옷(Paladin), 이리스는 묶은 머리와 경장 전투복(Eve)입니다. 실제 외부 제작 메시와 텍스처를 사용하며 출처와 재생성 명령은 [ASSETS.md](ASSETS.md)에 기록했습니다.

- **연결:** 네 외형을 `roster.glb`에 통합했습니다. 각 전투원의 독립적인 기존 리그에 선택한 메시만 표시하며, 선택·재시작 시 새 모델을 계속 생성하지 않습니다. 피부·갑옷의 원본 텍스처를 유지하고 닉스의 외피와 관절은 구분된 재질을 사용합니다.
- **변환 수정:** 첫 오프라인 검토에서 서로 다른 Mixamo 내보내기의 뼈 회전 축 차이로 메시가 틀어지는 문제를 발견했습니다. 원본 뼈 쿼터니언을 직접 대응시키는 방법을 제거하고 T 자세를 월드 좌표에서 정렬한 뒤 기존 리그에 연결했습니다. 이후 정면·측면·후면에서 연속된 팔다리와 갑옷을 확인했습니다.
- **자동 검사:** `npm test` **56개 통과**, `npm run build -- --base=/asterion-duel/` 성공. 추가 검사는 실제로 서로 다른 메시 4종이 전환되는지, 리그·재질을 반복 생성하지 않는지, 전투원 간 포즈가 독립적인지, 베기·가로 베기·찌르기에서 모든 표시 정점이 유한하며 리그에서 분리되거나 바닥을 뚫지 않는지 확인합니다. 기존 손잡이/발 IK, 검 충돌, 1대3 시뮬레이션 검사도 유지했습니다.
- **오프라인 시각 검사:** 각 캐릭터당 공격 3종 × 3시점, 방어 1개, 대기 1개를 정면·측면·후면으로 렌더했습니다. 총 132개 뷰이며 실제 스킨 변형 정점·UV·텍스처를 사용했습니다. [외형 비교](artifacts/characters/lineup.jpg), [아스테리온](artifacts/characters/asterion/stances.jpg), [닉스](artifacts/characters/nyx/stances.jpg), [바스티온](artifacts/characters/bastion/stances.jpg), [이리스](artifacts/characters/iris/stances.jpg). 브라우저 조명·그림자·Bloom·실제 플레이 캡처는 아닙니다.
- **남은 확인:** 이 세션에서 확인한 macOS 브라우저 실행 제한이 유지되므로 브라우저 재검증 통과를 주장하지 않습니다. `scripts/check-roster.mjs`에는 선택한 실제 메시 표시 검사도 추가했습니다. 외형별 실시간 GPU 성능, 게임 조명에서의 재질과 장시간 움직임은 미검증입니다. 통합 에셋은 약 31.7MB이며 로딩 시간도 측정하지 않았습니다. 신규 의존성 및 공개 배포는 없습니다.

오프라인 재현 예:

```sh
node scripts/export-rig-review.mjs /private/tmp/asterion-models/bastion bastion --quick
python3 scripts/render-rig-review.py /private/tmp/asterion-models/bastion artifacts/characters/bastion
```

---

# 요원·무기·1대다 전투 — 2026-12-23

사용자의 캐릭터·무기 다양화 및 일대다 추가 요청에 따라 기존 격납고와 리깅 모델을 확장했습니다. 네 요원을 플레이어 또는 선봉 적으로 선택하며 1대1, 1대2, 1대3을 지원합니다. 개별 캐릭터 모델을 새로 제작한 것은 아닙니다.

- **구조 판단:** 전투원 배열·캡슐 이동·검 충돌은 재사용할 수 있었습니다. 한 명으로 고정돼 있던 AI, 공격 대상, 승리 조건, 검 궤적 효과, HUD와 디버그 표시를 다수 전투원에 연결했습니다. 비활성 적과 쓰러진 적의 이동 캡슐을 비활성화하며, 재시작 시 다시 설정합니다.
- **요원:** 아스테리온(장검/균형), 닉스(단검/기동·기력 회복), 바스티온(대검/체력·피해·방어), 이리스(세검/사거리·기본 찌르기). 각 무기의 길이와 폭을 실제 검 렌더링, 방어 예측 및 충돌에 반영했습니다. 기존 스타일 변경과 포스 연참을 유지합니다.
- **다수전:** 적별 AI와 간격 유지, 최대 2명의 동시 공격, 적끼리 피해 없음, 실제 검 접촉당 대상별 한 번 피해. T로 생존 대상을 순환하고 쓰러진 대상은 자동 교체합니다. 모든 활성 적의 제압을 기다려 승리하며 플레이어 사망 시 패배합니다.
- **자동 검사:** `npm test` **54개 통과**(기존 45개 + 신규 9개), `npm run build -- --base=/asterion-duel/` 성공, `git diff --check` 통과. 기존 Vite 대형 번들 경고와 Rapier 초기화 경고는 남아 있습니다.
- **실제 함수 시뮬레이션:** `tests/encounter.test.ts`는 `main.ts`의 실제 초기화·AI·입력 액션·이동·충돌·HUD·승패 함수를 원본 GLB 스켈레톤과 Rapier로 실행합니다. 네 요원 × 세 전투 규모, 체력 비율, 비활성 캡슐, 사망 대상 제외, 전원 제압/플레이어 사망, 재시작을 확인했습니다. 고정 난수로 30초간 1대3 전투를 실행해 적 3명 모두 공격, 실제 피격 발생, 동시 공격자 최대 2명, 아군 피해 0, 적 간 중심 거리 0.55m 초과, 유한 좌표 및 격납고 경계 내 위치를 확인했습니다. 이 검사에는 DOM 렌더링·WebGL·실제 키보드 입력·오디오가 포함되지 않습니다.
- **당시 브라우저 차단:** 설치된 Chrome은 시작 직후 SIGABRT, 설치된 Chromium headless shell은 `bootstrap_check_in ... MachPortRendezvousServer: Permission denied (1100)`로 종료됐습니다. 당시 macOS 샌드박스에서 브라우저 프로세스를 시작하지 못했습니다. 이 단계에서는 새 스크린샷, 실제 플레이, 다수전 GPU 성능이 미확인이었습니다. 이후 재검증은 문서 상단과 [현재 실행 결과](artifacts/roster/report.json)를 참고하세요.
- **재검증 도구:** `scripts/check-roster.mjs`에 캐릭터 선택, 세 규모, 이동, 대상 전환, 포스, 일시정지·재개, 재시작, 전원 제압, 30초 다수전과 화면 캡처를 준비했습니다. 이번 환경에서는 브라우저 시작 이전에 차단돼 이 스크립트의 브라우저 검증은 통과한 것으로 취급하지 않습니다.

브라우저 실행이 가능한 환경에서 Vite 서버를 시작한 뒤:

```sh
PLAYWRIGHT_MODULE=<설치된 playwright/index.mjs> node scripts/check-roster.mjs
```

필요하면 `CHROME_EXECUTABLE=<실행 가능한 Chrome 또는 headless shell 경로>`를 지정합니다. 외형·카메라·다수전 밸런스와 성능은 직접 플레이 검토가 남아 있습니다. 신규 의존성과 공개 배포는 없습니다.

---

# 포스 검술 추가 — 2026-12-18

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
