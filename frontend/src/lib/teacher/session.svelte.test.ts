import { describe, expect, it, vi } from 'vitest';
import { FOCUSES, lessonFor } from './curriculum';
import type { TeacherLog } from './log.svelte';
import { SessionRunner } from './session.svelte';
import type { Block, NewEvent } from './types';

function runnerWith(blocks: Block[]) {
  const recorded: NewEvent[] = [];
  const log = { record: async (e: NewEvent) => void recorded.push(e) } as unknown as TeacherLog;
  return { runner: new SessionRunner(lessonFor(FOCUSES[0], 1), blocks, log), recorded };
}

describe('the session runner', () => {
  it('I14: a skipped block is not counted as practice unless it had run a minute', async () => {
    vi.useFakeTimers();
    const { runner, recorded } = runnerWith([
      { kind: 'sing', seconds: 120 },
      { kind: 'ear', seconds: 120 },
      { kind: 'improv', seconds: 120 }
    ]);
    runner.start();
    await runner.skip();
    expect(recorded).toEqual([]);
    expect(runner.block?.kind).toBe('ear');

    vi.advanceTimersByTime(70_000);
    await runner.skip();
    expect(recorded).toMatchObject([{ type: 'block', kind: 'ear' }]);

    await runner.skip();
    expect(runner.finished).toBe(true);
    expect(recorded).toHaveLength(1);
    runner.dispose();
    vi.useRealTimers();
  });
});
