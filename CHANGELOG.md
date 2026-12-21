# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.7.3] - 2026-12-21

### Changed

- 수염 단계 상승 알림(Stop hook)의 면도 안내를 Claude Code 기준으로 변경. 입력창 단축어가 켜져 있으면 `입력창에 '면도' 입력`, 꺼져 있으면 `입력창에 ! promptfuzz shave 입력`을 안내한다.

## [0.7.2] - 2026-12-21

buddy를 쓰고 있다면 업데이트 후 `promptfuzz buddy install`을 한 번 더 실행해 주세요.

### Added

- 입력창 `이름변경 당신 철수`, `이름변경 Claude 콩이`: 아빠 라벨(당신)과 아이 이름을 각각 바꾼다. `이름변경`만 치면 현재 이름과 사용법을 보여준다. 터미널은 `promptfuzz name --me 철수`. 예전 `아이이름 콩이`도 그대로 동작한다.

### Changed

- 새로 정하는 이름은 한글 4자·영문 8자(8칸)까지. 예전 한도(10칸)로 저장된 이름은 그대로 유지된다.
- 도움말 문구 정리: `statusline`은 수염이 아니라 브랜치·사용량·compact 안내를 붙인다고 적고, `status --line`은 내부 전용으로 표기. `수염` 화면의 상태바 설명도 현재 항목으로 갱신.

### Fixed

- buddy: 아빠와 아이를 번갈아 눌렀을 때 이전 말풍선 문구가 새 색·꼬리로 잠깐 비치던 문제. 문구와 말하는 쪽을 한 값으로 묶어 함께 바꾼다. 클릭이 아닌 장면 대사가 아빠 색으로 나오던 경우도 함께 고쳤다.

## [0.7.1] - 2026-12-21

0.6.0은 게시되지 않았고 0.7.0 다음 버전입니다. 0.7.0에 들어간 변경도 아래에 함께 적었습니다. buddy를 쓰고 있다면 업데이트 후 `promptfuzz buddy install`을 한 번 더 실행해 주세요.

### Added

- 상태바 ⏳: Claude 5시간 사용률과 리셋까지 남은 시간(`⏳ 8% (4h30m)`). Pro/Max에서만 표시된다.
- 상태바 🧴: 컨텍스트가 무거워지면 `/compact`를 권한다. 기본 150K 이상이고 캐시가 식기 전(10분 이내)이면 "쉬기 전" 문구로 바뀐다. `promptfuzz config --compact-hint 100k`로 바꾸고 `off`로 끈다.
- buddy: 아빠를 클릭하면 `북슬북슬 하다. 🧔`와 `면도 후 120K 사용.`이 번갈아 한 줄씩 나온다(네온 주황 말풍선). 아이 클릭은 기존 대사.

### Changed

- 상태바에서 수염 단계, 누적 토큰, 🧔, 🪒를 뺐다. `PromptFuzz[branch] · 📅 · 💬 · 🔋 · ⏳ · 🧴` 순이며 좁은 화면에서는 뒤쪽부터 줄어든다. 수염 단계는 `수염`·`status`에서 본다.
- buddy를 아빠와 아이 두 영역으로 나눠 그린다.

## [0.5.0] - 2026-12-18

업데이트 후 `promptfuzz install`을 한 번 더 실행하고 Claude Code를 새로 시작해 주세요.

### Added

- 입력창 단축어 `내역`: 이번 주 토큰이 어디에 쓰였는지 프로젝트·모델·서브에이전트 비중으로 보여준다. 입력할 때만 로그를 읽고 저장하지 않는다.
- 아이 이름 바꾸기: 입력창 `아이이름 콩이` 또는 `promptfuzz name 콩이`. 한글 5자·영문 10자까지이며 buddy와 `수염`·`status` 화면에 반영된다.

### Changed

