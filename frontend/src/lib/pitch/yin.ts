/**
 * Pitch from a buffer of samples, by the YIN method (de Cheveigné and
 * Kawahara, 2002). Good on a voice or a single guitar note; it reports
 * nothing rather than guess when the sound is too quiet or has no clear
 * period.
 */

/** The deepest dip must be below this to count when none is under the threshold. */
const FALLBACK_LIMIT = 0.35;

export interface PitchReading {
  hz: number;
  /** 0 to 1. How periodic the sound is; above 0.65 is a usable note. */
  clarity: number;
}

export interface YinOptions {
  minHz?: number;
  maxHz?: number;
  /** Dips in the normalised difference below this count as a period. */
  threshold?: number;
  /** RMS below this is silence. */
  silence?: number;
}

export function detectPitch(
  buffer: Float32Array,
  sampleRate: number,
  { minHz = 60, maxHz = 1100, threshold = 0.15, silence = 0.002 }: YinOptions = {}
): PitchReading | null {
  let energy = 0;
  for (let i = 0; i < buffer.length; i++) energy += buffer[i] * buffer[i];
  if (Math.sqrt(energy / buffer.length) < silence) return null;

  const tauMin = Math.max(2, Math.floor(sampleRate / maxHz));
  const tauMax = Math.min(Math.floor(sampleRate / minHz), Math.floor(buffer.length / 2));
  const width = buffer.length - tauMax;
  if (tauMax <= tauMin || width <= 0) return null;

  // Cumulative mean normalised difference.
  const d = new Float32Array(tauMax + 1);
  d[0] = 1;
  let running = 0;
  for (let tau = 1; tau <= tauMax; tau++) {
    let sum = 0;
    for (let i = 0; i < width; i++) {
      const delta = buffer[i] - buffer[i + tau];
      sum += delta * delta;
    }
    running += sum;
    d[tau] = running === 0 ? 1 : (sum * tau) / running;
  }

  let tau = -1;
  for (let t = tauMin; t <= tauMax; t++) {
    if (d[t] < threshold) {
      while (t + 1 <= tauMax && d[t + 1] < d[t]) t++;
      tau = t;
      break;
    }
  }
  // Nothing under the threshold: fall back to the deepest dip, as the paper
  // does, if it is still clearly periodic. A breathy voice lands here.
  if (tau < 0) {
    let best = tauMin;
    for (let t = tauMin + 1; t <= tauMax; t++) if (d[t] < d[best]) best = t;
    if (d[best] >= FALLBACK_LIMIT) return null;
    tau = best;
  }

  // Parabolic interpolation round the dip for a period between samples.
  let better = tau;
  if (tau > 1 && tau < tauMax) {
    const a = d[tau - 1];
    const b = d[tau];
    const c = d[tau + 1];
    const denominator = a + c - 2 * b;
    if (denominator !== 0) better = tau + (a - c) / (2 * denominator);
  }

  return { hz: sampleRate / better, clarity: Math.max(0, 1 - d[tau]) };
}

/** Fractional MIDI note number of a frequency; 69 is A440. */
export function hzToMidi(hz: number): number {
  return 69 + 12 * Math.log2(hz / 440);
}

export function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

const NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];

/** "E3": a whole MIDI note with its octave, in scientific pitch notation. */
export function noteWithOctave(midi: number): string {
  const whole = Math.round(midi);
  return NAMES[((whole % 12) + 12) % 12] + (Math.floor(whole / 12) - 1);
}
