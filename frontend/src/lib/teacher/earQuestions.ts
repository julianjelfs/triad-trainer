/**
 * Chord-tone questions: a chord sounds, then a reference tone, then another
 * tone of the same chord (or the same tone an octave away) above or below it.
 * You answer with the second tone's job (1, 3, 5 or 7), or, in the sing
 * block, you sing it.
 *
 * Every placement that fits the range is listed first and the draw is made
 * from that list, so a question can only ever be one that fits: the target is
 * on the side it says, it is the tone it says, and it is singable.
 */
import type { KeyChord } from '../harmony';
import { weight, type Rng } from '../ear/questions';
import { onRung, type Rung } from './ladder';
import type { Direction, Fn, VoiceRange } from './types';

export interface ChordToneQuestion {
  chord: KeyChord;
  refFn: Fn;
  targetFn: Fn;
  direction: Direction;
  /** MIDI notes. */
  ref: number;
  target: number;
  /** Stats key: which tone, which way, e.g. "third-down". */
  key: string;
}

export type ToneStats = Record<string, { asked: number; correct: number }>;

/** Where the listening drill puts notes: C3 to C5, round the middle of the guitar. */
export const LISTEN_RANGE: VoiceRange = { low: 48, high: 72 };

export const FN_NUMBER: Record<Fn, string> = { root: '1', third: '3', fifth: '5', seventh: '7' };
export const FN_NAME: Record<Fn, string> = {
  root: 'root',
  third: '3rd',
  fifth: '5th',
  seventh: '7th'
};

export function fnsOf(chord: KeyChord): Fn[] {
  return chord.seventh ? ['root', 'third', 'fifth', 'seventh'] : ['root', 'third', 'fifth'];
}

export function pcOf(chord: KeyChord, fn: Fn): number {
  if (fn === 'root') return chord.root_pc;
  if (fn === 'third') return (chord.root_pc + (chord.quality === 'major' ? 4 : 3)) % 12;
  if (fn === 'fifth') return (chord.root_pc + 7) % 12;
  return chord.seventh?.pc ?? (chord.root_pc + 10) % 12;
}

/** A tone's name as the key spells it: "E", "Bb". */
export function nameOf(chord: KeyChord, fn: Fn): string {
  return fn === 'seventh' ? (chord.seventh?.name ?? '') : chord.spelling[fn];
}

export function statKey(fn: Fn, direction: Direction): string {
  return `${fn}-${direction}`;
}

/** Every question the chords allow inside the range, one per placement. */
export function placements(chords: KeyChord[], range: VoiceRange): ChordToneQuestion[] {
  const out: ChordToneQuestion[] = [];
  for (const chord of chords) {
    const fns = fnsOf(chord);
    for (const refFn of fns) {
      for (const targetFn of fns) {
        // The same tone an octave away counts: it is the register jump that
        // trips the ear, and it keeps every answer button a live option.
        const up = (pcOf(chord, targetFn) - pcOf(chord, refFn) + 12) % 12 || 12;
        for (let ref = range.low; ref <= range.high; ref++) {
          if (ref % 12 !== pcOf(chord, refFn)) continue;
          for (const [direction, target] of [
            ['up', ref + up],
            ['down', ref - (up === 12 ? 12 : 12 - up)]
          ] as [Direction, number][]) {
            if (target < range.low || target > range.high) continue;
            out.push({ chord, refFn, targetFn, direction, ref, target, key: statKey(targetFn, direction) });
          }
        }
      }
    }
  }
  return out;
}

/**
 * One question, weighted toward the tone-and-direction pairs you miss. Throws
 * if the range is too narrow to fit any question, which setup prevents by
 * asking for at least an octave.
 */
export function makeChordToneQuestion(opts: {
  chords: KeyChord[];
  range: VoiceRange;
  stats: ToneStats;
  /** Only questions on this rung of the ladder. Without one, anything goes. */
  rung?: Rung;
  rng?: Rng;
}): ChordToneQuestion {
  const rng = opts.rng ?? Math.random;
  if (opts.rung?.echo) return echoQuestion(opts.chords, opts.range, rng);
  const all = placements(opts.chords, opts.range).filter((q) => !opts.rung || onRung(q, opts.rung));
  if (!all.length) throw new Error('No chord-tone question fits this range');

  const byKey = new Map<string, ChordToneQuestion[]>();
  for (const q of all) byKey.set(q.key, [...(byKey.get(q.key) ?? []), q]);
  const keys = [...byKey.keys()];

  const weights = keys.map((key) => weight(opts.stats[key]));
  let r = rng() * weights.reduce((a, b) => a + b, 0);
  let key = keys[keys.length - 1];
  for (let i = 0; i < keys.length; i++) {
    r -= weights[i];
    if (r <= 0) {
      key = keys[i];
      break;
    }
  }

  const group = byKey.get(key)!;
  return group[Math.floor(rng() * group.length)];
}

/** Echo: the reference is the answer. A chord's root, somewhere in the range. */
function echoQuestion(chords: KeyChord[], range: VoiceRange, rng: Rng): ChordToneQuestion {
  const options: ChordToneQuestion[] = [];
  for (const chord of chords) {
    for (let ref = range.low; ref <= range.high; ref++) {
      if (ref % 12 !== chord.root_pc) continue;
      options.push({ chord, refFn: 'root', targetFn: 'root', direction: 'up', ref, target: ref, key: 'echo' });
    }
  }
  if (!options.length) throw new Error('No chord-tone question fits this range');
  return options[Math.floor(rng() * options.length)];
}

/**
 * What the sing drill plays before you sing: the reference, alone. Never the
 * target, or the drill turns into copying (the echo step aside, where the
 * reference is the target by design).
 */
export function singPrompt(q: ChordToneQuestion): { notes: number[]; after: number; duration: number }[] {
  return [{ notes: [q.ref], after: 0, duration: 1.2 }];
}