- `install`이 입력창 단축어(`UserPromptSubmit` hook)도 함께 켠다. 단축어를 꺼 둔 경우에도 다시 켜지며, `promptfuzz shortcut uninstall`로 끌 수 있다.
- 상태바를 아이콘 표기로 변경: 📅 오늘 · 💬 세션 · 🔋 남은 컨텍스트. 단계 번호와 `shave` 글자는 뺐고, `PromptFuzz` 이름은 좁은 화면에서도 유지한다.
- buddy의 대사를 아이 쪽 말풍선으로 표시한다.

## [0.4.0] - 2026-12-17

### Added

- `promptfuzz buddy install` (옵트인): Claude Code 입력창 옆에 아빠와 아이를 띄운다. 수염 단계가 오르거나 면도를 마치면 애니메이션이 재생되고, 클릭하면 수염 단계에 맞는 말풍선이 4초간 뜬다. Claude Code 2.1.351 이상. `buddy uninstall`, `uninstall`, `reset`이 제거한다.

## [0.3.0] - 2026-12-17

### Added

- `promptfuzz time`: 이번 주 Claude와 함께한 시간과 토큰을 보여준다 (`--json` 지원). Claude Code 로그 기준 추정치이며 15분 넘게 조용하면 쉰 것으로 본다. 실행할 때 계산하고 저장하지 않는다.
- 입력창 단축어 `시간`: `promptfuzz time`과 같은 화면. 이미 `shortcut install`을 한 사용자는 업데이트만 하면 된다.

### Changed

- 입력창 단축어 `면도`가 면도 미니게임을 새 터미널 창에서 연다 (Windows). 다른 OS이거나 창을 열 수 없으면 이전처럼 그 자리에서 면도한다.
- `shave` 순서 변경: 거품 + 스트레칭 카드 → 면도 방식 선택 → 미니게임 → 만화 컷 결과. 스트레칭 화면에서 `q`를 누르면 면도하지 않는다.

## [0.2.1] - 2026-12-16

### Fixed

- `shave` 미니게임이 뜨기 전 0.3초가량 빈 화면이 보이던 문제 완화. 화면 라이브러리를 불러오기 전에 "면도 도구 꺼내는 중..."을 먼저 출력한다.

### Added

- 입력창 단축어 `면도게임`: 면도 미니게임을 새 터미널 창에서 연다. Claude Code 입력창은 그대로 쓸 수 있다. 현재 Windows만 지원하며 다른 OS에서는 `promptfuzz shave`를 안내한다. 이미 `shortcut install`을 한 사용자는 업데이트만 하면 된다.
- `install` 완료 화면(이미 설치된 경우 포함)에서 입력창 단축어를 안내. 단축어가 이미 켜져 있으면 표시하지 않는다.

## [0.2.0] - 2026-12-16

### Added

- **Claude Code 입력창 단축어** (옵트인, `promptfuzz shortcut install`). 입력창에 `면도`를 치면 면도 + 스트레칭 카드, `수염`을 치면 현재 상태가 표시된다. `UserPromptSubmit` hook이 처리하므로 Claude에게 전달되지 않고 토큰을 쓰지 않는다. 완전 일치할 때만 동작하며, 오류 시에는 입력을 그대로 통과시킨다. `uninstall`/`reset`이 함께 제거한다.

## [0.1.27] - 2026-12-16

### Fixed

- `stats`의 평균 면도 간격이 `조회 기간 ÷ 면도 횟수`로 계산되던 문제 수정. 기간 안의 실제 면도 시각 간격으로 계산하며, 면도가 2회 미만이면 표시하지 않는다.
- `stats`의 스트레칭 완료율이 100%를 넘을 수 있던 문제 수정.
- `stats`의 "가장 자주 본 카드"가 실제로는 최근 10장 기준이라 라벨을 "최근 10장 중 최다"로 정정.
- `status`의 7일 요약이 현재 단계와 모순돼 보이던 라벨을 "하루 최고 평균"으로 정정.
- `install` 때 "이대로 두고 시작"을 고르면 첫 응답 직후 가짜 "수염이 자랐어요" 알림이 뜨던 문제 수정. 온보딩 저장도 lock 안에서 최신 상태를 읽고 쓰도록 변경.

