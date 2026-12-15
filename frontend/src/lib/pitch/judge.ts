/**
 * Did you sing the note? Decided from a stream of pitch readings, so it can
 * be tested without a microphone.
 *
 * A pass needs the target held, in tune and in the right octave, for long
 * enough that sliding through it on the way somewhere else does not count.
 * Anything else is only decided once time is up: a held note that was not
 * the target is a miss, and no held note at all is "couldn't hear", which is
 * not marked against you.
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
  | { kind: 'fail'; heard: number }
  | { kind: 'unheard' };

/** How long a note must be held to count. */
export const HOLD_MS = 400;
/** Semitones either side of the target that still count: 50 cents. */
export const TOLERANCE = 0.5;
/** How long to listen before deciding against you. */
export const LISTEN_MS = 6000;
/** A gap in readings longer than this breaks a held note. */
const MAX_GAP_MS = 160;

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

/** Stretches of readings that stay within the tolerance of where they began. */
function heldNotes(readings: TimedReading[]): { start: number; end: number; midi: number }[] {
  const held: { start: number; end: number; midi: number }[] = [];
  let run: TimedReading[] = [];
  const close = () => {
    if (run.length > 1) {
      const midi = median(run.map((r) => r.midi!));
      held.push({ start: run[0].t, end: run[run.length - 1].t, midi });
    }
    run = [];
  };
  for (const reading of readings) {
    const last = run[run.length - 1];
    const fits =
      reading.midi !== null &&
      last !== undefined &&
      reading.t - last.t <= MAX_GAP_MS &&
      Math.abs(reading.midi - run[0].midi!) <= TOLERANCE;
    if (!fits) {
      close();
      if (reading.midi !== null) run = [reading];
    } else {
      run.push(reading);
    }
  }
  close();
  return held;
}

export function judgeSung(target: number, readings: TimedReading[], elapsedMs: number): Verdict {
  // A run that starts off target can settle onto it, so look at every
  // stretch of on-target readings directly too.
  let onTarget: TimedReading[] = [];
  for (const reading of readings) {
    const hit = reading.midi !== null && Math.abs(reading.midi - target) <= TOLERANCE;
    const last = onTarget[onTarget.length - 1];
    if (hit && last && reading.t - last.t <= MAX_GAP_MS) onTarget.push(reading);
    else onTarget = hit ? [reading] : [];
    if (onTarget.length > 1 && onTarget[onTarget.length - 1].t - onTarget[0].t >= HOLD_MS) {
      return { kind: 'pass', heard: median(onTarget.map((r) => r.midi!)) };
    }
  }

  if (elapsedMs < LISTEN_MS) return { kind: 'pending' };

  const held = heldNotes(readings).filter((h) => h.end - h.start >= HOLD_MS);
  if (!held.length) return { kind: 'unheard' };
  const longest = held.reduce((a, b) => (b.end - b.start > a.end - a.start ? b : a));
  return { kind: 'fail', heard: longest.midi };
}

/**
 * The steadiest note in a stream, for the voice range check: the median of
 * the longest held note, or null if nothing was held.
 */
export function steadiestNote(readings: TimedReading[]): number | null {
  const held = heldNotes(readings).filter((h) => h.end - h.start >= HOLD_MS);
  if (!held.length) return null;
  return held.reduce((a, b) => (b.end - b.start > a.end - a.start ? b : a)).midi;
}
