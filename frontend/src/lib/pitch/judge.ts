/**
 * Did you sing the note? Decided from a stream of pitch readings, so it can
 * be tested without a microphone.
 *
 * A real voice wobbles: vibrato swings it 30 to 50 cents either way, frames
 * drop out, and the detector now and then reports the octave above. So the
 * judge never looks at one reading. It takes the median of the last
 * `SMOOTH_MS` of readings and judges that.
 *
 * Any octave counts: the target is the note's name, not where it sits, and a
 * voice that cannot reach the written octave should still pass. A pass needs
 * the smoothed pitch on the note for `HOLD_MS`, so sliding through it on the
 * way somewhere else does not count.
 *
 * There is no clock. Silence and unsteady sound decide nothing, however long
 * they last. A wrong note held for `WRONG_HOLD_MS` is your answer, and a miss:
 * long enough to correct a flat note, too short to hunt for it on the tuner.
 */

export interface TimedReading {
  /** Milliseconds since listening began. */
  t: number;
  /** Fractional MIDI note, or null when there was no clear pitch. */
  midi: number | null;
}

export type Verdict =
  | { kind: 'pending' }
  | { kind: 'pass'; heard: number }
  | { kind: 'fail'; heard: number };

/** How long a note must be held to count. */
export const HOLD_MS = 400;
/** Semitones either side of the target that still count, after smoothing: 50 cents. */
export const TOLERANCE = 0.5;
/** How long a wrong note must be held to be taken as your answer. */
export const WRONG_HOLD_MS = 1500;
/** Readings this far back are pooled into one smoothed reading. */
const SMOOTH_MS = 200;
/** A gap with no clear pitch longer than this breaks a held note. */
const MAX_GAP_MS = 280;
/** How far a held note may wander from its own median and still be one note. */
const HELD_SPREAD = 0.75;

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

/** `midi` moved by whole octaves to sit as close to `near` as it can. */
function fold(midi: number, near: number): number {
  return midi - 12 * Math.round((midi - near) / 12);
}

/**
 * The median of each reading's last SMOOTH_MS, or null where fewer than two
 * clear readings fall in that window. Each window is folded round its newest
 * reading before the median, so an octave slip is outvoted rather than
 * averaged in. `near`, if given, folds everything round the target instead.
 */
function smooth(readings: TimedReading[], near?: number): TimedReading[] {
  return readings.map((reading, i) => {
    const pool: number[] = [];
    const anchor = near ?? reading.midi;
    for (let j = i; j >= 0 && reading.t - readings[j].t <= SMOOTH_MS; j--) {
      const midi = readings[j].midi;
      if (midi !== null) pool.push(anchor === null ? midi : fold(midi, anchor));
    }
    return { t: reading.t, midi: pool.length >= 2 ? median(pool) : null };
  });
}

/** Stretches where the smoothed pitch stays on one note. `near` folds octaves, as in `smooth`. */
function heldNotes(readings: TimedReading[], near?: number): { start: number; end: number; midi: number }[] {
  const held: { start: number; end: number; midi: number }[] = [];
  let run: TimedReading[] = [];
  const close = () => {
    if (run.length > 1) {
      held.push({ start: run[0].t, end: run[run.length - 1].t, midi: median(run.map((r) => r.midi!)) });
    }
    run = [];
  };
  for (const reading of smooth(readings, near)) {
    if (reading.midi === null) {
      const last = run[run.length - 1];
      if (last && reading.t - last.t > MAX_GAP_MS) close();
      continue;
    }
    const centre = run.length ? median(run.map((r) => r.midi!)) : reading.midi;
    if (run.length && Math.abs(reading.midi - centre) > HELD_SPREAD) close();
    run.push(reading);
  }
  close();
  return held;
}

function longest<T extends { start: number; end: number }>(notes: T[]): T | null {
  const long = notes.filter((h) => h.end - h.start >= HOLD_MS);
  if (!long.length) return null;
  return long.reduce((a, b) => (b.end - b.start > a.end - a.start ? b : a));
}

export function judgeSung(target: number, readings: TimedReading[]): Verdict {
  let start: number | null = null;
  let lastHit: number | null = null;
  const smoothed = smooth(readings, target);
  for (let i = 0; i < smoothed.length; i++) {
    const { t, midi } = smoothed[i];
    if (midi === null) {
      if (lastHit !== null && t - lastHit > MAX_GAP_MS) start = lastHit = null;
      continue;
    }
    if (Math.abs(midi - target) <= TOLERANCE) {
      start ??= t;
      lastHit = t;
      if (t - start >= HOLD_MS) return { kind: 'pass', heard: heardBetween(readings, start, t) };
    } else {
      start = lastHit = null;
    }
  }

  // Folded round the newest clear reading, so an octave slip does not break a held note.
  const newest = readings.findLast((r) => r.midi !== null)?.midi;
  if (newest == null) return { kind: 'pending' };
  const wrong = heldNotes(readings, newest).find((h) => h.end - h.start >= WRONG_HOLD_MS);
  if (!wrong) return { kind: 'pending' };
  const raw = readings.filter((r) => r.midi !== null && r.t >= wrong.start && r.t <= wrong.end);
  return { kind: 'fail', heard: median(raw.map((r) => r.midi!)) };
}

/** What was actually sung between two times, in the octave it was sung. */
function heardBetween(readings: TimedReading[], from: number, to: number): number {
  const notes = heldNotes(readings.filter((r) => r.t >= from - SMOOTH_MS && r.t <= to));
  const note = notes.reduce<(typeof notes)[number] | null>(
    (a, b) => (!a || b.end - b.start > a.end - a.start ? b : a),
    null
  );
  return note?.midi ?? median(readings.filter((r) => r.midi !== null).map((r) => r.midi!));
}

/**
 * The steadiest note in a stream, for the voice range check: the median of
 * the longest held note in the octave it was sung, or null if nothing was held.
 */
export function steadiestNote(readings: TimedReading[]): number | null {
  return longest(heldNotes(readings))?.midi ?? null;
}
