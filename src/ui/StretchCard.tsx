import { useState, useEffect } from 'react';
import { Box, Text, useInput } from 'ink';
import type { StretchCard as StretchCardData } from '../types/index.js';
import { classifyStretchKey } from './stretchCardKey.js';
import { computeProgressBar } from './stretchCardProgress.js';

const BAR_WIDTH = 12;

export interface StretchCardProps {
  initialCard: StretchCardData;
  pickNext: (excludeId: string) => StretchCardData; // s 키 — 현재 카드를 뺀 다른 카드 (Enter 전까지 기록 안 함)
  onComplete: (cardId: string) => void;       // Enter
  onAbort: () => void;                         // q 또는 Ctrl+C
  /** 면도 전 거품 단계. 주어지면 이 표정에 거품을 얹고 Enter 안내를 바꿈. */
  latherFace?: string;
}

export function StretchCard({ initialCard, pickNext, onComplete, onAbort, latherFace }: StretchCardProps): JSX.Element {
  const [card, setCard] = useState(initialCard);
  const [remaining, setRemaining] = useState(initialCard.durationSeconds);

  // 카드가 바뀌면 카운트다운 리셋 (방어선 #1 — race 시 늦게 도착해도 동작).
  useEffect(() => {
    setRemaining(card.durationSeconds);
  }, [card.id, card.durationSeconds]);

  // 1초마다 감소, 0에서 멈춤 (자동 종료 X).
  useEffect(() => {
    const t = setInterval(() => {
      setRemaining((r) => (r > 0 ? r - 1 : 0));
    }, 1000);
    return () => clearInterval(t);
  }, [card.id]);

  useInput((input, key) => {
    const action = classifyStretchKey(input, key);
    if (action === 'abort') {
      onAbort();
      return;
    }
    if (action === 'complete') {
      onComplete(card.id);
      return;
    }
    if (action === 'swap') {
      const next = pickNext(card.id); // 현재 카드를 제외해 같은 카드 재추첨 방지
      // 방어선 #2 — setCard와 setRemaining을 같은 batch에서 호출해
      // useEffect 발동 전 첫 render에서도 remaining > total 케이스 차단.
      setCard(next);
      setRemaining(next.durationSeconds);
    }
  });

  // 방어선 #3 — 진행률 바 계산은 순수 함수가 모든 경계 케이스 클램프.
  const { bar } = computeProgressBar({
    totalSeconds: card.durationSeconds,
    remainingSeconds: remaining,
    barWidth: BAR_WIDTH,
  });
  const mins = Math.floor(Math.max(0, remaining) / 60).toString().padStart(2, '0');
  const secs = (Math.max(0, remaining) % 60).toString().padStart(2, '0');
  const timeUp = remaining <= 0;

  return (
    <Box flexDirection="column" borderStyle="round" borderTop={false} borderBottom={false} borderRight={false} paddingX={2}>
      {latherFace ? (
        <>
          <Text>    .---.</Text>
          <Text>{`   ${latherFace}   거품 올려 드릴게요.`}</Text>
          <Text>{'   (#####)'}</Text>
          <Text dimColor>{'  "아빠 거품 산타 같아요. 하고 오면 닦아 줄게요"'}</Text>
          <Text> </Text>
        </>
      ) : null}
      <Text bold>🧘 {card.title}</Text>
      <Text> </Text>
      {card.steps.map((step, i) => (
        <Text key={i}>  {i + 1}. {step}</Text>
      ))}
      <Text> </Text>
      {timeUp ? (
        <Text color="green">✓ 시간 됐어요! 충분하셨다면 [Enter]</Text>
      ) : (
        <Text>{`⏱  ${mins}:${secs}  [${bar}]`}</Text>
      )}
      <Text> </Text>
      <Text dimColor>
        {latherFace
          ? '[Enter] 면도하러 가기    [s] 다른 카드    [q] 다음에'
          : '[Enter] 완료    [s] 다른 카드    [q] 닫기'}
      </Text>
    </Box>
  );
}
