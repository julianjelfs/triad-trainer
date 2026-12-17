/**
 * What the teacher teaches, as data. Each focus widens one thing, so the ear
 * never has to move faster than the hands: minor chords, then 7ths, then other
 * string sets, then other keys, then diminished chords, then every key.
 *
 * Everything else about a day's lesson is worked out from the focus and how
 * many days you have practised on it, by `lessonFor`.
 */
import { chordsInKey, findProgression, type KeyChord } from '../harmony';
import { findWindow, type FretWindow } from '../music';
import type { Fn } from './types';

export interface Area {
  stringSet: number;
  /** Fixed stretch of the neck. Left out, the teacher finds one every chord fits in. */
  window?: FretWindow;
}

/** From practice day `fromDay` on, improvise over this progression. */
export interface Stage {
  fromDay: number;
  progression: string;
}

export interface Focus {
  id: string;
  title: string;
  /** One line: what you can do once you pass. */
  goal: string;
  /** Tonics, taken in turn one per practice day. */
  keys: number[];
  /** String sets, taken in turn one per practice day. */
  areas: Area[];
  stages: Stage[];
  /** Practice days before the exit test is offered. */
  minDays: number;
  bpm: number;
}

const C = 0;
const F = 5;
const G = 7;
/** Round the cycle of fourths, the order jazz players drill keys in. */
const CYCLE_OF_FOURTHS = [0, 5, 10, 3, 8, 1, 6, 11, 4, 9, 2, 7];

/**
 * In the order they are taught. Ids are stored on every practice event, so a
 * focus keeps its id wherever it moves to: they are names, not positions.
 */
export const FOCUSES: Focus[] = [
  {
    id: 'f1',
    title: 'Chord tones in C, above and below',
    goal: 'Hear, sing and find the 1, 3 and 5 of C, F and G in either direction, and make phrases from them.',
    keys: [C],
    areas: [{ stringSet: 2, window: [3, 7] }],
    stages: [
      { fromDay: 1, progression: 'I' },
      { fromDay: 5, progression: 'I-IV' },
      { fromDay: 10, progression: 'I-IV-V-IV' }
    ],
    minDays: 10,
    bpm: 70
  },
  {
    id: 'f2',
    title: 'The minor chords in C',
    goal: 'The same, with Am, Dm and Em in the mix, so a phrase can lean sad as well as bright.',
    keys: [C],
    areas: [{ stringSet: 2, window: [3, 7] }],
    stages: [
      { fromDay: 1, progression: 'I-vi-IV-V' },
      { fromDay: 5, progression: 'vi-IV-I-V' },
      { fromDay: 9, progression: 'ii-V-I' }
    ],
    minDays: 10,
    bpm: 70
  },
  {
    id: 'f5',
    title: 'The dominant 7th',
    goal: 'Hear the 7th of V7 above and below, and use it to pull a phrase home to I.',
    keys: [C],
    areas: [{ stringSet: 2, window: [3, 7] }],
    stages: [
      { fromDay: 1, progression: 'I-V7' },
      { fromDay: 6, progression: 'I-IV-V7-I' }
    ],
    minDays: 10,
    bpm: 72
  },
  {
    id: 'f7',
    title: 'Major and minor 7ths',
    goal: 'Hear the soft 7ths of Cmaj7 and Dm7 against the pull of G7, and play through a ii-V-I.',
    keys: [C],
    areas: [{ stringSet: 2, window: [3, 7] }],
    stages: [
      { fromDay: 1, progression: 'Imaj7-IVmaj7' },
      { fromDay: 5, progression: 'ii7-V7-Imaj7' }
    ],
    minDays: 10,
    bpm: 70
  },
  {
    id: 'f3',
    title: 'New positions in C',
    goal: 'Find the same chord tones, 7ths included, on strings 3-2-1 and 5-4-3, not just the set you know.',
    keys: [C],
    areas: [{ stringSet: 3 }, { stringSet: 1 }],
    stages: [
      { fromDay: 1, progression: 'I-IV-V-IV' },
      { fromDay: 3, progression: 'I-vi-IV-V' },
      { fromDay: 6, progression: 'ii7-V7-Imaj7' }
    ],
    minDays: 8,
    bpm: 72
  },
  {
    id: 'f4',
    title: 'The keys of G and F',
    goal: 'Hear chord tones by their job, not their letter, so moving key changes nothing but the place.',
    keys: [G, F],
    areas: [{ stringSet: 2 }],
    stages: [
      { fromDay: 1, progression: 'I-vi-IV-V' },
      { fromDay: 5, progression: 'ii7-V7-Imaj7' }
    ],
    minDays: 8,
    bpm: 72
  },
  {
    id: 'f8',
    title: 'Diminished and half-diminished',
    goal: 'Hear the flat 5th of Bdim and Bm7b5, and let it lean into C or, through E7, into Am.',
    keys: [C],
    areas: [{ stringSet: 2, window: [3, 7] }],
    stages: [
      { fromDay: 1, progression: 'I-viidim' },
      { fromDay: 5, progression: 'viihd7-III7-vi' }
    ],
    minDays: 8,
    bpm: 70
  },
  {
    id: 'f6',
    title: 'Every key',
    goal: 'All of it, in a new key and a new position every day.',
    keys: CYCLE_OF_FOURTHS,
    areas: [{ stringSet: 2 }, { stringSet: 3 }, { stringSet: 1 }],
    stages: [
      { fromDay: 1, progression: 'I-vi-IV-V' },
      { fromDay: 5, progression: 'I-IV-V7-I' },
      { fromDay: 9, progression: 'ii7-V7-Imaj7' }
    ],
    minDays: 14,
    bpm: 76
  }
];

