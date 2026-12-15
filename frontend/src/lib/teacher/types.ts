/**
 * Shapes shared by the teacher: what a lesson is made of, and the events
 * that record what happened in one. Teacher state is never stored as such;
 * it is worked out from the event log (see `progress.ts`).
 */

/** A note's job in a chord. Triads use the first three; a dominant 7th adds the fourth. */
export type Fn = 'root' | 'third' | 'fifth' | 'seventh';

export type Direction = 'up' | 'down';

/** Lowest and highest note, as MIDI numbers, someone can sing comfortably. */
export interface VoiceRange {
  low: number;
  high: number;
}

/** Practice budgets the teacher offers, in minutes. */
export const BUDGETS = [10, 20, 30, 45] as const;
export type Budget = (typeof BUDGETS)[number];

/** What a "short day" tap gives you. */
export const SHORT_DAY_MINUTES: Budget = 10;

export type BlockKind = 'sing' | 'ear' | 'position' | 'improv';

export interface Block {
  kind: BlockKind;
  seconds: number;
}

/** Fields every event carries. `day` is the local calendar date it happened on. */
interface EventBase {
  id: string;
  at: number;
  day: string;
}

export interface SetupEvent extends EventBase {
  type: 'setup';
  minutes: Budget;
  voice: VoiceRange;
}

/** One ear or sing question answered, in a lesson or an exit test. */
export interface AnswerEvent extends EventBase {
  type: 'answer';
  focus: string;
  mode: 'listen' | 'sing';
  /** Stats key: which tone, which way. */
  key: string;
  /** The ladder rung it was asked on. Older events have none. */
  rung?: string;
  ok: boolean;
}

/** A block of a lesson finished (or ended early once it had run long enough to count). */
export interface BlockEvent extends EventBase {
  type: 'block';
  focus: string;
  kind: BlockKind;
  seconds: number;
}

/** The three boxes ticked after listening back to an improvisation. */
export interface ChecklistEvent extends EventBase {
  type: 'checklist';
  focus: string;
  ticks: boolean[];
}

export interface ExitEvent extends EventBase {
  type: 'exit';
  focus: string;
  passed: boolean;
  ear: { asked: number; correct: number };
  sing: { asked: number; correct: number };
  ticks: boolean[];
  /** Id of the uploaded take, if one was recorded. */
  recording: string | null;
}

export type TeacherEvent = SetupEvent | AnswerEvent | BlockEvent | ChecklistEvent | ExitEvent;

/** An event as it is handed to the log, before it is given an id and a time. */
export type NewEvent = TeacherEvent extends infer E
  ? E extends TeacherEvent
    ? Omit<E, 'id' | 'at' | 'day'>
    : never
  : never;