## [0.1.26] - 2026-12-16

### Fixed

- **토큰 집계 정정**: 같은 `message.id`가 content 블록마다 여러 줄로 기록돼 약 2.35배 중복 합산되던 문제와, 전체의 약 94%를 차지하는 cache 읽기 토큰이 포함돼 수치가 과대하던 문제를 수정. 이제 `input + cache 생성 + output`만 중복 없이 센다.
  - 업그레이드 시 기존 `state.json`은 첫 스캔 때 남은 로그(Claude Code 기본 보관 30일)로 한 번 재구성된다: 누적은 마지막 면도 이후 합계로, 일별 기록은 로그가 남은 날짜만 교체(그 이전은 그대로). 재구성으로 단계가 내려가도 알림은 내지 않는다.
- 상태바의 "오늘"과 "세션"이 서로 다른 시점·범위로 계산돼 세션이 오늘보다 크게 보이던 문제 수정. 상태바도 증분 스캔을 함께 수행해 누적·오늘·세션이 같은 기준으로 갱신된다.
- 세션 토큰을 세션별로 따로 집계(서브에이전트 포함, 최근 20개). 여러 창을 동시에 써도 서로의 값을 덮지 않는다.
- 날짜별 기록을 엔트리 `timestamp` 기준으로 변경(자정을 넘긴 작업이 맞는 날짜에 기록됨).
- 쓰는 중인 마지막 줄을 읽다가 오프셋이 어긋나 토큰이 유실될 수 있던 문제 수정(개행으로 끝난 줄까지만 처리).
- 면도 직전에 아직 반영되지 않은 토큰이 면도 직후 다시 자라던 문제 수정(면도 전에 먼저 스캔).
- 삭제된 로그 파일의 오프셋 항목이 `state.json`에 계속 쌓이던 문제 수정.
- `~/.claude/settings.json`이 읽을 수 없는 상태(BOM, 문법 오류 등)일 때 빈 설정으로 덮어써 기존 설정이 사라질 수 있던 문제 수정. 이제 아무것도 쓰지 않고 원인을 안내한다. 재설치가 원본 백업을 덮지 않고, 파일 권한과 symlink를 유지한다.
- 손상된 `state.json`을 조용히 초기화해 누적·오프셋이 유실되던 문제 수정. 파일을 그대로 두고 `promptfuzz reset`을 안내한다. 상태 파일 쓰기를 원자적으로 바꾸고, 상태바·Stop hook·면도 등의 읽기-변경-저장을 lock으로 직렬화했다.

- `reset`이 상태바(statusLine)를 지우지 않아, 남은 상태바가 삭제한 `~/.promptfuzz/`를 2초마다 다시 만들던 문제 수정. `reset`과 `uninstall`이 Stop hook과 PromptFuzz 상태바를 함께 제거한다(남의 statusLine은 보존). 한 번 읽고 한 번 백업·쓰기하므로 백업이 항상 제거 전 원본이다. `settings.json`을 읽을 수 없으면 `reset`은 경고 후 데이터 삭제만 진행한다(손상 복구용).
- Windows에서 lock 파일이 막 삭제되는 순간 `EPERM`으로 상태 갱신이 실패할 수 있던 문제 수정(바쁨으로 처리해 재시도).

- 단계 상승 알림("수염이 자랐어요")이 Claude Code 화면에 표시되지 않던 문제 수정. Stop hook의 일반 stdout은 사용자에게 보이지 않아, `tick`이 `systemMessage` JSON으로 출력하도록 변경.

### Changed

- `uninstall`이 hook뿐 아니라 PromptFuzz 상태바도 제거한다.
- `state.json`에 `sessions`, `notifiedStage`, `lastMessageIds`, `countingVersion` 필드 추가. `currentSession`은 제거(읽을 때 자동 정리).
- Stop hook(`tick`)은 stdin을 읽지 않는다.

## [0.1.25] - 2026-08-27

### Docs

