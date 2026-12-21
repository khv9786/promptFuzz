# PromptFuzz 🧔

[![npm downloads](https://img.shields.io/npm/dt/promptfuzz?label=npm%20downloads&color=brightgreen)](https://www.npmjs.com/package/promptfuzz)
[![npm version](https://img.shields.io/npm/v/promptfuzz)](https://www.npmjs.com/package/promptfuzz)
[![license](https://img.shields.io/npm/l/promptfuzz)](LICENSE)

```
   ____                            _   ____
  |  _ \ _ __ ___  _ __ ___  _ __ | |_|  __|   _ ________
  | |_) | '__/ _ \| '_ ` _ \| '_ \| __| |_ | | | |_  /_  /
  |  __/| | | (_) | | | | | | |_) | |_|  _|| |_| |/ / / /
  |_|   |_|  \___/|_| |_| |_| .__/ \__|_|   \__,_/___/___|
                            |_|
  \,,,vvvwwwWWW/   🧔  토큰을 수염으로, 휴식을 면도로
```

> 아빠 수염이 따가워지면, 쉴 시간이에요

토큰을 수염으로, 휴식을 면도로 바꾸는 Claude Code CLI 토이입니다. <br>
Claude Code로 코딩하다 보면 시간 가는 줄 모르죠... (그쵸?) <br>
PromptFuzz는 토큰 사용량을 추적해서 *당신(아빠)의 가상 수염* 이 자라게 됩니다. <br> 
수염이 길어질수록 Claude Buddy(아들)은 "아빠 따가워요" 하며 멀어지고, <br>
당신이 면도(=휴식 + 스트레칭)하면 다시 매끈해집니다. <br>
(수염은 *당신* 에게만 자라요 — Claude는 옆에서 반응만 합니다.) <br>

```
    .---.                     .---.
   ( -_- )         💢        (  ╥_╥)›
    \www/                     \___/
     당신                       Claude
```

수염 단계가 올라갈수록 Claude는 점점 멀어지고 고개를 돌립니다(따가운 아빠는 최악이죠..) <br>
시선은 괄호 안 얼굴 위치로 표현돼요 — 낮은 단계엔 당신을 바라보고(`(◕ᴗ◕ )`),  <br>
따가워지면 고개를 돌립니다(`( ╥_╥)›`).  <br>
면도하면 다시 가까이서 바라봅니다. (부드러워지길 바랄게요.) <br>

## 이렇게 보여요

**수염이 자라면** Claude의 응답 끝에 아이가 한마디 합니다.

```
⎿  Stop says: 🌱 수염이 자랐어요  ① 매끈 → ② 까끌까끌

       (◕．◕ )  "아빠 오늘 좀 까끌까끌해..."
```

**얼마나 자랐는지 궁금하면** 입력창에 `수염`

```
❯ 수염

  .---.                    .---.
 ( =_= )                  (  ◕_◕)› ⚡
  \vvv/                    \___/
   당신                    Claude

"슬슬 정리할 때 아닐까요?"

누적 400,000 토큰  ·  북슬북슬
상태바: 브랜치 · 📅 오늘 · 💬 이 대화 · 🔋 남은 컨텍스트 · ⏳ 5시간 사용률
```

**어디서 자랐는지 궁금하면** 입력창에 `내역`

```
❯ 내역

🔍 이번 주 수염이 자란 곳

  my-app        4.9M   60%
  side-project  3.2M   39%
  notes          70K    1%

  Sonnet 86% · Haiku 14%
  서브에이전트 비중 14%

남아 있는 Claude Code 기록 기준이에요.
```

**쉬고 싶어지면** 입력창에 `면도` — 새 창에서 거품을 올리고 스트레칭한 뒤 면도 게임이 시작됩니다

```
    .---.
   ( =_= )   거품 올려 드릴게요.
   (#####)
  "아빠 거품 산타 같아요. 하고 오면 닦아 줄게요"

🧘 발목 회전
  1. 한 발을 들고 발목을 시계방향으로 5회
  2. 반시계방향으로 5회
  3. 반대쪽 발도 동일하게

[Enter] 면도하러 가기    [s] 다른 카드    [q] 다음에
```

## 설치

```bash
npm install -g promptfuzz
promptfuzz install     # hook 등록 + 입력창 단축어 켜기
```

`install` 명령은 `~/.claude/settings.json`에 Stop hook(수염 추적)과 UserPromptSubmit hook(입력창 단축어)을 추가합니다. <br> 
기존 hook은 그대로 보존되고, 백업 파일(`settings.json.promptfuzz.bak`)도 자동 생성됩니다.

> 💡 이후 모든 명령에서 `promptfuzz` 대신 짧은 별칭 `fuzz`를 써도 됩니다 (예: `fuzz install`, `fuzz shave`).

## 입력창 옆 캐릭터 (선택)

아빠와 아이를 Claude Code 입력창 옆에 띄웁니다. 수염이 자라거나 면도를 마치면 애니메이션이 재생되고, 클릭하면 아이가 말풍선으로 한마디 합니다. 나와 아이의 이름표는 `이름변경 당신 철수`, `이름변경 Claude 콩이`로 바꿀 수 있습니다.

```bash
promptfuzz buddy install     # 끄기: promptfuzz buddy uninstall
```

- Claude Code 2.1.351 이상, fullscreen 화면에서 보입니다. `/buddy`를 쓰고 있다면 꺼야 같은 자리에 나옵니다.
- Claude Code에 로컬 플러그인으로 등록됩니다. `settings.json`에 항목이 추가되며, 변경 전 `settings.json.promptfuzz-buddy.bak`으로 백업합니다.
- 읽는 것은 `~/.promptfuzz/state.json` 하나입니다. 대화 내용·네트워크 접근, 파일 쓰기는 없습니다.
- npm 전역 폴더에서 바로 읽기 때문에 promptfuzz를 업데이트하면 함께 업데이트됩니다. Node 버전 전환 등으로 경로가 바뀌면 `buddy install`을 다시 실행해 주세요.
- 미리 보기: 입력창에 `/fuzz-demo grow 5`, `/fuzz-demo shave 5`

## 플랫폼 지원

PromptFuzz는 Node.js 기반 크로스 플랫폼 도구입니다.

| 플랫폼 | 상태 |
|--------|------|
| Windows | ✅ 검증 완료 |
| Linux | ✅ CI 통과 (Node 18 & 20) |
| macOS | ✅ 검증 완료 |

### Windows 사용자

PowerShell에서 `promptfuzz` 명령이 실행 정책으로 막히면:

```powershell
Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned
```

(npm 글로벌 CLI 공통 사항입니다. 한 번만 설정하면 됩니다.)

## 핵심 컨셉

- **수염** — Claude Code 토큰 누적량 (`~/.claude/projects/**/*.jsonl`의 `usage` 필드만 합산. 대화 본문은 사용하지도 저장하지도 않습니다.)
- **면도** — `promptfuzz shave` 명령으로 누적을 0으로 리셋 + 스트레칭 카드 1장.
- **캐릭터** — 개발자(아빠)와 Claude Buddy(아이). 수염이 길어질수록 Buddy가 따가워합니다.

## 사용 흐름 — 확인과 면도

- **확인 (수동적)**: 상태바에 오늘 사용량·컨텍스트·5시간 사용률이 항상 표시됩니다. 수염 단계는 입력창에 `수염`을 치면 볼 수 있어요.
- **면도 (능동적)**: 텁수룩해지면 Claude Code 입력창에 `면도`라고 치세요 (아래 입력창 단축어). 미니게임까지 하고 싶다면 별도 터미널에서 `promptfuzz shave`.

### 입력창 단축어

Claude Code를 떠나지 않고 면도할 수 있습니다. `install` 때 함께 켜집니다.

```bash
promptfuzz shortcut uninstall   # 끄기 (다시 켜기: promptfuzz shortcut install)
```

| 입력창에 | 동작 |
|---|---|
| `면도` | 면도 게임을 새 터미널 창에서 열기: 거품 + 스트레칭 → 면도 (Windows. 다른 OS는 그 자리에서 리셋 + 카드 1장) |
| `수염` | 현재 수염 보기 |
| `시간` | 이번 주 Claude와 함께한 시간 + 토큰 |
| `내역` | 이번 주 수염이 자란 곳 (프로젝트·모델·서브에이전트 비중) |
| `이름변경 당신 철수`, `이름변경 Claude 콩이` | 내 이름·아이 이름 바꾸기 (한글 4자·영문 8자까지, 기본값 `당신`·`Claude`를 쓰면 원복. `이름변경`만 치면 현재 이름 보기. 예전 `아이이름 콩이`도 동작. 터미널: `promptfuzz name 콩이`, `promptfuzz name --me 철수`) |
| `면도게임` | 면도 미니게임을 새 터미널 창에서 열기 (Windows. 다른 OS는 `promptfuzz shave` 안내) |

- **정확히 그 말일 때만** 동작합니다. `면도 기능 고쳐줘` 같은 말은 평소처럼 Claude에게 전달됩니다.
- hook이 입력을 가로채 결과만 보여주므로 **Claude에게 전달되지 않고, 토큰도 들지 않습니다.**
- Claude Code가 결과 위아래에 `operation blocked by hook`, `Original prompt:` 문구를 붙입니다. 정상입니다.

> ⚠️ `! promptfuzz status`처럼 세션 안에서 명령을 직접 실행하면 출력이 대화에 들어가 토큰을 씁니다. 세션 안에서는 단축어를 쓰세요.

### 이 숫자는 무엇인가요?

상태바와 `status`에 표시되는 토큰은 **Claude Code 누적 사용량**입니다 (input + 캐시 생성 + output). 같은 컨텍스트를 다시 읽는 캐시 읽기는 세지 않고, 같은 메시지가 여러 줄로 기록돼도 한 번만 셉니다. "세션"은 서브에이전트까지 합친 그 세션의 합계이고 면도와 무관합니다. PromptFuzz 자체는 토큰을 쓰지 않으며, Claude Code를 사용할 때 백그라운드 hook이 자동 추적합니다.

> **0.1.25 이하에서 업데이트하셨나요?** 수염이 갑자기 짧아져도 정상입니다. 이전 버전은 캐시 읽기와 중복 기록까지 세고 있었고, 0.1.26부터 첫 실행 때 남아 있는 로그로 한 번 다시 계산합니다.

상태바의 아이콘은 다음을 뜻합니다 (값이 없거나 화면이 좁으면 생략됩니다):

| 아이콘 | 의미 |
|---|---|
| `PromptFuzz[main]` | 이름과 현재 git 브랜치 |
| 📅 | 오늘 쓴 토큰 (면도와 무관) |
| 💬 | 지금 이 대화(세션)에서 쓴 토큰 |
| 🔋 | 이 대화가 압축(compact)되기까지 남은 컨텍스트 비율 |
| ⏳ | Claude 5시간 사용률과 리셋까지 남은 시간 (Pro/Max에서만 표시) |
| 🧴 | compact 하기 좋은 때라는 안내 (기본 컨텍스트 150K 이상, `promptfuzz config --compact-hint 100k`로 변경, `off`로 끄기) |

## Claude Code 상태바 사용하기 (권장)

Claude Code 하단 상태바에 오늘 사용량과 컨텍스트, 5시간 사용률을 항상 표시할 수 있습니다. **토큰을 전혀 쓰지 않고**, 세션 중 늘 보입니다.

가장 쉬운 방법:

```bash
promptfuzz statusline install
```

Claude Code를 재시작하면 하단에 상태바가 표시됩니다. 이미 다른 statusLine을 쓰고 있다면 확인을 거쳐 백업 후 적용합니다(비파괴). 되돌리려면 `promptfuzz statusline uninstall`.

### 수동 설정 (선택)

직접 설정하려면 `~/.claude/settings.json`에:

```json
{
  "statusLine": {
    "type": "command",
    "command": "promptfuzz status --line",
    "padding": 0,
    "refreshInterval": 2
  }
}
```

`refreshInterval`은 상태바를 2초마다 새로 그려서, 응답 중에도 토큰이 갱신되고 터미널 폭 변화에 맞춰지게 합니다.

> ⚠️ `statusLine`은 단일 값이라 수동 편집 시 기존 설정을 덮어쓸 수 있습니다. `promptfuzz statusline install`은 이를 자동으로 백업·확인합니다.

Claude Code를 재시작하면 하단에 표시됩니다:

```
PromptFuzz[main] · 📅 120K · 💬 45K · 🔋 65% · ⏳ 8% (4h30m)
```

git 저장소 안에서 실행 중이면 이름 뒤에 현재 브랜치가 `[branch]`로 함께 표시됩니다 (detached HEAD는 짧은 SHA로 대체, git repo가 아니면 자동 생략). 터미널이 좁으면 💬 → 📅 → 리셋 시간 → 🔋 → 브랜치 순으로 자동 생략됩니다.

컨텍스트가 무거워지면 끝에 안내가 붙습니다:

```
PromptFuzz[main] · 📅 120K · 🔋 82% · ⏳ 8% (4h30m) · 🧴 /compact 어때요?
```

## 수염 5단계

임계치는 **프로필**(medium 기준)에 따라 달라집니다. 아래는 기본값(medium):

| 단계 | 한국어 이름 | 토큰 임계치 (medium) | 당신(표정+수염) | Claude 반응 | 멘트(예) |
|--|---|---|---|---|---|
| ① | 매끈 | 0~50K | `( ^_^ ) \___/` | `(◕ᴗ◕  )` | "오늘도 잘 부탁해요 아빠!" |
| ② | 까끌까끌 | 50~300K | `( o_o ) \,,,/` | `(◕．◕ )` | "아빠 오늘 좀 까끌까끌해..." |
| ③ | 북슬북슬 | 300K~1.5M | `( =_= ) \vvv/` | `(  ◕_◕)›` | "아... 따가워... 잠깐 쉬어야하지 않아요?" |
| ④ | 따갑따갑 | 1.5M~5M | `( -_- ) \www/` | `(  ╥_╥)›` | "아빠 다크서클이... 수염도 면도하고 와요.." |
| ⑤ | 고슴도치 | 5M+ | `( x_x ) \WWW/` | `( ;﹏;)›` | "이제 안아주기 힘들어요... 푹 쉬다 와요" |

> 멘트는 단계마다 2~3개 중 무작위로 표시됩니다 (위는 예시). 수염은 *당신(아빠)*에게만 자라며, Claude는 반응만 합니다.

단계가 올라가면 Claude의 응답이 끝난 직후 화면에 짧은 알림이 한 번 뜹니다 (Stop hook의 `systemMessage`). 매끈으로의 복귀(=면도 후)에는 알림이 뜨지 않습니다.

```
Stop says: 🌿 수염이 자랐어요  ② 까끌까끌 → ③ 북슬북슬

    (  ◕_◕)  "아... 따가워... 잠깐 쉬어야하지 않아요?"

💡 promptfuzz shave 로 면도 + 스트레칭
```

## 사용법

> 💡 `promptfuzz` 대신 짧은 별칭 `fuzz`를 써도 됩니다 (예: `fuzz shave`).

```bash
promptfuzz             # 환영 화면 + 사용 안내
promptfuzz status      # 오늘의 수염 보기
promptfuzz shave       # 면도 미니게임 → 스트레칭 카드
promptfuzz log         # 일자별 활동 잔디 보기
promptfuzz stats       # 회고용 통계 요약
promptfuzz time        # 이번 주 Claude와 함께한 시간 + 토큰 (추정, 저장 안 함)
promptfuzz config      # 임계치 프로필 보기/변경
promptfuzz info        # 진단용 환경 정보 (= --info)
promptfuzz install     # Claude Code에 hook 등록 + 입력창 단축어
promptfuzz uninstall   # hook·단축어·상태바 제거 (~/.promptfuzz/는 유지)
promptfuzz statusline  # 상태바 설치 (install / uninstall)
promptfuzz shortcut    # 입력창 단축어 "면도"·"수염"·"시간"·"내역" (install / uninstall)
promptfuzz name        # 이름 보기/변경 (name 콩이, name --me 철수)
promptfuzz reset       # 모든 데이터 + hook·상태바 완전 초기화 (확인 후)
promptfuzz --help      # 전체 명령 보기
```

### 임계치 프로필

사용 패턴에 따라 단계 임계치가 다릅니다. 잘 모르겠으면 기본 `medium`.

| 프로필 | 대상 | 고슴도치(⑤) 임계치 |
|---|---|---|
| `light` | Pro 플랜 + Sonnet 위주 | 1.5M |
| `medium` | 평균 (기본) | 5M |
| `heavy` | Max + Opus + Agent Teams | 15M |
| `extreme` | Agent Teams 풀가동 | 50M |

```bash
promptfuzz config                       # 현재 프로필 + 임계치 표
promptfuzz config --threshold heavy     # 프로필 변경 (단계 즉시 재계산)
promptfuzz config --quiet-hours 23-07   # 야간 알림 침묵 (해제: off)
promptfuzz config --json                # 기계 판독용
```

야간 코딩 중 잔소리가 싫다면 `--quiet-hours`로 알림을 끌 수 있어요 (활동 기록은 계속됩니다). hook이 매 턴 부담스럽다면 `PROMPTFUZZ_COMPACT=1`로 단계 변화 알림을 한 줄로 줄일 수 있습니다.

### 활동 로그 (잔디)

```bash
promptfuzz log              # 최근 30일
promptfuzz log --days 7     # 최근 7일
promptfuzz log --json       # 기계 판독용
```


```
📅 PromptFuzz log — 최근 30일

       M  T  W  T  F  S  S
  4w               .  .  .
  3w   ░  ▒  ▓  █  ▒  .  ░
  2w   ▓  █  ▒  .  ▒  .  ▒
  1w   ▓  █  ▒  ░  .  .  ▒
  now  ▓  ▓  █  ▒  ▒  ▓

활동:  . 없음  ░ 가벼움  ▒ 보통  ▓ 활발  █ 무거움
🪒 면도: 4회   🧘 스트레칭: 4회
최고 도달: ④ 따갑따갑 (2026-05-07)
```

 수염(잔디)색은 현재 프로필 임계치에 비례합니다. 기록은 90일간 보관 후 자동 정리.

### 면도 미니게임

`promptfuzz shave`를 실행하면 거품을 올리고 스트레칭 카드 한 장을 먼저 권합니다. `Enter`를 누르면 **면도 방식**을 고릅니다 (난이도가 다릅니다):

```
🪒 어떻게 면도할까요?

  1) ⚡ 레이저       — 가만히 있으면 알아서 (5초)
  2) 🔌 전기면도기   — ←/→ 키 연타
  3) 🔪 날 면도기     — 나오는 방향키 맞추기
  4) ✋ 손으로 뽑기   — 빠르게! 1초 안에 입력

  [1-4] 선택  ·  [q] 취소
```

- **⚡ 레이저** — 입력 없이 5초 후 알아서 매끈 (제일 쉬움)
- **🔌 전기면도기** — `←`/`→` 키 연타 (수염이 길수록 6→8→10번, 기존 방식)
- **🔪 날 면도기** — 화면에 뜨는 방향키(상하좌우)를 맞추기. 틀리면 *따끔!* 게이지가 한 칸 깎이고(빨강) 새 방향
- **✋ 손으로 뽑기** — 뜨는 방향키(상하좌우)를 **1초 안에**. 늦거나 틀리면 따끔 + 한 칸 깎임 + 새 방향 (제일 짜릿)

`q`로 언제든 중단(이 경우 토큰 카운터는 그대로). 비대화형 환경(Claude Code hook, CI)에서는 방식 선택 없이 자동으로 면도가 완료되고 스트레칭 카드만 한 장 출력됩니다.

완료되면 *당신* 수염이 사라지는 before/after가 뜹니다 (수염은 당신에게만!):

```
  면도 전   ( x_x )  \WWW/
     🪒  슥-삭...
  면도 후   ( ^_^ )  \___/ ✨
```

1·5·10·30·50·100번째 면도엔 축하 박스도 함께 떠요.

### 스트레칭 카드

면도 직전, 거품을 올린 채로 작은 모달이 떠 카드 한 장을 권합니다.

```
│  🧘 거북목 스트레칭 (30초)
│
│    1. 어깨를 천천히 뒤로 5번 돌리기
│    2. 턱을 가슴으로 천천히 당기기
│    3. 좌우로 천천히 고개 돌리기
│
│  ⏱  00:25  [██░░░░░░░░░░]
│
│  [Enter] 완료    [s] 다른 카드    [q] 닫기
```

카운트다운은 표시만 합니다 — 0이 돼도 *자동으로 닫히지 않습니다*. 충분히 쉬셨을 때 `Enter`로 직접 마무리하세요. 강제 종료는 휴식의 본질을 해친다고 봤습니다.

## 첫 설치 후 — 온보딩 면도

이미 한참 Claude Code를 써온 분에게도 친절하게: 첫 `install` 직후 기존 JSONL 히스토리를 한 번 훑어 누적이 ② 임계치(50K)를 넘으면 짧은 충격 화면과 함께 선택지가 나타납니다.

```
당신의 Claude Code 토큰 히스토리를 발견했어요.

    ( ;﹏;)
     \WWW/

  "아빠... 13,326,206 토큰의 수염을 가지고 계셨네요..."

이제부터 새로 시작할까요?
  [Enter] 면도하고 시작 (권장)
  [s]     이대로 두고 시작 (현실 직시 모드)
```

50K 미만이면 충격 화면 없이 조용히 넘어갑니다. 비대화형 환경에서는 자동으로 면도(=새 출발)를 선택합니다.

## 프라이버시 / 신뢰

- **외부 통신 0** — 네트워크 호출, 텔레메트리, 분석 도구 일체 없음.
- **본문 비저장·비전송** — JSONL의 `usage`(토큰 수치) 필드만 추출·저장하며, 대화 본문은 저장하거나 외부로 전송하지 않습니다. (JSON 파싱 과정에서 한 줄이 잠깐 메모리를 거치지만, `usage` 외에는 보존·전송·기록하지 않습니다.)
- **입력창 단축어** — 입력한 내용은 단축어인지 확인하는 데만 쓰고 저장·전송하지 않습니다. `내역`은 볼 때만 계산하며 프로젝트 이름을 저장하지 않습니다.
- **로컬 저장** — `~/.promptfuzz/state.json` (권한 0600).
- **일자별 로그** — `dailyLog`는 토큰 수치·단계 정보만 저장하며 90일 후 자동 정리됩니다. 시간 단위 데이터나 메시지 내용은 일절 기록하지 않습니다.
- **비파괴 hook 설치** — 기존 `~/.claude/settings.json` 보존 + 수정 전 백업, 원자적 쓰기(temp→rename)로 손상 방지. `uninstall`은 PromptFuzz가 추가한 hook과 상태바만 제거합니다.
- **읽을 수 없으면 건드리지 않음** — `settings.json`이 깨져 있으면 아무것도 쓰지 않고 원인을 알려드립니다. `state.json`이 깨져 있으면 파일을 그대로 두고 `promptfuzz reset`을 안내합니다.
- **dogfooding 패치** — v0.1.0 직전 실환경 사용에서 StretchCard 진행률 바의 race condition을 발견해 즉시 핫픽스했습니다. 우리도 매일 씁니다.

### 공유 시 주의

`~/.promptfuzz/state.json`과 `promptfuzz --info` 출력에는 로컬 경로(사용자명, 프로젝트 디렉토리명)가 포함됩니다. 버그 리포트 등에 붙여넣을 때는 이 부분을 가려주세요. (`promptfuzz status --json`, `log --json`, `stats --json`에는 경로가 없어 안전합니다.)

## 의존성 정책 (요약)

`ink`/`react`는 **`shave` 명령에서만** dynamic import로 로드됩니다. `tick`/`status`/`install`/`uninstall`은 chalk만 사용해 부팅 시간 ~60ms를 유지합니다 (PRD 13.3의 100ms 목표 준수). 자세한 정책은 [CLAUDE.md](CLAUDE.md), 코드 구조는 [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)를 보세요.

## 개발

```bash
git clone https://github.com/khv9786/promptFuzz.git
cd promptFuzz
npm install
npm run dev -- status   # 빌드 없이 즉시 실행
npm test                # vitest run
npm run build           # tsup → dist/
```

기여 환영합니다 — `docs/PRD.md`에 설계 의도, `docs/ARCHITECTURE.md`에 폴더별 책임과 새 기능 추가 가이드가 있습니다.

## 면책

- PromptFuzz는 Anthropic과 무관한 **비공식** 도구입니다 (Unofficial third-party tool, not affiliated with Anthropic).
- **Claude Buddy**는 위트를 위한 의인화된 마스코트일 뿐, 실제 Claude의 상태·의견·감정과 무관합니다.
- 스트레칭 카드의 내용은 일반적인 정보일 뿐, **의학적 조언이 아닙니다**.

## 라이선스

MIT. [LICENSE](LICENSE) 참조.
