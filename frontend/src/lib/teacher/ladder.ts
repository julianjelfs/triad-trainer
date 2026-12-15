/**
 * The steps a drill climbs, easiest first. A teacher starts where you are:
 * day one of singing is echoing a note back, not finding a 5th below a
 * reference. Each step narrows which questions can come up; the top step is
 * the focus's whole goal, and the exit test is set there.
 *
 * You move up a step after STEP_UP of your last WINDOW answers on it are
 * right, and back down one after STEP_DOWN or fewer. Each focus keeps its own
 * ladder, worked out from the answer events like everything else, so it
 * survives reloads and agrees across devices. Later focuses skip the echo.
 */
import { fnsOf, type ChordToneQuestion } from './earQuestions';
import type { AnswerEvent, Direction, Fn } from './types';

export interface Rung {
  /** Stored on each answer, so the ladder can be rebuilt from the log. */
  id: string;
  /** What you are working on, shown above the drill. */
  goal: string;
  /** Which tone the reference is. */
  from: 'root' | 'any';
  directions: Direction[];
  /** Sing the reference itself back. */
  echo?: boolean;
  /** The same tone an octave away may be the target. */
  octaves?: boolean;
  /** Play the way from the reference to the target before you sing. */
  guide?: boolean;
}

export const SING_RUNGS: Rung[] = [
  { id: 'echo', goal: 'Sing back the note you hear.', from: 'root', directions: ['up'], echo: true },
  {
    id: 'root-up-guided',
    goal: 'From the root, up to the 3rd or 5th. You hear the way first.',
    from: 'root',
    directions: ['up'],
    guide: true
  },
  { id: 'root-up', goal: 'From the root, up to the 3rd or 5th.', from: 'root', directions: ['up'] },
  { id: 'any-up', goal: 'From any chord tone, up to another.', from: 'any', directions: ['up'] },
  {
    id: 'root-down-guided',
    goal: 'From the root, down to the 5th or 3rd. You hear the way first.',
    from: 'root',
    directions: ['down'],
    guide: true
  },
  { id: 'any-down', goal: 'From any chord tone, down to another.', from: 'any', directions: ['down'] },
  { id: 'mixed', goal: 'Any tone, either way, octaves too.', from: 'any', directions: ['up', 'down'], octaves: true }
];

export const EAR_RUNGS: Rung[] = [
  { id: 'root-up', goal: 'From the root, up to the 3rd or 5th.', from: 'root', directions: ['up'] },
  { id: 'any-up', goal: 'From any chord tone, up to another.', from: 'any', directions: ['up'] },
  { id: 'root-down', goal: 'From the root, down to the 5th or 3rd.', from: 'root', directions: ['down'] },
  { id: 'any-down', goal: 'From any chord tone, down to another.', from: 'any', directions: ['down'] },
  { id: 'mixed', goal: 'Any tone, either way, octaves too.', from: 'any', directions: ['up', 'down'], octaves: true }
];

export const WINDOW = 8;
export const STEP_UP = 7;
export const STEP_DOWN = 3;

export type Mode = AnswerEvent['mode'];

export function rungsFor(mode: Mode): Rung[] {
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
  if (recent.length === WINDOW && right <= STEP_DOWN && state.rung > 0) {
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
  if (rung.echo) return false; // echo questions are made separately
  if (q.refFn === q.targetFn && !rung.octaves) return false;
  return true;
}

/** The answers a rung leaves open for a question, for the ear drill's buttons. */
export function answersOn(rung: Rung, q: Pick<ChordToneQuestion, 'chord' | 'refFn'>): Fn[] {
  const fns = fnsOf(q.chord);
  return rung.octaves ? fns : fns.filter((fn) => fn !== q.refFn);
}
