# PromptFuzz Product Requirements Document

> 토큰을 수염으로, 휴식을 면도로 — Claude Code 사용 시간 관리 토이

| 항목 | 내용 |
|---|---|
| 문서 버전 | v1.0 (PRD Draft) |
| 작성일 | 2026-05-28 |
| 프로젝트 코드명 | PromptFuzz |
| 프로젝트 형태 | 주말 프로토타입 (1~2일) |
| 타겟 사용자 | 개발자 / 얼리어답터 |
| 참여 에이전트 | CTO, PM, 아이디어, UX/UI, 리서처, 기술고문, 아키텍트, 보안, 적합성, QA, 데이터분석, DevOps, Git Ops, 리포터 |

---

## 목차

1. [제품 개요](#1-제품-개요)
2. [문제 정의 및 기회](#2-문제-정의-및-기회)
3. [타겟 사용자](#3-타겟-사용자)
4. [핵심 컨셉 — 수염 ↔ 면도 ↔ 휴식](#4-핵심-컨셉--수염--면도--휴식)
5. [캐릭터 디자인](#5-캐릭터-디자인)
6. [수염 5단계 정의](#6-수염-5단계-정의)
7. [사용자 시나리오](#7-사용자-시나리오)
8. [기능 요구사항 (v1 MVP)](#8-기능-요구사항-v1-mvp)
9. [v2 이후 백로그](#9-v2-이후-백로그)
10. [시스템 아키텍처](#10-시스템-아키텍처)
11. [기술 스택](#11-기술-스택)
12. [데이터 모델 및 저장소](#12-데이터-모델-및-저장소)
13. [Claude Code Hook 연동](#13-claude-code-hook-연동)
14. [UI/UX 상세 — 터미널 출력 시안](#14-uiux-상세--터미널-출력-시안)
15. [보안 및 프라이버시](#15-보안-및-프라이버시)
16. [적합성 및 법적 고려사항](#16-적합성-및-법적-고려사항)
17. [품질 보증 (QA) 시나리오](#17-품질-보증-qa-시나리오)
18. [성공 지표 (KPI)](#18-성공-지표-kpi)
19. [리스크 및 완화 방안](#19-리스크-및-완화-방안)
20. [마일스톤 및 일정](#20-마일스톤-및-일정)
21. [회의록 요약](#21-회의록-요약)

---

## 1. 제품 개요

**PromptFuzz**는 Claude Code 사용량(토큰)을 추적해 사용자의 가상 수염이 자라는 CLI 토이다. 토큰이 누적될수록 수염이 길어지고, Claude Buddy(작은 ASCII 캐릭터)가 점점 더 따가워하며, 사용자는 면도(휴식 + 스트레칭) 명령으로 카운터를 리셋한다.

제품명은 **Prompt + Fuzz**의 조합이다. Fuzz는 영어로 "솜털·짧은 수염"을 뜻하며, 토큰(token)이 솜털(fuzz)처럼 자란다는 비유다.

**핵심 가치**
- **위트** — 개발자 정서에 맞는 디지털 수염 메타포
- **건강** — 거북목·허리·손목 스트레칭 권장
- **로컬 우선** — 외부 네트워크 호출 없음

---

## 2. 문제 정의 및 기회

### 2.1 문제

- AI 코딩 도구의 도입으로 개발자가 한 자리에 앉아 있는 시간이 길어지고 있다.
- 기존 'Wakatime', 'Toggl' 같은 시간 추적 도구는 객관적이지만 재미가 없어 지속 사용이 어렵다.
- '5시간 코딩 인증' 같은 SNS 공유는 과로를 미화하는 부작용이 있다.

### 2.2 기회

- Claude Code가 `~/.claude/projects/*.jsonl`에 모든 세션 로그를 남기므로 자동 추적이 가능하다.
- Claude Code의 Hook 시스템을 통해 세션 종료 시점에 우리 CLI를 자동 실행할 수 있다.
- 개발자 커뮤니티는 'bad claude' 같은 위트 있는 도구에 강한 반응을 보인다.

---

## 3. 타겟 사용자

### 3.1 1차 타겟

- Claude Code를 매일 사용하는 개발자 (20~40대)
- 얼리어답터, 개발자 트위터/X 활동 사용자
- CLI 도구에 익숙하며 `npm i -g` 같은 설치에 거부감 없는 사용자

### 3.2 페르소나

- **이름**: 민준 (32세, 백엔드 개발자)
- **상황**: Claude Code로 하루 평균 5~7시간 페어 코딩. 거북목과 어깨 결림이 일상.
- **니즈**: 쉬어가야 한다는 건 알지만 알람은 무시하게 된다. 위트 있는 '쉬는 핑계'가 필요.

---

## 4. 핵심 컨셉 — 수염 ↔ 면도 ↔ 휴식

### 4.1 메타포 구조

개발자(아빠) → 수염이 자란다(토큰 누적) → 아이(Claude Buddy)가 따가워한다 → 면도(=휴식 + 스트레칭) → 다시 매끈해진다.

### 4.2 톤 가이드

- 죄책감 NO, 귀여움/위트 YES.
- Claude Buddy는 짜증내지 않고 '슬퍼하거나 살짝 삐친다'.
- 개발자에게 'OOO 좀 쉬어요!'가 자연스럽게 전달되도록.
- 과로 미화 금지 — '수염이 길다'가 자랑이 아니라 신호로 보이게.

### 4.3 의인화 가이드

Claude Buddy는 '비공식 마스코트'로서 작고 둥근 ASCII 캐릭터로 디자인된다. README 및 도움말에 'AI를 의인화한 위트 요소이며 실제 AI의 감정과 무관함'을 명시한다.

---

## 5. 캐릭터 디자인

### 5.1 두 캐릭터 구조

터미널 좌우 배치 + 가운데 상호작용 표시(💕 / ~ / ⚡ / 💢 / 💔).

| 역할 | 캐릭터 | 표현 방식 |
|---|---|---|
| 개발자(사용자) | 수염 자라는 ASCII 얼굴 | 단계별로 턱 부분의 ASCII 패턴이 변함 |
| Claude Buddy | 둥근 ASCII 마스코트 | 단계별로 표정(눈/입)이 변함 |
| 상호작용 | 가운데 이모지/심볼 | 관계 상태를 한눈에 표시 |

### 5.2 ASCII 아트 시안

매끈 단계:
```
       .---.                    .---.
      ( ^ ^ )    💕    (◕ᴗ◕)
       \_‿_/                    \___/
       당신                   Claude
```

따갑따갑 단계:
```
       .---.                    .---.
      ( o o )    💢    (╥﹏╥)
       \▓▓▓/                    \___/
```

---

## 6. 수염 5단계 정의

단계 임계치는 v1에서 직관적으로 설정하고, v2에서 사용자 패턴 학습으로 자동 조정한다.

임계치는 **프로필**(light/medium/heavy)에 따라 달라진다. 아래는 기본값 medium 기준.

| 단계 | 토큰 임계치 (medium) | 수염 상태 | Claude Buddy 표정 | 멘트 | 사용 가능 |
|---|---|---|---|---|---|
| ① 매끈 | 0~50K | 없음 | `(◕ᴗ◕)` | "오늘도 잘 부탁해요 아빠!" | 자유 |
| ② 까끌까끌 | 50~300K | 솜털 | `(•_• )` | "아빠 오늘 좀 까끌까끌해..." | 자유 |
| ③ 북슬북슬 | 300K~1.5M | ▒▒▒ | `(>﹏<)` | "아... 따가워요... 잠깐 쉬어가요?" | 경고 |
| ④ 따갑따갑 | 1.5M~5M | ▓▓▓ | `(╥﹏╥)` | "아빠 무서워요... 면도하고 와요..." | 강력권장 |
| ⑤ 고슴도치 | 5M+ | ███ | `(;﹏;)` | "이제 안아주기 힘들어요... 푹 쉬다 와요" | 강제휴식 신호 |

**프로필별 ⑤ 고슴도치 임계치**: light 1.5M / medium 5M / heavy 15M / extreme 50M. `promptfuzz config --threshold`로 전환. 실측 결과 Opus + Agent Teams 풀가동 시 하루 수천만 토큰에 도달해(관측 65M+), 단일 임계치로는 Sonnet 사용자와 동일 경험을 줄 수 없어 4단 프로필을 도입했다. (주의: 이 관측치는 cache 읽기와 중복 줄을 포함한 구 집계 기준이다. 현재 기준(cache 읽기 제외·중복 제거)에서는 같은 사용이 약 1/16 수준이라, 한 사용자 실측(활동일 약 2M/일) 기준으로 `medium` 임계치가 대체로 유효하다. 프로필 재보정은 별도 과제.)

---

## 7. 사용자 시나리오

### 7.1 시나리오 A — 첫 설치

1. 사용자가 `npm install -g promptfuzz` 실행.
2. `promptfuzz install` 명령으로 `~/.claude/settings.json`에 Hook을 안전하게 추가.
3. `promptfuzz status` 실행 → 현재 단계 ① 매끈, "오늘도 잘 부탁해요 아빠!" 멘트 출력.

### 7.2 시나리오 B — 일상 사용

1. Claude Code로 코딩 작업 → 매 세션 종료마다 Hook이 `promptfuzz tick` 호출.
2. 내부적으로 JSONL 파싱 → 누적 토큰 갱신 → 상태 파일 저장.
3. 단계가 올라갈 때만 자동 출력 (③ 진입 시점에 `promptfuzz status` 자동 표시 옵션).

### 7.3 시나리오 C — 면도

1. 사용자가 `promptfuzz shave` 입력.
2. 면도 미니게임 시작 → 방향키로 ▓▓▓을 좌우로 밀어내기.
3. 완료 후 스트레칭 카드 1장 랜덤 출력 → 카운터 0으로 리셋.

---

## 8. 기능 요구사항 (v1 MVP)

| # | 기능 | 우선순위 | 상세 설명 |
|---|---|---|---|
| F1 | 설치 / 제거 명령 | P0 | `promptfuzz install / uninstall` — Hook 자동 등록/제거 |
| F2 | JSONL 파서 | P0 | `~/.claude/projects/**/*.jsonl` 읽어 토큰 합산 (본문 무시) |
| F3 | State Engine | P0 | 토큰 → 단계 매핑, 면도 리셋 처리 |
| F4 | status 명령 | P0 | 두 캐릭터 + 멘트 + 누적 토큰 출력 |
| F5 | tick 명령 (Hook용) | P0 | 내부 호출 전용, 상태 갱신 및 단계 변화 시 알림 |
| F6 | shave 명령 | P0 | 면도 미니게임 + 카운터 리셋 |
| F7 | 스트레칭 카드 | P0 | 5~7종 (거북목, 허리, 손목, 어깨, 눈) |
| F8 | 단계별 색상 | P1 | chalk로 매끈=초록, 북슬북슬=노랑, 따갑따갑 이상=빨강 |
| F9 | 도움말 / 버전 | P1 | `promptfuzz --help`, `--version` |
| F10 | config 명령 | P1 | `promptfuzz config [--threshold <id>] [--quiet-hours <range>] [--json]` — 프로필(light/medium/heavy/extreme)·침묵 시간대 보기·변경 |
| F11 | log 명령 | P1 | `promptfuzz log [--days N] [--json]` — 일자별 활동 잔디 시각화 (dailyLog, 90일 보관) |
| F12 | info 명령 | P2 | `promptfuzz info` (= `--info`) — 진단용 환경/상태/hook/활동 요약 |
| F13 | stats 명령 | P2 | `promptfuzz stats [--days N] [--json]` — 회고용 통계 요약 |
| F14 | reset 명령 | P2 | `promptfuzz reset [--yes]` — 전체 초기화 (확인 후) |
| F15 | 축약 알림 | P2 | `PROMPTFUZZ_COMPACT=1` — 단계 변화 알림 1줄 |
| F16 | status 교육/요약 | P2 | 첫 5회 교육 멘트 + 최근 7일 미니 요약, `--json` |
| F17 | status --line | P1 | `promptfuzz status --line` — Claude Code 상태바(statusLine)용 한 줄 출력. 상시 표시, 토큰 0. 호출마다 증분 스캔(변경 없으면 ~10ms)을 lock 없이 시도해 누적·오늘·세션을 같은 기준으로 갱신(§13.4) |

---

## 9. v2 이후 백로그

- SNS 공유 카드 생성 (이미지 다운로드)
- 웹 대시보드 (통계, 그래프, 친구 비교)
- 개인화된 임계치 (사용 패턴 학습)
- 하드 차단 모드 옵션 (exit code 2)
- 멀티 캐릭터 / 테마 (수염 외 다른 시각화)
- Cursor / Codex 등 다른 AI 코딩 도구 지원
- 팀 / 리더보드 (백엔드 필요)

---

## 10. 시스템 아키텍처

### 10.1 컴포넌트 구성

핵심 4 컴포넌트 + 2 지원 모듈로 구성된다.

| 컴포넌트 | 역할 | 주요 책임 |
|---|---|---|
| Parser | 데이터 추출 | JSONL 스트리밍 파싱, usage 필드만 추출, 본문 즉시 폐기 |
| State Engine | 비즈니스 로직 | 누적 토큰 → 단계 계산, 면도 이벤트 처리, 통계 집계 |
| UI Renderer | Ink 컴포넌트 | Beard, Buddy, Message, ShaveGame, StretchCard |
| Hook Manager | 외부 통합 | `~/.claude/settings.json` 안전 편집, 기존 hook 보존 |
| Commands | CLI 엔트리 | install, status, shave, tick, uninstall |
| Storage | 영속화 | `~/.promptfuzz/state.json` (권한 0600) |

### 10.2 데이터 흐름

```
Claude Code 세션
  → JSONL 로그 기록 (~/.claude/projects/*.jsonl)
  → Hook 발동 (Stop event)
  → promptfuzz tick
  → Parser (토큰 추출)
  → State Engine (단계 계산)
  → Storage 갱신 (~/.promptfuzz/state.json)
  → UI Renderer (필요 시)
  → 터미널 출력
```

### 10.3 설계 원칙

- **로컬 우선 (Local-first)**: 외부 네트워크 호출 0, 텔레메트리 0.
- **본문 무시 (Content-blind)**: JSONL의 프롬프트/응답 본문을 사용·저장·누적하지 않음. 줄 단위 JSON 파싱 중에만 잠깐 메모리를 거치고 즉시 폐기.
- **비파괴 (Non-destructive)**: Hook 등록 시 기존 설정 보존, uninstall로 완전 복구 가능.
- **단일 책임 (SRP)**: Parser는 토큰만, State는 단계만, Renderer는 출력만.

---

## 11. 기술 스택

| 영역 | 선택 | 이유 |
|---|---|---|
| 언어 | TypeScript | Claude Code와 동일, 타입 안전성 |
| 런타임 | Node.js 18+ | npm 글로벌 설치 표준 |
| 터미널 UI | Ink (React for CLI) | 미니게임/카드 인터랙션에 강력 |
| CLI 프레임워크 | Commander.js | 사실상 표준 |
| 색상 | chalk | Ink와 호환, 사실상 표준 |
| 빌드 | tsup | ESM/CJS 듀얼 빌드 간편 |
| 테스트 | vitest | TS 친화적이고 빠름 |
| 상태 저장 | JSON 파일 (`~/.promptfuzz/`) | 백엔드 불필요 |

---

## 12. 데이터 모델 및 저장소

### 12.1 ~/.promptfuzz/state.json 스키마

```json
{
  "version": "1.0",
  "installedAt": "2026-05-28T10:00:00Z",
  "cumulativeTokens": 87500,
  "lastJsonlOffset": { "/path/to/session.jsonl": 12345 },
  "currentStage": "stubble",
  "shaveHistory": [
    { "at": "2026-05-27T14:30:00Z", "tokensAtShave": 145000 }
  ],
  "stretchCardsShown": ["turtle-neck", "lower-back"],
  "onboardingShaveDone": true,
  "thresholdProfile": "medium",
  "statusViewCount": 3,
  "quietHours": { "start": 23, "end": 7 },
  "dailyLog": {
    "2026-05-28": {
      "date": "2026-05-28",
      "tokensAdded": 87500,
      "peakStage": "stubble",
      "shaveCount": 1,
      "stretchCount": 2
    }
  }
}
```

- `thresholdProfile`: `light` | `medium` | `heavy` | `extreme`. 단계 임계치 세트 선택. 누락/손상 시 `medium`으로 복구.
- `statusViewCount`: status 누적 조회 횟수. 첫 5회 교육 멘트에만 사용.
- `quietHours`: `{ start, end }` (0-23시) 또는 `null`. 범위 내엔 단계 변화 알림 침묵(기록은 계속). start>end면 자정 넘김.
- `dailyLog`: 날짜(YYYY-MM-DD) → 그날 활동 요약. **날짜 단위만** 저장(시간 단위 X). 90일 후 자동 정리.

### 12.2 파일 권한

- `~/.promptfuzz/` → 0700 (소유자만 읽기/쓰기/실행)
- `state.json` → 0600 (소유자만 읽기/쓰기)

---

## 13. Claude Code Hook 연동

### 13.1 사용할 Hook 이벤트

- **Stop hook**: 사용자 턴 종료 시점마다 발동. 가벼운 갱신에 적합.
- **SessionEnd hook**: 세션 종료 시점에 발동. 일일 통계 갱신용.

### 13.2 settings.json 변경 예시

```json
{
  "hooks": {
    "Stop": [{
      "hooks": [{
        "type": "command",
        "command": "promptfuzz tick"
      }]
    }]
  }
}
```

### 13.3 안전성

- install 시 `settings.json`을 백업 (`settings.json.bak`)
- 기존 Stop hook이 있으면 배열에 추가, 덮어쓰지 않음
- uninstall은 우리가 추가한 항목만 제거
- tick 명령은 빠르게 종료 (< 100ms 목표)

### 13.4 상태바(statusLine) 연동

Hook이 *추적*이라면, statusLine은 *상시 표시*다. Claude Code 하단 상태바에 셸 명령을 등록하면 매 메시지(최대 300ms 쓰로틀)마다 그 출력의 첫 줄이 표시된다.

```json
{
  "statusLine": {
    "type": "command",
    "command": "promptfuzz status --line",
    "padding": 0
  }
}
```

- `status --line`은 호출마다 `refreshState()`로 증분 스캔(offset 이후만 읽음, 변경 없으면 ~10ms)을 수행해 누적·오늘·세션 토큰을 같은 시점·같은 기준으로 갱신한다. `state.json` lock을 기다리지 않고 한 번만 시도하며, 다른 작업이 잡고 있으면 저장 없이 읽기만 한다. 변화가 있을 때만 저장한다.
- 세션 토큰은 `state.json`의 `sessions`(세션 id → 누적)에서 읽는다. 세션 id는 로그 경로로 구분하며(`<project>/<session>.jsonl`, 서브에이전트는 `<session>/subagents/*.jsonl`을 부모 세션에 합산) 면도와 무관하게 세션 시작부터의 합계다. stdin에 `session_id`가 있으면 그 세션, 없으면 가장 최근 활동 세션을 보여준다.
- 토큰 집계 기준: 같은 `message.id`는 한 번만 세고(content 블록마다 같은 usage 줄이 중복 기록됨), `input + cache 생성 + output`만 센다. cache 읽기는 같은 컨텍스트 재읽기라 제외한다(실측: 전체의 약 94%). 날짜별 기록은 엔트리 `timestamp`의 로컬 날짜 기준이다. 구 방식(중복·cache 읽기 포함)으로 저장된 state는 첫 스캔 때 남은 로그로 한 번 재구성한다(`countingVersion`).
- statusLine은 Claude API 턴이 아니라 하버스가 실행하는 셸 명령이므로 **토큰을 소비하지 않는다**. (슬래시 커맨드로 상태를 확인하면 턴 1회의 컨텍스트가 다시 토큰으로 잡히는 "역설"이 있으나, statusLine은 그 역설이 없다.)
- 역할 분담: **hook `tick` = 토큰 추적 + 단계 상승 알림**(알림 기준은 `notifiedStage`), **statusLine = 상시 표시**(+ 같은 증분 스캔으로 실시간 갱신, 알림은 판단하지 않음). 둘 다 토큰 0. 상태바가 `currentStage`를 먼저 올려도 알림은 `notifiedStage`와 비교하므로 사라지지 않는다.
- statusLine hook stdin의 `context_window` 필드로 컨텍스트 창 잔여율도 표시한다. 이 값은 그 순간의 값을 그대로 보여줄 뿐 `state.json`에 저장하지 않는다.
- 비파괴: `statusLine`은 단일 값이라 기존 설정이 있으면 백업 후 신중히 병합해야 한다(hook 배열과 달리 append 불가). v0.1.0에서는 옵트인 문서로 안내하며 자동 설치하지 않는다.

---

## 14. UI/UX 상세 — 터미널 출력 시안

### 14.1 promptfuzz status (③ 북슬북슬 단계 예시)

```
┌─────────────────────────────────────────────────────────────┐
│                PromptFuzz ─ 오늘의 수염                       │
│                                                             │
│      .---.                              .---.              │
│     ( o o )            ⚡             (>﹏<)              │
│      \▒▒▒/                              \___/              │
│       당신                              Claude              │
│                                                             │
│   "아... 따가워요... 잠깐 쉬어가요?"                         │
│                                                             │
│   누적: 87,500 토큰 | 단계: 북슬북슬 | 세션: 4시간           │
│                                                             │
│   💡 'promptfuzz shave' 명령으로 면도 + 스트레칭             │
└─────────────────────────────────────────────────────────────┘
```

### 14.2 promptfuzz shave

```
면도하기 — 방향키로 수염을 쓸어내세요

      .---.
     ( o o )
      \▓▓▓/      ← ▓ 를 ← 또는 → 로 밀어내세요

   [██████░░░░] 60%
```

### 14.3 스트레칭 카드

```
┌─────────────────────────────────────┐
│  🧘 면도 끝! 잠깐 스트레칭 카드      │
├─────────────────────────────────────┤
│  거북목 스트레칭 (30초)              │
│                                     │
│  1. 어깨를 천천히 뒤로 5번 돌리기    │
│  2. 턱을 가슴으로 천천히 당기기      │
│  3. 좌우로 천천히 고개 돌리기        │
│                                     │
│  [Enter] 완료    [s] 다른 카드       │
└─────────────────────────────────────┘
```

### 14.4 색상 가이드 (chalk)

| 단계 | 색상 | 의미 |
|---|---|---|
| 매끈 / 까끌까끌 | 녹색 (green) | 건강한 상태 |
| 북슬북슬 | 노란색 (yellow) | 주의 / 경고 |
| 따갑따갑 / 고슴도치 | 빨간색 (red) | 휴식 필요 |

---

## 15. 보안 및 프라이버시

### 15.1 원칙

- **외부 통신 0**: 네트워크 호출, 텔레메트리, 분석 도구 일체 없음
- **본문 격리**: JSONL의 user/assistant message 본문을 사용·저장·출력하지 않음. 줄을 `JSON.parse`하는 동안만 메모리를 거치며, `usage`와 집계용 메타데이터(`message.id`, `timestamp`)만 추출
- **최소 권한**: `~/.promptfuzz/` → 0700, `state.json` → 0600

### 15.2 보안 체크리스트

1. JSONL 파서는 라인 단위 스트리밍 (전체 메모리 로드 금지)
2. `usage` 필드 외 모든 키는 즉시 폐기
3. `settings.json` 편집 전 백업 생성
4. uninstall 명령으로 완전 제거 가능 검증
5. README에 'Telemetry: NONE' 명시

---

## 16. 적합성 및 법적 고려사항

### 16.1 브랜드

- 'Claude'는 Anthropic의 상표. CLI 내부 표현은 'Claude Buddy' 같은 위트 표현 사용.
- README 최상단에 'Unofficial third-party tool, not affiliated with Anthropic' 명시.
- Anthropic 공식 로고/마크 사용 금지.

### 16.2 제품명 'PromptFuzz'

- npm 패키지 동일명 존재 여부 확인 (DevOps 사전 작업)
- 필요 시 대안: 'fuzz', 'shavebot', 'claude-fuzz'

### 16.3 의인화 고지

README와 CLI `--help` 출력에 다음 문구 포함:

```
PromptFuzz uses an anthropomorphized mascot ('Claude Buddy') for
playful expression. The mascot's reactions are not the actual
state, opinion, or emotion of Anthropic's Claude.
```

### 16.4 건강 면책

스트레칭 카드는 일반적인 건강 정보로, 의학적 조언이 아님을 명시한다.

---

## 17. 품질 보증 (QA) 시나리오

### 17.1 핵심 시나리오

| # | 시나리오 | 기대 결과 |
|---|---|---|
| TC-01 | Hook 미설치 상태에서 status 실행 | 친절한 안내 메시지 출력 |
| TC-02 | JSONL 파일 없을 때 status 실행 | 0 토큰, 매끈 단계로 정상 표시 |
| TC-03 | 토큰 누적에 따라 단계 변화 | 임계치 정확히 감지 |
| TC-04 | shave 완료 후 status 재확인 | 카운터 0, 매끈 단계 복귀 |
| TC-05 | 여러 프로젝트 JSONL 동시 누적 | 전체 합산 정상 |
| TC-06 | install / uninstall 반복 실행 | 설정 파일 손상 없음 |
| TC-07 | settings.json 기존 hook 보존 | 다른 도구의 hook 영향 없음 |
| TC-08 | tick 명령 실행 속도 | 100ms 이내 종료 |

### 17.2 엣지 케이스

- 권한 부족으로 `~/.claude/projects` 읽기 실패 → 사용자 안내
- JSONL 중간에 손상된 라인 → 해당 라인만 스킵, 나머지 처리
- 시스템 시계가 비정상 → 카운터에는 영향 없음 (토큰만 기반)
- 매우 큰 누적치 (>1M 토큰) → 고슴도치 단계 유지

---

## 18. 성공 지표 (KPI)

### 18.1 v1 (주말 프로토타입)

- 설치 후 첫 status 실행까지 5분 이내
- 로컬에서 정상 작동하는 5가지 명령 (install/status/shave/tick/uninstall)
- 핵심 QA 시나리오 8건 통과

### 18.2 v2 이후 (공개 시 측정)

- 주간 활성 사용자 (WAU)
- 평균 면도 횟수 / 일
- 스트레칭 카드 완료율
- GitHub Star, npm 다운로드

---

## 19. 리스크 및 완화 방안

| 리스크 | 영향 | 완화 방안 |
|---|---|---|
| Claude Code JSONL 포맷 변경 | 파서 오작동 | 스키마 검증 + 폴백 (수동 입력) |
| Hook API 변경 | tick 미발동 | Hook 미설치 안내 메시지로 대응 |
| Anthropic 브랜드 정책 | 이름/문구 수정 요청 가능 | Claude → Claude Buddy로 마스코트화 |
| 과로 미화 우려 | 건강 메시지 약화 | 톤 가이드 엄수, 임계치 보수적 설정 |
| JSONL에 민감 정보 포함 | 프라이버시 노출 | 본문 무시 정책 + 코드 리뷰 강화 |
| 주말 일정 초과 | MVP 미완성 | F1~F7 P0 기능 우선, F8~F9 보류 |

---

## 20. 마일스톤 및 일정

주말 1~2일 분량 기준 (변경 가능):

| 시점 | 마일스톤 | 산출물 |
|---|---|---|
| Day 0 종료 | PRD 확정 | 본 문서 |
| Day 1 오전 | 스켈레톤 + Parser | TS 프로젝트, JSONL 파서 동작 |
| Day 1 오후 | State + Commands | status / tick 동작 |
| Day 1 저녁 | Hook Manager | install / uninstall 동작 |
| Day 2 오전 | UI Renderer (Ink) | 두 캐릭터 출력, 색상 |
| Day 2 오후 | shave 미니게임 + 스트레칭 | 면도 + 카드 |
| Day 2 저녁 | QA + README | 8개 시나리오 통과, npm publish 준비 |

---

## 21. 회의록 요약

### 1차 회의 — 에이전트 구성 및 컨셉 브레인스토밍
- 13인 에이전트 + 오케스트레이터 구조 확정
- 방향: 순수 엔터테인먼트 / 개발자 / 주말 프로토타입

### 2차 회의 — PromptFuzz 컨셉 디테일
- 토큰 추적: 자동 (JSONL 파싱)
- 배포: CLI 도구 (npm 글로벌)
- 캐릭터: 도트/ASCII 아트
- 공유: v2 보류

### 2-1차 후속 — 기술 검증
- `~/.claude/projects/*.jsonl` 파싱이 표준 방식임을 확인
- Hook은 토큰 카운트 직접 전달 X — Stop/SessionEnd 트리거만 활용
- MVP 기능 7개 확정

### 3차 회의 — 아키텍처 및 디자인 재정비
- 메시지 구조 재설계: 개발자(아빠) ↔ Claude Buddy(아이)
- 톤: 죄책감 아닌 귀여움/위트
- 아키텍처: Parser / State / UI / Hook Manager + Commands / Storage
- 의인화 가이드 + 적합성 면책 조항 추가

### 4차 회의 — 폴더 구조 및 스켈레톤
- TypeScript + Ink + Commander 스택 확정
- 22개 파일 스켈레톤 생성, 16개 테스트 통과

### 5차 회의 — Git 관리 체계
- Git Ops 에이전트 신설 (총 14인)
- 레포: github.com/khv9786/promptFuzz
- 브랜치 전략: main 중심, Conventional Commits
- CI: GitHub Actions로 typecheck + build + test 자동화

---

*— 문서 끝 —*
