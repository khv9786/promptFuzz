/**
 * 토큰 집계 방식 버전. 2 = message.id 중복 제거 + cache 읽기 제외.
 * 저장된 state가 이보다 낮으면(1 = 구 방식) 다음 스캔 때 로그로 한 번 재구성한다.
 */
export const COUNTING_VERSION = 2;

export type BeardStage ='smooth' | 'stubble' | 'bushy' | 'rugged' | 'hermit';

/** 임계치 프로필 ID. 상세 정의는 src/state/profiles.ts. */
export type ProfileId = 'light' | 'medium' | 'heavy' | 'extreme';

export interface StageInfo {
  id: BeardStage;
  nameKr: string;
  color: 'green' | 'yellow' | 'red';
  beardArt: string; // 당신(아빠) 수염 — 단계별, 순수 ASCII, 턱 폭(\xxx/)에 맞춤
  devFace: string; // 당신(아빠) 표정 — 단계별 피로도 (여유 → 코믹 지침), 순수 ASCII
  buddyFace: string;
  interaction: string;
  messages: string[]; // [0] = 기존 동결 멘트, 나머지는 랜덤 후보
}

export interface ShaveRecord {
  at: string;
  tokensAtShave: number;
}

/** 하루치 활동 요약. 시간 단위가 아닌 날짜 단위만 저장. */
export interface DailyEntry {
  date: string; // "YYYY-MM-DD" (로컬 시간)
  tokensAdded: number; // 그 날 추가된 토큰 (면도와 무관)
  peakStage: BeardStage; // 그 날 최고 도달 단계
  shaveCount: number; // 그 날 면도 횟수
  stretchCount: number; // 그 날 완료한 스트레칭 카드
}

/** 세션별 누적 토큰 (서브에이전트 포함). updatedAt은 오래된 세션 정리용. */
export interface SessionTotal {
  tokens: number;
  updatedAt: number; // epoch ms
}

/** @deprecated 세션별 합계(sessions)로 대체. 구버전 state 호환용 타입. */
export interface SessionUsage {
  id: string;
  transcriptPath: string;
  tokens: number;
  offset: number;
}

export interface PromptFuzzState {
  version: string;
  installedAt: string;
  cumulativeTokens: number;
  lastJsonlOffset: Record<string, number>;
  /** 파일별 마지막 message.id 꼬리 — 증분 파싱의 중복 제거용. 구버전 state엔 없음. */
  lastMessageIds?: Record<string, string[]>;
  currentStage: BeardStage;
  /** 마지막으로 알림을 낸 단계. currentStage는 상태바가 먼저 올릴 수 있어 알림 기준을 분리. 구버전엔 없음. */
  notifiedStage?: BeardStage;
  shaveHistory: ShaveRecord[];
  stretchCardsShown: string[];
  onboardingShaveDone: boolean;
  thresholdProfile: ProfileId;
  dailyLog: Record<string, DailyEntry>;
  statusViewCount: number;
  quietHours: { start: number; end: number } | null;
  /** 저장 당시 집계 방식 버전. 없으면 현재 버전으로 간주(테스트·신규), 저장본 로드 시엔 migrate가 1을 채움. */
  countingVersion?: number;
  /** 세션 id → 누적 토큰. 구버전 state엔 없음. */
  sessions?: Record<string, SessionTotal>;
  /** @deprecated sessions로 대체. 읽을 때 제거됨. */
  currentSession?: SessionUsage | null;
  /** 아이 캐릭터 이름. 없으면 'Claude'. */
  buddyName?: string;
  userName?: string;
  /** compact 안내 임계값(컨텍스트 토큰). 없으면 기본값, 0이면 끔. 구버전 state엔 없음. */
  compactHintTokens?: number;
}

export interface UsageDelta {
  inputTokens: number;
  outputTokens: number;
  total: number;
}

export interface StretchCard {
  id: string;
  title: string;
  durationSeconds: number;
  steps: string[];
}
