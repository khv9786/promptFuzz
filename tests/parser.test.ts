import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { writeFile, mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { parseJsonlFile } from '../src/parser/jsonl-stream.js';

let tmpDir: string;
let jsonlPath: string;

beforeEach(async () => {
  tmpDir = await mkdtemp(join(tmpdir(), 'promptfuzz-test-'));
  jsonlPath = join(tmpDir, 'session.jsonl');
});

afterEach(async () => {
  await rm(tmpDir, { recursive: true, force: true });
});

describe('parseJsonlFile', () => {
  it('빈 파일은 0 토큰', async () => {
    await writeFile(jsonlPath, '');
    const result = await parseJsonlFile(jsonlPath, 0);
    expect(result.delta.total).toBe(0);
  });

  it('usage 필드에서 input/output 토큰을 합산', async () => {
    const lines = [
      JSON.stringify({
        message: { usage: { input_tokens: 100, output_tokens: 50 } },
      }),
      JSON.stringify({
        message: { usage: { input_tokens: 200, output_tokens: 80 } },
      }),
    ];
    await writeFile(jsonlPath, lines.join('\n') + '\n');

    const result = await parseJsonlFile(jsonlPath, 0);
    expect(result.delta.inputTokens).toBe(300);
    expect(result.delta.outputTokens).toBe(130);
    expect(result.delta.total).toBe(430);
  });

  it('cache 생성은 input에 합산하고 cache 읽기는 제외한다', async () => {
    const line = JSON.stringify({
      message: {
        usage: {
          input_tokens: 100,
          cache_creation_input_tokens: 50,
          cache_read_input_tokens: 30_000,
          output_tokens: 20,
        },
      },
    });
    await writeFile(jsonlPath, line + '\n');

    const result = await parseJsonlFile(jsonlPath, 0);
    expect(result.delta.inputTokens).toBe(150);
    expect(result.delta.outputTokens).toBe(20);
  });

  it('usage 없는 엔트리는 무시', async () => {
    const lines = [
      JSON.stringify({ message: { content: 'Hello' } }),
      JSON.stringify({ type: 'metadata' }),
      JSON.stringify({ message: { usage: { input_tokens: 10, output_tokens: 5 } } }),
    ];
    await writeFile(jsonlPath, lines.join('\n') + '\n');

    const result = await parseJsonlFile(jsonlPath, 0);
    expect(result.delta.total).toBe(15);
  });

  it('손상된 JSON 라인은 스킵', async () => {
    const lines = [
      'not a json',
      JSON.stringify({ message: { usage: { input_tokens: 100, output_tokens: 50 } } }),
      '{broken',
    ];
    await writeFile(jsonlPath, lines.join('\n') + '\n');

    const result = await parseJsonlFile(jsonlPath, 0);
    expect(result.delta.total).toBe(150);
  });

  it('fromOffset을 사용하면 증분 파싱', async () => {
    const firstBatch = JSON.stringify({
      message: { usage: { input_tokens: 100, output_tokens: 50 } },
    }) + '\n';
    await writeFile(jsonlPath, firstBatch);

    const first = await parseJsonlFile(jsonlPath, 0);
    expect(first.delta.total).toBe(150);

    const secondBatch = firstBatch + JSON.stringify({
      message: { usage: { input_tokens: 30, output_tokens: 20 } },
    }) + '\n';
    await writeFile(jsonlPath, secondBatch);

    const second = await parseJsonlFile(jsonlPath, first.newOffset);
    expect(second.delta.total).toBe(50);
  });
});

function msgLine(id: string, input: number, output: number, timestamp?: string): string {
  return JSON.stringify({ timestamp, message: { id, usage: { input_tokens: input, output_tokens: output } } }) + '\n';
}

describe('parseJsonlFile 중복 제거', () => {
  it('같은 message.id의 여러 줄은 한 번만 센다', async () => {
    await writeFile(
      jsonlPath,
      msgLine('m1', 100, 50) + msgLine('m1', 100, 50) + msgLine('m2', 10, 5) + msgLine('m1', 100, 50),
    );
    const result = await parseJsonlFile(jsonlPath, 0);
    expect(result.delta.total).toBe(165);
  });

  it('id가 없는 줄은 그대로 센다', async () => {
    const noId = JSON.stringify({ message: { usage: { input_tokens: 10, output_tokens: 0 } } }) + '\n';
    await writeFile(jsonlPath, noId + noId);
    expect((await parseJsonlFile(jsonlPath, 0)).delta.total).toBe(20);
  });

  it('증분 경계를 넘는 중복도 tailIds로 제거한다', async () => {
    await writeFile(jsonlPath, msgLine('m1', 100, 50));
    const first = await parseJsonlFile(jsonlPath, 0);
    expect(first.tailIds).toEqual(['m1']);

    await writeFile(jsonlPath, msgLine('m1', 100, 50) + msgLine('m1', 100, 50) + msgLine('m2', 7, 3));
    const second = await parseJsonlFile(jsonlPath, first.newOffset, first.tailIds);
    expect(second.delta.total).toBe(10); // m2만
  });

  it('tailIds는 최근 8개만 유지', async () => {
    const lines = Array.from({ length: 12 }, (_, i) => msgLine(`m${i}`, 1, 0)).join('');
    await writeFile(jsonlPath, lines);
    const result = await parseJsonlFile(jsonlPath, 0);
    expect(result.tailIds).toEqual(['m4', 'm5', 'm6', 'm7', 'm8', 'm9', 'm10', 'm11']);
  });
});

describe('parseJsonlFile 미완성 줄', () => {
  it('개행 없이 끝난 마지막 줄은 세지 않고 오프셋도 올리지 않는다', async () => {
    const complete = msgLine('m1', 100, 50);
    const partial = msgLine('m2', 10, 5).trimEnd();
    await writeFile(jsonlPath, complete + partial);

    const first = await parseJsonlFile(jsonlPath, 0);
    expect(first.delta.total).toBe(150);
    expect(first.newOffset).toBe(Buffer.byteLength(complete));

    // 줄이 완성되면 다음 증분에서 한 번만 센다
    await writeFile(jsonlPath, complete + partial + '\n');
    const second = await parseJsonlFile(jsonlPath, first.newOffset, first.tailIds);
    expect(second.delta.total).toBe(15);
  });

  it('멀티바이트 문자 뒤에서도 오프셋이 바이트 기준으로 맞는다', async () => {
    const korean = JSON.stringify({ message: { id: 'k', content: '안녕하세요', usage: { input_tokens: 5, output_tokens: 5 } } }) + '\n';
    await writeFile(jsonlPath, korean);
    const result = await parseJsonlFile(jsonlPath, 0);
    expect(result.newOffset).toBe(Buffer.byteLength(korean));
  });
});

describe('parseJsonlFile onEntry', () => {
  const collect = async (content: string): Promise<Array<[number, number]>> => {
    await writeFile(jsonlPath, content);
    const seen: Array<[number, number]> = [];
    await parseJsonlFile(jsonlPath, 0, [], undefined, (at, tokens) => seen.push([at, tokens]));
    return seen;
  };
  const ts = '2026-12-16T01:00:00.000Z';

  it('시각과 input+output 토큰을 전달', async () => {
    expect(await collect(msgLine('a', 100, 20, ts))).toEqual([[Date.parse(ts), 120]]);
  });

  it('같은 message.id는 한 번만 전달', async () => {
    expect(await collect(msgLine('a', 100, 20, ts) + msgLine('a', 100, 20, ts))).toHaveLength(1);
  });

  it('timestamp가 없거나 깨졌으면 전달 안 함', async () => {
    expect(await collect(msgLine('a', 10, 0) + msgLine('b', 10, 0, 'broken'))).toEqual([]);
  });
});

describe('parseJsonlFile 날짜별 집계', () => {
  it('엔트리 timestamp의 로컬 날짜로 나눈다', async () => {
    const d1 = new Date(2026, 4, 27, 23, 50).toISOString();
    const d2 = new Date(2026, 4, 28, 0, 10).toISOString();
    await writeFile(jsonlPath, msgLine('a', 100, 0, d1) + msgLine('b', 30, 0, d2));
    const result = await parseJsonlFile(jsonlPath, 0);
    expect(result.byDay).toEqual({ '2026-05-27': 100, '2026-05-28': 30 });
  });

  it('timestamp가 없으면 오늘로 센다', async () => {
    await writeFile(jsonlPath, msgLine('a', 10, 0));
    const result = await parseJsonlFile(jsonlPath, 0);
    const d = new Date();
    const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    expect(result.byDay).toEqual({ [today]: 10 });
  });
});
