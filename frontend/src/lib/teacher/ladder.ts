/**
 * The steps a drill climbs, easiest first. A teacher starts where you are:
 * day one of singing is echoing a note back, not finding a 5th below a
 * reference. Each step narrows which questions can come up; the top step is
 * the focus's whole goal, and the exit test is set there.
 *
 * The two ladders measure different things. Singing goes from a note you
 * hear to another tone of its chord, so the starting note and the direction
 * matter. The ear drill names one note against a chord, so what matters is
 * where the note falls: above the chord, below it, or further off.
 *
 * You move up a step after STEP_UP of your last WINDOW answers on it are
 * right, and back down one after STEP_DOWN or fewer. Singing also drops back
 * after MISSES_DOWN misses in a row: a step you cannot do teaches little. Each focus keeps its own
 * ladder, worked out from the answer events like everything else, so it
 * survives reloads and agrees across devices. Later focuses skip the echo.
 */
import type { KeyChord } from '../harmony';
import { fnsOf, type Band, type ChordToneQuestion } from './earQuestions';
import type { AnswerEvent, Direction, Fn } from './types';

/** What every step has. */
export interface Step {
  /** Stored on each answer, so the ladder can be rebuilt from the log. */
  id: string;
  /** What you are working on, shown above the drill. */
  goal: string;
}

/** A step of the sing ladder: from which tone, which way. */
export interface Rung extends Step {
  /** Which tone the reference is. */
  from: 'root' | 'any';
  directions: Direction[];
  /** Sing the reference itself back. */
  echo?: boolean;
  /** The only tones that may be the answer. Left out, any may. */
  targets?: Fn[];
  /** Only questions whose answer is the root, by the shorter way. */
  home?: boolean;
  /** The same tone an octave away may be the target. */
  octaves?: boolean;
}

export const SING_RUNGS: Rung[] = [
  { id: 'echo', goal: 'Sing back the note you hear.', from: 'root', directions: ['up'], echo: true },
  { id: 'root-up', goal: 'From the root, up to the 3rd or 5th.', from: 'root', directions: ['up'], targets: ['third', 'fifth'] },
  { id: 'home', goal: 'From another chord tone, home to the nearest root.', from: 'any', directions: ['up', 'down'], home: true },
  { id: 'any-up', goal: 'From any chord tone, up to another.', from: 'any', directions: ['up'] },
  { id: 'root-down', goal: 'From the root, down to another chord tone.', from: 'root', directions: ['down'] },
  { id: 'any-down', goal: 'From any chord tone, down to another.', from: 'any', directions: ['down'] },
  // No octave questions in singing: the judge takes any octave, so "the root
  // above" from a root would pass by singing back what you heard.
  { id: 'mixed', goal: 'Any tone, either way.', from: 'any', directions: ['up', 'down'] }
];

/** A step of the ear ladder: where the note falls against the chord, and whether the root can be the answer. */
export interface EarRung extends Step {
  bands: Band[];
  roots: boolean;
}

/**
 * Notes above the chord first, then below it (the inversion case, harder to
 * hear), then anywhere over two octaves, octave jumps included.
 */
export const EAR_RUNGS: EarRung[] = [
  { id: 'ear-above-3-5', goal: 'A note above the chord, never the root: which tone is it?', bands: ['above'], roots: false },
  { id: 'ear-above', goal: 'A note above the chord: which tone is it?', bands: ['above'], roots: true },
  { id: 'ear-below', goal: 'A note below the chord: which tone is it?', bands: ['below'], roots: true },
  { id: 'ear-anywhere', goal: 'A note anywhere, two octaves round the chord.', bands: ['below', 'above', 'high'], roots: true }
];

export const WINDOW = 8;
export const STEP_UP = 7;
export const STEP_DOWN = 3;
export const MISSES_DOWN = 3;

export type Mode = AnswerEvent['mode'];

export function rungsFor(mode: Mode): Step[] {
  return mode === 'sing' ? SING_RUNGS : EAR_RUNGS;
}

/** Where a focus's ladder starts: the first focus at the bottom, later ones past the echo. */
export function startRung(mode: Mode, focusIndex: number): number {
  return mode === 'sing' && focusIndex > 0 ? 1 : 0;
}

export interface Climb {
  rung: number;
  /** Results on the current rung, oldest first, at most WINDOW. */
  recent: boolean[];
}

/** Feed one answer to a climb. Answers given on another rung (an exit test, say) do not move it. */
export function climb(state: Climb, mode: Mode, rungId: string | undefined, ok: boolean): Climb {
  const rungs = rungsFor(mode);
  if (rungId !== rungs[state.rung].id) return state;
  const recent = [...state.recent, ok].slice(-WINDOW);
  const right = recent.filter(Boolean).length;
  if (recent.length === WINDOW && right >= STEP_UP && state.rung < rungs.length - 1) {
    return { rung: state.rung + 1, recent: [] };
  }
  const stuck = mode === 'sing' && recent.length >= MISSES_DOWN && !recent.slice(-MISSES_DOWN).some(Boolean);
  if ((stuck || (recent.length === WINDOW && right <= STEP_DOWN)) && state.rung > 0) {
    return { rung: state.rung - 1, recent: [] };
  }
  return { rung: state.rung, recent };
}

/** The top rung reached and held: the drill's part of being ready for the exit test. */
export function atTop(state: Climb, mode: Mode): boolean {
  return state.rung === rungsFor(mode).length - 1;
}

/** Whether a question (from `placements`) belongs on a rung. */
export function onRung(q: ChordToneQuestion, rung: Rung): boolean {
  if (rung.from === 'root' && q.refFn !== 'root') return false;
  if (!rung.directions.includes(q.direction)) return false;
  if (rung.targets && !rung.targets.includes(q.targetFn)) return false;
  if (rung.echo) return false; // echo questions are made separately
  if (q.refFn === q.targetFn && !rung.octaves) return false;
  if (rung.home && (q.targetFn !== 'root' || Math.abs(q.target - q.ref) > 6)) return false;
  return true;
}

/** The answers an ear step leaves open for a chord, for the drill's buttons. */
export function answersOn(rung: EarRung, chord: KeyChord): Fn[] {
  const fns = fnsOf(chord);
  return rung.roots ? fns : fns.filter((fn) => fn !== 'root');
}
