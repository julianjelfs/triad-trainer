import { describe, expect, it } from 'vitest';
import { HOLD_MS, LISTEN_MS, judgeSung, steadiestNote, type TimedReading } from './judge';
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

/** Deterministic noise in [-0.5, 0.5). */
function noise(length: number, seed = 1): Float32Array {
  return new Float32Array(length).map(() => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5));
}

/**
 * Readings as a real voice gives them: vibrato of +-45 cents at 5.5Hz round a
 * centre a little flat, every sixth frame lost, and an octave slip now and then.
 */
function sung(centre: number, from: number, to: number): TimedReading[] {
  const out: TimedReading[] = [];
  let i = 0;
  for (let t = from; t <= to; t += 40, i++) {
    let midi: number | null = centre - 0.2 + 0.45 * Math.sin((2 * Math.PI * 5.5 * t) / 1000);
    if (i % 6 === 5) midi = null;
    else if (i % 11 === 7) midi += 12;
    out.push({ t, midi });
  }
  return out;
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

  it('hears a quiet, breathy voice as well as a clean one', () => {
    for (const hz of [98, 164.8, 293.7]) {
      const hiss = noise(2048, 7);
      const voice = tone(hz).map((v, i) => v * 0.03 + hiss[i] * 0.004);
      const reading = detectPitch(voice, RATE);
      expect(reading, `${hz}Hz`).not.toBeNull();
      expect(Math.abs(hzToMidi(reading!.hz) - hzToMidi(hz))).toBeLessThan(0.15);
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

  it('I5: passes the right note in another octave', () => {
    expect(judgeSung(E3, held(E3 + 12, 0, 800), 800).kind).toBe('pass');
    expect(judgeSung(E3, held(E3 - 12, 0, 800), 800).kind).toBe('pass');
  });

  it('I5: passes a real voice: vibrato, a little flat, dropouts and octave slips', () => {
    expect(judgeSung(E3, sung(E3, 0, 1500), 1500).kind).toBe('pass');
  });

  it('I5: a real voice on the wrong note is a miss, not unheard', () => {
    const verdict = judgeSung(E3, sung(E3 + 2, 0, LISTEN_MS), LISTEN_MS);
    expect(verdict.kind).toBe('fail');
    if (verdict.kind === 'fail') expect(Math.round(verdict.heard)).toBe(E3 + 2);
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
    const readings = [...held(E3 - 1, 0, 200), ...held(E3, 240, 240 + HOLD_MS + 240)];
    expect(judgeSung(E3, readings, 1100).kind).toBe('pass');
  });

  it('finds the held note of a real voice for the range check, in its own octave', () => {
    expect(Math.round(steadiestNote(sung(43, 0, 2000))!)).toBe(43);
  });
});