- README에서 데모 gif 제거, statusLine 예시(오늘/세션/컨텍스트 잔여율 포함)와 설명 갱신.
- PRD.md의 `status --line` 관련 서술을 실제 동작(세션 갱신 시 state.json 쓰기 발생)과 맞게 정정.

## [0.1.24] - 2026-08-27

### Added

- statusLine/`status`에 오늘 사용량, 이번 세션 사용량, 컨텍스트 창 잔여율 표시.
  - 오늘/세션 토큰: hook stdin의 session_id·transcript_path로 세션별 누적을 추적(state.json에 `currentSession` 필드 추가).
  - 컨텍스트 잔여율: statusLine hook stdin의 `context_window` 필드를 그대로 사용(네트워크 호출 없음).
  - statusLine 폭 적응 우선순위: 세션 → 오늘 → 컨텍스트 잔여율 → 이름 → "shave" 텍스트 → 단계명 순으로 생략.

## [0.1.23] - 2026-08-19

### Docs

- README에 statusLine git 브랜치 표시 예시·설명 추가.

## [0.1.22] - 2026-08-19

### Added

- statusLine에 현재 git 브랜치 표시 (`PromptFuzz[main] ...`). git repo가 아니거나 detached HEAD면 짧은 SHA로 대체하거나 생략.

## [0.1.21] - 2026-07-07

### Added

- `promptfuzz`의 짧은 별칭 `fuzz` 명령 추가 (예: `fuzz shave`, `fuzz status`).

## [0.1.20] - 2026-06-22

### Fixed

- 스트레칭 카드에서 `s`(다른 카드)를 눌러도 같은 카드가 다시 떠 "안 넘어가던" 문제 수정 — 현재 보고 있는 카드를 다음 추첨에서 제외합니다.

## [0.1.19] - 2026-06-22

### Changed

- statusLine 등록에 `refreshInterval`(2초)을 추가 — 터미널 너비를 바꿔도 상태바가 곧 맞춰집니다 (statusLine은 리사이즈 이벤트로 재호출되지 않아, 주기적 새로고침으로 `COLUMNS` 갱신을 받음). 기존 사용자는 `promptfuzz statusline install`을 다시 실행하면 최신 설정으로 갱신됩니다.

## [0.1.18] - 2026-06-22

### Changed

- statusLine이 터미널 너비에 맞춰 적응합니다 (`COLUMNS` 활용). 좁은 터미널에서도 수염 단계와 면도 신호(🪒)가 잘리지 않습니다 — 도구 이름 → "shave" 텍스트 → 단계명 순으로 우아하게 줄입니다.

## [0.1.17] - 2026-06-22

### Changed

- `log`의 "최고 도달"이 같은 단계일 때 그날 토큰량이 가장 많았던 날을 가리키도록 개선 (동점 시 날짜가 안 바뀌던 문제 해소). 날짜 옆에 토큰량도 함께 표시.

## [0.1.16] - 2026-06-22

### Added

- 면도 완료 후 Claude Buddy의 한마디 추가 (작은 격려·케어 한 줄, 랜덤).
- `stats`에 이번 주를 돌아보는 한 줄 서사 추가 (dailyLog 재활용, 압박 없이).

## [0.1.14] - 2026-06-22

### Changed

- 내부: 버전을 `package.json` 단일 소스에서 읽도록 변경 (cli/info 하드코딩 제거, 유지보수성 개선). 사용자 동작 변화 없음.

## [0.1.13] - 2026-06-11

### Changed

- README 개편 — 소개·시선 설명을 더 친근한 톤으로 다듬고, 면도 미니게임 4방식(레이저/전기면도기/날 면도기/손으로 뽑기) 설명을 본문에 반영.
- 면도 완료 화면의 "면도 후" 수염에 반짝임(✨) 추가 — 매끈해진 기분을 강조.

## [0.1.12] - 2026-06-11

### Changed