/** What it takes to pass a focus's exit test. */
export const EXIT = {
  earQuestions: 30,
  earPass: 0.85,
  singQuestions: 5,
  singPass: 5,
  takeSeconds: 120
} as const;

/** The rule for the day's improvisation. One a day, in turn. */
export const CONSTRAINTS = [
  'Start every phrase on the 3rd.',
  'End each phrase on a different tone from the one it started on.',
  'Every phrase moves downward.',
  'Hold a note across the chord change and hear its job change.',
  'Two-note phrases only. Make each pair mean something.',
  'Play a phrase, then repeat it with a new ending.',
  'Sing each phrase before you play it.'
];

/** What to tick after listening back. The exit test asks for all three. */
export const CHECKLIST = [
  'Phrases moved in both directions',
  'Phrases ended on different chord tones',
  "I kept to today's rule"
];

/** Arpeggio orders for the position block, for a triad. */
const TRIAD_ORDERS: Fn[][] = [
  ['root', 'third', 'fifth'],
  ['third', 'root', 'fifth'],
  ['fifth', 'third', 'root'],
  ['root', 'fifth', 'third'],
  ['third', 'fifth', 'root']
];

/** The same for a chord with a 7th, every one of them using it. */
const SEVENTH_ORDERS: Fn[][] = [
  ['root', 'third', 'fifth', 'seventh'],
  ['seventh', 'fifth', 'third', 'root'],
  ['third', 'fifth', 'seventh', 'root'],
  ['third', 'seventh', 'root', 'fifth'],
  ['seventh', 'root', 'third', 'fifth']
];

export function arpeggioOrders(chord: KeyChord): Fn[][] {
  return chord.seventh ? SEVENTH_ORDERS : TRIAD_ORDERS;
}

/** Days away after which a lesson eases off a stage. */
export const REVIEW_AFTER_DAYS = 4;

export interface Lesson {
  focus: Focus;
  /** 1-based count of practice days on this focus, today included. */
  day: number;
  tonic: number;
  stringSet: number;
  window: FretWindow;
  progression: string;
  /** The progression in today's key: what the backing plays. */
  chords: KeyChord[];
  /** Every distinct chord met so far in this focus, in today's key: what the ear drills use. */
  earChords: KeyChord[];
  constraint: string;
  bpm: number;
  /** Back after a break, so today is a stage easier. */
  review: boolean;
}

function stageIndex(focus: Focus, day: number): number {
  let index = 0;
  focus.stages.forEach((stage, i) => {
    if (day >= stage.fromDay) index = i;
  });
  return index;
}

function distinctChords(chords: KeyChord[]): KeyChord[] {
  const seen = new Map<string, KeyChord>();
  for (const chord of chords) if (!seen.has(chord.name)) seen.set(chord.name, chord);
  return [...seen.values()];
}

/**
 * Today's lesson. The exit test uses the last stage, whatever the day, since
 * it asks for the whole focus.
 */
export function lessonFor(
  focus: Focus,
  day: number,
  options: { review?: boolean; exit?: boolean } = {}
): Lesson {
  const review = !options.exit && !!options.review;
  let stage = options.exit ? focus.stages.length - 1 : stageIndex(focus, day);
  if (review) stage = Math.max(0, stage - 1);

  const tonic = focus.keys[(day - 1) % focus.keys.length];
  const area = focus.areas[(day - 1) % focus.areas.length];
  const progression = focus.stages[stage].progression;
  const chords = chordsInKey(findProgression(progression), tonic);
  const earChords = distinctChords(
    focus.stages
      .slice(0, stage + 1)
      .flatMap((s) => chordsInKey(findProgression(s.progression), tonic))
  );
  const window = area.window ?? findWindow(earChords, area.stringSet);

  return {
    focus,
    day,
    tonic,
    stringSet: area.stringSet,
    window,
    progression,
    chords,
    earChords,
    constraint: CONSTRAINTS[(day - 1) % CONSTRAINTS.length],
    bpm: focus.bpm,
    review
  };
}

export function focusById(id: string): Focus | undefined {
  return FOCUSES.find((focus) => focus.id === id);
}
