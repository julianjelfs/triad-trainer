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

/*
 * The ear drill: a chord, then one note. Name which tone of the chord the note
 * is. There is no second reference note: the answer depends only on the
 * chord, so a reference would only get in the way.
 *
 * The chord sounds in root position from `chordRoot`, and the note falls in a
 * band relative to that root. Above the chord is the easy case; below it is
 * the inversion case (an E under a C chord is still its 3rd, whatever the
 * interval from the root); `high` is the octave above that, so octave jumps
 * come in only at the top of the ladder.
 */

export type Band = 'above' | 'below' | 'high';

export interface EarQuestion {
  chord: KeyChord;
  targetFn: Fn;
  band: Band;
  /** MIDI notes. */
  chordNotes: number[];
  target: number;
  /** Stats key: which tone, where, e.g. "third-below". */
  key: string;
}

/** The chord's root as played: C3 to B3, under the guitar's middle. */
export function chordRoot(chord: KeyChord): number {
  return 48 + chord.root_pc;
}

/** Semitones from the root up to a tone, inside one octave. */
function above(chord: KeyChord, fn: Fn): number {
  return (pcOf(chord, fn) - chord.root_pc + 12) % 12;
}

/** The chord in root position, close voiced, from its root. */
export function earChordNotes(chord: KeyChord): number[] {
  const root = chordRoot(chord);
  return fnsOf(chord).map((fn) => root + above(chord, fn));
}

/** Where a tone falls in a band: above is (root, root + 12], below is [root - 12, root), high is the octave over above. */
export function placeInBand(chord: KeyChord, fn: Fn, band: Band): number {
  const root = chordRoot(chord);
  if (band === 'below') return root + above(chord, fn) - 12;
  // Above the chord, so the root is its octave, not the bass note again.
  const up = above(chord, fn) || 12;
  return band === 'above' ? root + up : root + up + 12;
}

/** Every ear question the chords allow in the given bands. */
export function earQuestions(chords: KeyChord[], bands: Band[], roots: boolean): EarQuestion[] {
  const out: EarQuestion[] = [];
  for (const chord of chords) {
    for (const targetFn of fnsOf(chord)) {
      if (targetFn === 'root' && !roots) continue;
      for (const band of bands) {
        out.push({
          chord,
          targetFn,
          band,
          chordNotes: earChordNotes(chord),
          target: placeInBand(chord, targetFn, band),
          key: `${targetFn}-${band}`
        });
      }
    }
  }
  return out;
}

/** One ear question, weighted toward the tone-and-band pairs you miss. */
export function makeEarQuestion(opts: {
  chords: KeyChord[];
  stats: ToneStats;
  bands: Band[];
  roots: boolean;
  rng?: Rng;
}): EarQuestion {
  const rng = opts.rng ?? Math.random;
  const all = earQuestions(opts.chords, opts.bands, opts.roots);
  if (!all.length) throw new Error('No ear question for these chords');
  const keys = [...new Set(all.map((q) => q.key))];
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
  const group = all.filter((q) => q.key === key);
  return group[Math.floor(rng() * group.length)];
}