- 면도 미니게임 보강 — 날 면도기를 상하좌우 4방향으로 확대. 날 면도기·손으로 뽑기에서 틀리거나(손은 1초 초과 포함) 하면 게이지가 한 칸 깎이고(빨갛게 표시) 새 방향으로 다시 시도합니다. (0.1.11은 기본 4방식까지만 게시됨 — 보강분이 0.1.12)

## [0.1.11] - 2026-06-10

### Added

- 면도 방식 4종 선택 — 레이저(5초 자동), 전기면도기(연타), 날 면도기(방향 맞추기), 손으로 뽑기(1초 타이밍). 방식마다 난이도가 다릅니다. 날 면도기·손으로 뽑기는 틀리면 따끔한 메시지와 함께 다시 시도합니다. (비대화형 환경은 기존처럼 방식 선택 없이 자동 면도)

## [0.1.10] - 2026-06-02

### Changed

- ⑤ 고슴도치 단계 Claude 표정의 세미콜론을 반각(`;`)으로 조정 — 눈매를 오밀조밀하게 (`( ;﹏;)`).
- Claude 얼굴 시선 공백을 넓혀 고개 방향(낮은 단계=당신 봄 / 높은 단계=외면)을 또렷하게 (글리프 폭에 따라 1~2칸).
- Claude 얼굴 줄을 머리/몸보다 1칸 왼쪽으로 미세 정렬 — 와이드 눈이 우측으로 번져 보이는 착시 보정.
- 면도 마일스톤 축하 박스의 가로줄(`-`) 길이를 내용 시각폭에 맞춰 조정 (내용이 박스를 삐져나오던 문제 해소).
- README 정리 — 오래된 데모 GIF 제거, `promptfuzz statusline`을 사용법 목록에 추가, macOS 지원 상태 표기(✅, 수동 검증·CI 미포함).

## [0.1.9] - 2026-06-02

### Fixed

- status 화면에서 상호작용 이모지(하트) 폭 때문에 Claude 머리/몸이 어긋나던 정렬 수정 — 하트를 얼굴 줄 *맨 끝*(Claude 뒤)으로 옮겨 Claude 앞을 순수 ASCII로 고정 (레거시 cmd 포함 모든 터미널 정렬).

### Changed

- statusLine에 PromptFuzz 이름 표시 (예: `PromptFuzz 🧔 \WWW/ ⑤ 고슴도치 · 3.2M · 🪒 shave`).

## [0.1.8] - 2026-06-02

### Changed

- Claude Buddy의 고개 방향 표현 추가 — 낮은 단계에선 당신을 바라보고, 따가워질수록 고개를 돌립니다 (괄호 내 정렬 활용). 면도하면 다시 바라봅니다.
- Claude Buddy 멘트를 존댓말로 통일 (캐릭터 일관성).
- ⑤ 고슴도치 단계 표정을 더 깊은 감정(흐느낌)으로 조정.

### Added

- 면도 마일스톤에 5회·30회 추가 (기존 1·10·50·100).

### Fixed

- package.json bin 필드 형식 정리 (publish 경고 제거).
- 문장부호·맞춤법 정리(.. → ..., 거에요 → 거예요 등), 시선 방향 주석 정정.

## [0.1.7] - 2026-06-01

### Changed

- 의미색 테마(`theme.ts`)를 모든 명령에 전면 적용 — `theme.success/info/warning/danger/critical/dim`로 색을 의미 단위로 통일 (기존 2/12 → 전 명령). `cli.ts` 환영 화면만 진입점 특수 케이스로 chalk 유지.
- ② 까끌까끌 단계 표정을 `( o_o )`로 통일 (표정 시퀀스 일관성: ^_^ → o_o → -_- → =_= → x_x).
- 빈 상태 안내 문구 톤 통일 (log/stats/면도 기록 — 따뜻한 안내 + 🌱).

### Fixed

