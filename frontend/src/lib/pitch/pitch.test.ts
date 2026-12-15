import { describe, expect, it } from 'vitest';
import { HOLD_MS, LISTEN_MS, judgeSung, type TimedReading } from './judge';
import { detectPitch, hzToMidi } from './yin';

const RATE = 48_000;

/** A note with a few harmonics, closer to a voice or a string than a pure sine. */
function tone(hz: number, length = 2048, harmonics = [1, 0.5, 0.3]): Float32Array {
  const buffer = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    buffer[i] = harmonics.reduce(
      (sum, amp, h) => sum + 0.3 * amp * Math.sin((2 * Math.PI * hz * (h + 1) * i) / RATE),
      0
    );
  }
  return buffer;
}

/** Readings every 40ms at a fixed pitch from `from` to `to` ms. */
function held(midi: number | null, from: number, to: number): TimedReading[] {
  const out: TimedReading[] = [];
  for (let t = from; t <= to; t += 40) out.push({ t, midi });
  return out;
}

describe('pitch detector', () => {
  it('finds the pitch of sung and played notes across the range, without octave slips', () => {
    for (const hz of [82.4, 110, 196, 261.6, 440, 659.3]) {
      const reading = detectPitch(tone(hz), RATE);
      expect(reading, `${hz}Hz`).not.toBeNull();
      expect(Math.abs(hzToMidi(reading!.hz) - hzToMidi(hz))).toBeLessThan(0.1);
    }
  });

  it('reports nothing for silence or noise', () => {
    expect(detectPitch(new Float32Array(2048), RATE)).toBeNull();
    let seed = 1;
    const noise = new Float32Array(2048).map(() => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 0.5);
    expect(detectPitch(noise, RATE)).toBeNull();
  });
});

describe('sung-note judge', () => {
  const E3 = 52;

  it('I5: passes a note held in tune', () => {
    const verdict = judgeSung(E3, held(E3 + 0.2, 0, HOLD_MS + 80), 800);
    expect(verdict.kind).toBe('pass');
  });

  it('I5: fails a note held more than 50 cents off', () => {
    const readings = held(E3 + 0.6, 0, 2000);
    expect(judgeSung(E3, readings, 2000).kind).toBe('pending');
    expect(judgeSung(E3, readings, LISTEN_MS)).toMatchObject({ kind: 'fail' });
  });

  it('I5: fails the right note in the wrong octave', () => {
    const verdict = judgeSung(E3, held(E3 + 12, 0, 2000), LISTEN_MS);
    expect(verdict).toMatchObject({ kind: 'fail' });
    if (verdict.kind === 'fail') expect(Math.round(verdict.heard)).toBe(E3 + 12);
  });

  it("I5: says it couldn't hear, rather than wrong, when nothing clear came through", () => {
    expect(judgeSung(E3, held(null, 0, LISTEN_MS), LISTEN_MS).kind).toBe('unheard');
  });

  it('does not pass a slide that only passes through the target', () => {
    const slide: TimedReading[] = [];
    for (let t = 0; t <= 1200; t += 40) slide.push({ t, midi: E3 - 3 + (t / 1200) * 6 });
    expect(judgeSung(E3, slide, LISTEN_MS).kind).not.toBe('pass');
  });

  it('passes a note that settles onto the target after a scoop', () => {
    const readings = [...held(E3 - 1, 0, 200), ...held(E3, 240, 240 + HOLD_MS + 40)];
    expect(judgeSung(E3, readings, 900).kind).toBe('pass');
  });
});
