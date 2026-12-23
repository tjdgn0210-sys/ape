# 못지키면 유인원

매번 읽는 글이라 꼭 필요한 것만 둔다. **자세한 규칙은 `docs/rules.md`에서 고칠 부분의 구획만 찾아 읽는다**(통째로 읽지 않는다). 옛 결정의 이유는 `docs/decision-log.md`(크다. 검색만).
규칙을 바꾸면 `docs/rules.md`, 화면 문구(4개 언어), 테스트를 같이 고친다. 이 파일에 작업 기록을 쌓지 않는다.

## 컨셉 (사용자 결정)
게으른 사람이 "시작"만 하도록 돕는 앱. 일정 시작 시각부터 5분 안에 계획표 카드를 눌러 시작하면 성공, 못 누르면 실패. 끝났는지는 묻지 않는다. 실패할 때마다 아이콘이 한 단계 퇴화하고, 한 달에 5번 실패하면 그 달은 끝.

## 스택·명령
- Expo SDK 58 + React Native 0.88 + TypeScript, expo-router(`src/app/`), 별칭 `@/*` = `src/*`. zustand + AsyncStorage(로컬 전용, 서버 없음). 시각은 "하루 중 분"(0~1440, `src/lib/time.ts`).
- 패키지는 `npx expo install`로 추가한다.
- 변경 후 `npm run check`(타입 + 테스트)와 `npx expo lint`(오류 0). 화면이 바뀌면 웹 미리보기(`expo start --web`, 375×812·320×568)로 확인한다.

## 어디를 읽나 (`docs/rules.md` 구획)
| 고칠 것 | 구획 | 파일 (`src/features/` 아래) |
|---|---|---|
| 색·글꼴·여백·문구 말투 | 디자인 | `../theme/`, `../components/ui/` |
| 화면 순서, 각 화면에 보이는 것 | 화면 흐름 | `../app/`(조립), `tasks/use*.ts`, `plan/`, `history/components/`, `tutorial/` |
| 공휴일·이벤트 날 분위기 | 쉬는 날과 이벤트 | `holidays/` |
| 시작·성공·실패, 정산·퇴화·회복, 계획 다시 만들기 | 핵심 규칙 | `schedule/*.ts`, `history/*.ts` |
| 일정·쉬는 시간 짜기 | 시간표 생성 | `schedule/buildSchedule.ts` |
| 알림, Live Activity, 상단바 표시 | 알림 | `reminders/`, `statusNotification/`, `liveActivity/` |
| 번역 | 다국어 | `../i18n/` |
| 저장소·애니메이션·생성 파일 | 코드 규칙 | 계획표 카드 `schedule/components/Card*.tsx`, `card*.ts` |
| 출시 전 확인, 기기에서 못 본 것 | 한계·미확인 |  |

## 어기면 안 되는 것
- 하루 결과는 자정에 확정(`settlePlan`). 지난 계획을 지우거나 새로 만들기 전에 반드시 `settleStalePlan`을 먼저 부른다.
- `start()`는 시작 시각 전에는 기록하지 않는다. 미리 시작은 `startNow`. [늦었어도 시작]은 성공이 아니다.
- 계획을 다시 만들어도 시작 시각이 된 일은 실패로 남는다. 바꾸기는 하루 2번, 맨 뒤에 붙이기는 세지 않는다.
- 되돌릴 수 없는 버튼(5분 넘게 남은 미리 시작, 휴식 건너뛰기, 계획 바꾸기)은 먼저 되묻는다.
- 쉬는 날(공휴일)은 안 해도, 놓쳐도 지킨 날이다(`isRestDay`). 이미 끝난 달은 되살리지 않는다.
- 시작 시각 알림은 끌 수 없다. iOS 예약 알림은 64개까지(`fitToLimit`).
- `plan.completedTaskIds`는 이름과 달리 "제때 시작한 할 일 id"다. 탭은 오늘 / 달력 둘이다.
- **전부 무료. 결제·Pro·광고·서버·수집 데이터 없음**(사용자 결정). 다시 넣으려면 먼저 사용자와 정한다.
- 디자인: 상자·테두리·구분선·채운 칩 없는 흑백, 강조는 한 화면에 하나. 색은 `useColors()`로만 읽고 새 색은 light/dark 둘 다 넣는다. 빨강 = 위험·삭제와 쉬는 날, 초록 = 시작 성공.
- 문구는 짧고 친절하게("~해 주세요"). 한국어·영어·일본어·중국어 모두 넣고 320 폭에서 잘리지 않는지 본다. 기준은 `src/i18n/ko.ts`.
- 규칙·계산은 순수 함수로 두고 `tests/`에 테스트를 둔다. 화면은 얇게.
- 새 persist 저장소는 `lib/safeStorage`로 감싼다. 루트(`_layout`)는 매초 다시 그려지면 안 된다.
- `Animated.Value`는 `useState(() => new Animated.Value(..))`로 만든다. `apeFrames.ts`·`humanFrames.ts`는 직접 고치지 않고 `scripts/make-*-frames.mjs`를 돌린다.

## 작업 방식
- 정해지지 않은 규칙은 임의로 정하지 말고 묻는다. 추정값은 "Estimate"로 적는다.
- 실제 기기(알림·Live Activity·키보드·성능)는 미확인이 많다. 확인한 것만 됐다고 쓴다.
- 큰 변경 전에 커밋해 둔다.