- status 상호작용 영역의 단계별 1칸 정렬 흔들림 수정 — 시각 폭 인지 패딩으로 mid 영역을 고정폭화 (이모지 2칸 vs `~` 1칸 차이 해소). dev 블록도 시각폭 기준 정렬.
- stats "가장 자주 본 카드"의 괄호 중복 표기 수정 (`(30초) (2회)` → `(30초) · 2회`).
- install 안심(🔒) 메시지 색상 일관성 (theme 적용).
- info의 Locale 표시 폴백 (LANG 미설정 시 Intl 로케일 사용, unknown 방지).

### Added

- `info --json` 옵션 — 경로(사용자명/프로젝트명) 제외해 공유 안전.

## [0.1.6] - 2026-06-01

### Changed

- status에서 Claude Buddy가 수염 단계에 따라 점점 멀어지고 고개를 돌리는 연출 추가 (수염이 따가울수록 안기기 힘들어 거리를 둠, 시선 꼬리 `›`). 면도하면 다시 가까워집니다. ⑤ 기준 최대 폭 43칸으로 80칸 안전.
- ④ 따갑따갑 단계의 개발자 표정을 `( >_< )`(귀여움)에서 `( =_= )`(지친 얼굴)로 조정 — ③ `( -_- )`과 구분되며 점점 지쳐가는 흐름.

## [0.1.5] - 2026-06-01

### Added

- `promptfuzz statusline install` / `uninstall` / (인자 없이) 상태 표시 — Claude Code 상태바 설정을 자동화. 기존 statusLine이 있으면 확인 후 백업하고 적용(비파괴, `--yes`로 자동화).

### Fixed

- package.json `bin` 필드를 표준 형식(`./dist/cli.js`)으로 확인·정리 (publish 경고 방지).

## [0.1.4] - 2026-05-30

### Fixed

- 면도 진행 화면의 수염이 구버전 모양(긴 `W` 반복)으로 표시되던 버그 수정 — v0.1.3 비율 교정을 반영해 단계 수염이 진행률에 따라 깎이도록 변경.
- `settings.json` 쓰기를 원자적(temp→rename + fsync)으로 변경하여 쓰기 중단 시 손상 방지. `uninstall`에도 수정 전 백업 추가 (`reset`은 `uninstall` 경유로 적용).
- state 마이그레이션에 숫자/배열/단계 타입 가드 추가 — `cumulativeTokens`(null/문자열/음수→0), `shaveHistory`·`stretchCardsShown`(배열 아니면 [])·`lastJsonlOffset`(객체 아니면 {})·`currentStage`(유효 단계 아니면 smooth). 손상된 상태 파일로 인한 크래시 방지.

### Changed

- (문서) 프라이버시 섹션에 경로 노출 주의(`state.json`·`--info`) 추가, content-blind 설명을 "파싱 순간 메모리 경유"까지 정직하게 정밀화.

## [0.1.3] - 2026-05-30

### Changed

- 당신(개발자)의 수염 ASCII를 털 텍스처로 재설계 — 단계별 질감으로 ④/⑤ 구분을 명확히 (기존 블록 `▒▓█`은 변별이 약하고 폭도 모호). 순수 ASCII `\,,,/`·`\vvv/`·`\WWW/`·`\MWM/`, 턱 폭(`\___/`)에 맞춰 얼굴 밖으로 삐지지 않게 교정. 수염은 *당신*에게만 — Claude는 매끈한 턱 유지.
- 당신(개발자) 표정이 단계별로 변화 (`( ^_^ )` 여유 → `( -_- )` 나른 → `( x_x )` 코믹 지침) — 수염과 함께 과로 상태를 입체적으로 표현. 톤 가이드대로 죄책감 없이 코믹하게.
- 단계별 Claude 멘트를 2~3개 중 무작위 표시로 다양화 (기존 동결 멘트는 `messages[0]`로 보존).
- statusline에 단계별 *당신 수염*(ASCII)을 함께 표시 (예: `🧔 \WWWWW/ ④ 따갑따갑 · 3.2M · 🪒 shave`).

### Added

