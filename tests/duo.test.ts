import { describe, it, expect } from 'vitest';
import { CLAUDE_GAP, buddyFacing, renderDuo, visualWidth } from '../src/ui/duo.js';
import { getStage, STAGE_ORDER } from '../src/state/stages.js';

describe('CLAUDE_GAP (거리두기)', () => {
  it('단계가 올라갈수록 거리가 멀어진다 (단조 증가)', () => {
    let prev = -1;
    for (const id of STAGE_ORDER) {
      const gap = CLAUDE_GAP[id];
      expect(gap).toBeGreaterThanOrEqual(prev);
      prev = gap;
    }
  });

  it('매끈은 가장 가깝고(0), 고슴도치는 가장 멀다', () => {
    expect(CLAUDE_GAP.smooth).toBe(0);
    expect(CLAUDE_GAP.hermit).toBeGreaterThan(CLAUDE_GAP.rugged);
  });
});

describe('buddyFacing (고개 돌림)', () => {
  it('가까운 단계(①②)는 정면 — 시선 꼬리 없음', () => {
    expect(buddyFacing(getStage('smooth'))).not.toContain('›');
    expect(buddyFacing(getStage('stubble'))).not.toContain('›');
  });

  it('먼 단계(③④⑤)는 돌아봄 — 시선 꼬리 포함', () => {
    expect(buddyFacing(getStage('bushy'))).toContain('›');
    expect(buddyFacing(getStage('rugged'))).toContain('›');
    expect(buddyFacing(getStage('hermit'))).toContain('›');
  });

  it('buddyFace 표정 자체는 보존', () => {
    expect(buddyFacing(getStage('hermit'))).toContain(getStage('hermit').buddyFace);
  });
});

describe('renderDuo', () => {
  it('항상 4줄 (머리/얼굴/몸/라벨)', () => {
    for (const id of STAGE_ORDER) {
      expect(renderDuo(getStage(id))).toHaveLength(4);
    }
  });

  it('당신/Claude 라벨이 마지막 줄에 함께', () => {
    const last = renderDuo(getStage('rugged'))[3]!;
    expect(last).toContain('당신');
    expect(last).toContain('Claude');
  });

  it('모든 단계가 터미널 폭 80 안 (들여쓰기 2 포함)', () => {
    for (const id of STAGE_ORDER) {
      const maxw = Math.max(...renderDuo(getStage(id)).map((l) => ('  ' + l).length));
      expect(maxw).toBeLessThan(80);
    }
  });

  it('단계가 멀수록 Claude 블록이 더 오른쪽으로 밀린다', () => {
    // gap이 커질수록 얼굴 줄이 길어짐 (Claude가 밀려나므로)
    const smoothLen = renderDuo(getStage('smooth'))[1]!.length;
    const hermitLen = renderDuo(getStage('hermit'))[1]!.length;
    expect(hermitLen).toBeGreaterThan(smoothLen);
  });

  // dev 블록(18) + MID(6) = 24글자 고정. 그 뒤 gap + buddy.
  const PREFIX = 24;

  it('단계 내 정렬: 머리/몸의 Claude 블록이 PREFIX+gap 동일 위치(글자 인덱스)에서 시작', () => {
    // 머리/몸 줄은 dev가 ASCII라 글자수=시각폭=18. (라벨 줄 당신은 한글이라
    // 글자수<시각폭 — 시각 정렬은 맞지만 글자 인덱스 검증에선 제외.)
    for (const id of STAGE_ORDER) {
      const rows = renderDuo(getStage(id));
      const at = PREFIX + CLAUDE_GAP[id];
      expect(rows[0]!.slice(at)).toBe('.---.'); // buddy 머리
      expect(rows[2]!.slice(at)).toBe('\\___/'); // buddy 몸
    }
  });

  it('얼굴 줄은 머리/몸보다 1칸 왼쪽 — 하트는 줄 끝, Claude 앞은 순수 ASCII', () => {
    for (const id of STAGE_ORDER) {
      const stage = getStage(id);
      const rows = renderDuo(stage);
      const at = PREFIX + CLAUDE_GAP[id];
      // 얼굴 줄 Claude(버디 얼굴)는 머리/몸(at)보다 1칸 왼쪽(at-1)에서 시작 — 착시 보정
      expect(rows[1]!.slice(at - 1).startsWith(buddyFacing(stage))).toBe(true);
      // Claude 앞엔 가변폭 글리프 없음 — 순수 ASCII (cmd 포함 정렬 안정성 보장)
      expect(/^[\x00-\x7f]*$/.test(rows[1]!.slice(0, at - 1))).toBe(true);
      // 상호작용 글리프는 줄 끝(Claude 뒤)에 존재 (제거되지 않음)
      expect(rows[1]!.endsWith(` ${stage.interaction}`)).toBe(true);
    }
  });
});

describe('visualWidth', () => {
  it('ASCII는 1칸, 이모지/한글은 2칸', () => {
    expect(visualWidth('abc')).toBe(3);
    expect(visualWidth('~')).toBe(1);
    expect(visualWidth('당신')).toBe(4);
    expect(visualWidth('💕')).toBe(2);
  });
});

describe('renderDuo 이름 라벨', () => {
  it('내 이름을 바꿔도 80칸을 넘지 않고 Claude 위치(열)가 변하지 않는다', () => {
    const name = 'abcdefgh';
    for (const id of STAGE_ORDER) {
      const stage = getStage(id);
      const base = renderDuo(stage, name);
      const custom = renderDuo(stage, name, '철수철수');
      expect(custom[3]).toContain('철수철수');
      expect(visualWidth(custom[3]!)).toBeLessThanOrEqual(80);
      // 라벨 줄에서 아이 이름이 시작하는 열은 기본(당신)과 같아야 정렬이 유지됨
      const col = (row: string) => visualWidth(row.slice(0, row.indexOf(name)));
      expect(col(custom[3]!)).toBe(col(base[3]!));
    }
  });
});