- 시간대별 인사 (아침/낮/저녁/새벽) — `new Date().getHours()`만 읽음 (content-blind).
- ASCII 로고 (README 상단 + `promptfuzz --info` 헤더).
- 면도 완료 시 before/after 시각 연출 (당신 수염이 사라짐, 아빠 얼굴 ASCII).
- 면도 마일스톤(1/10/50/100) 축하 박스 (왼쪽 레일, 폭 안전).

## [0.1.2] - 2026-05-30

### Fixed

- log 잔디 격자 정렬 깨짐 수정 — 요일 헤더(한글 2칸)와 데이터 셀(1칸)의 폭 불일치, 행 레이블('4w 전'/'이번주')의 시각 폭 제각각으로 세로 정렬이 어긋나던 문제. 격자 영역을 1칸 폭 ASCII(`M T W T F S S`, `4w`/`now`)로 통일 (string-width 의존성 없이 해결).
- 스트레칭 카드 정렬 깨짐 수정 — 이모지/한글 폭으로 오른쪽 테두리가 어긋나던 문제. 박스를 왼쪽 레일(│)만 남겨 폭 의존을 제거.
- 잔디 '없음' 셀을 `·`(U+00B7, East Asian Ambiguous 폭)에서 ASCII `.`(U+002E)로 변경 — 일부 CJK-우선 폰트에서 `·`가 2칸으로 그려져 미세하게 어긋날 여지를 제거, 격자 정렬을 100% 보장.

## [0.1.0] - 2026-05-30

### Added

- `status --line` — Claude Code 상태바(statusLine) 통합용 한 줄 출력 (토큰 0, 상시 표시). `tick` 미호출 순수 읽기.
- 인터랙티브 면도 미니게임 (Ink) — 진입 화면 → ←/→ 키 6회 → 매끈 완료의 3단계 의식. q 또는 Ctrl+C로 중단 가능. 비대화형 환경(CI / Claude Code hook)에서는 자동으로 면도 진행 후 종료.
- 스트레칭 카드 모달 (Ink) — 카운트다운 표시(자동 종료 X), Enter 완료 / s 다른 카드 / q 닫기.
- 단계 상승 알림에 구분선, 단계 번호(①~⑤), Buddy 표정과 인용 멘트, 권장 안내(③ 이상)를 더해 *사건감*을 살림.
- 인자 없이 `promptfuzz`를 실행하면 짧은 환영 메시지와 첫 사용 안내(`promptfuzz install`)를 출력.
- `promptfuzz install` 직후 기존 Claude Code 토큰 히스토리가 임계치(② 이상)를 넘으면 *온보딩 면도* 흐름 실행 — 면도하고 새 출발 / 이대로 유지 중 선택. 비대화형 환경에서는 자동으로 면도를 선택.
- 프로젝트 컨텍스트 문서: [`CLAUDE.md`](CLAUDE.md)(헌법), [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)(코드 구조).
- 개발자용 슬래시 커맨드 `/test-full` — typecheck + build + test 일괄 실행.
- 임계치 프로필 3종 (light/medium/heavy) — 사용 패턴별 단계 임계치. `promptfuzz config`로 보기·변경.
- 일자별 활동 추적 (`dailyLog`) — 90일 보관, 토큰·단계·면도·스트레칭 카운트. `promptfuzz log`로 잔디 시각화 (`--days`, `--json` 옵션).
- 온보딩 면도 흐름에 프로필 선택 단계 추가 (비대화형은 자동 medium).
- 스트레칭 카드 11장으로 확장 (기존 5장 + 종아리/골반/발목/호흡/시선/흉곽).
- `promptfuzz reset` — 모든 데이터 + hook 완전 초기화. 대화형 y/N 확인, 비대화형은 기본 거부(`--yes`로 자동화). 경로 가드로 `~/.promptfuzz` 외 삭제 방지.
- `install` 직후 오프라인 안심 메시지 (외부 통신 0 명시).
- GitHub Issue 템플릿 3종 (bug report / feature request / config).
- `docs/DEMO_SCRIPT.md` — asciinema 녹화 시나리오 대본.
- 면도 미니게임이 시작 단계에 따라 난이도 변주 (bushy 6 / rugged 8 / hermit 10회) + 단계별 클로징 멘트.
- 면도 마일스톤 멘트 (1·10·50·100번째 기념).
- `status`에 최근 7일 미니 요약 (평균 단계 · 면도 횟수 · 추세).
- Buddy 표정 강화 (단계별 이모지 추가).
- 의미 기반 컬러 팔레트 (`src/ui/theme.ts`)로 색상 통일.
- `promptfuzz --info` (= `info`) — 진단용 환경/상태/hook/활동 요약.
- `promptfuzz stats` — 회고용 통계 (활성일·면도 간격·완료율·추세, `--days`/`--json`).
- `CONTRIBUTING.md` — 기여자 가이드.
- `extreme` 프로필 (Agent Teams 풀가동, 1M/5M/20M/50M 임계치).
- `status` 첫 5회 교육 멘트 (온보딩).
- `status`/`config`에 `--json` 출력.
- `PROMPTFUZZ_COMPACT=1` 환경변수로 단계 변화 알림 1줄 축약.
- 침묵 시간대 (`config --quiet-hours 23-07`) — 설정 범위엔 알림 침묵, 기록은 계속.
- E2E 통합 테스트 + 부팅 시간 회귀 벤치(`npm run perf`, 임계 100ms).
- `CODE_OF_CONDUCT.md`, PR 템플릿, dependabot 설정.
- JSONL 토큰 파서 — `~/.claude/projects/**/*.jsonl`의 `usage` 필드만 추출하며 프롬프트/응답 본문은 메모리에 올리지 않음 (content-blind).
- 수염 5단계와 프로필 기반(medium 기본: 50K / 300K / 1.5M / 5M) 상태 엔진.
- CLI 명령 10종: `install`, `uninstall`, `status`, `shave`, `tick`, `config`, `log`, `reset`, `info`, `stats` (+ 전역 `--info`).
- Claude Code Stop hook 비파괴 설치 — 기존 설정 보존, 백업 파일 생성, `uninstall`로 완전 복구 가능.
- 영속 상태 저장: `~/.promptfuzz/state.json` (권한 0600).
- 스트레칭 카드 5장 — 거북목 / 허리 / 손목 / 어깨 / 눈.
- GitHub Actions CI: Node 18 & 20 매트릭스에서 typecheck + build + test.

### Changed

- 5단계 한국어 이름을 의태어 중심으로 변경: 까칠 → **까끌까끌**, 더부룩 → **북슬북슬**, 산적 → **따갑따갑**, 헤르미트 → **고슴도치**. 영문 ID, 토큰 임계치, 단계별 멘트는 변경 없음.
- `shave` 명령이 Ink dynamic import로 미니게임 + 스트레칭 카드를 호출하도록 변경. ink/react는 `tsup` external + chunk splitting으로 분리 빌드돼, **tick/status/install/uninstall의 부팅 시간(~60ms)은 보존**.

### Fixed

- StretchCard: prevent crash from negative `String.repeat` count in progress bar (race condition between setCard/setRemaining on `[s]` swap; discovered via real-environment dogfooding). 진행률 바 계산을 순수 함수 `computeProgressBar`로 추출하고 모든 경계 케이스(remaining > total, 음수 remaining, total=0)를 클램프.
- 첫 푸시에서 `package-lock.json`이 누락돼 CI(`npm ci`)가 실패하던 문제를 lockfile 추가로 해결.
- `.gitattributes`로 줄끝을 LF로 명시 고정해, Windows 환경에서 매 커밋마다 발생하던 CRLF 경고를 해소.

[Unreleased]: https://github.com/khv9786/promptFuzz/compare/v0.1.3...HEAD
[0.1.3]: https://github.com/khv9786/promptFuzz/releases/tag/v0.1.3
[0.1.2]: https://github.com/khv9786/promptFuzz/releases/tag/v0.1.2
[0.1.0]: https://github.com/khv9786/promptFuzz/releases/tag/v0.1.0