/**
 * Guitar triad theory. Pure functions, no DOM, no network — the backend never
 * needs to know any of this, it only deals in the item's four identifying fields.
 */
import type { ChordItem, ChordTone, Inversion, Quality, Shape, Tonality, TriadItem } from './types';

export const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

/** Open-string pitches as MIDI numbers, index 0..5 = low E, A, D, G, B, high E. */
export const OPEN_MIDI = [40, 45, 50, 55, 59, 64];

/** Highest fret a shape is allowed to reach, and the right edge of the diagram. */
export const MAX_FRET = 15;

/** Semitones in an octave; a shape repeats at this interval up the neck. */
const OCTAVE = 12;

/**
 * Widest fret span allowed in one voicing. Close triads on three adjacent
 * strings never span more than three frets, so this rejects the arrangements
 * that are in the right pitch order but need a hand a foot wide.
 */
const MAX_SPAN = 4;

export interface StringSet {
  indices: number[];
  label: string;
  /** String names, lowest-pitched first. */
  names: string[];
}

/** Every string, lowest-pitched first. The diagram always draws all six. */
export const STRING_NAMES = ['low E', 'A', 'D', 'G', 'B', 'high E'];

export const STRING_SETS: StringSet[] = [
  { indices: [0, 1, 2], label: 'Strings 6-5-4', names: ['low E', 'A', 'D'] },
  { indices: [1, 2, 3], label: 'Strings 5-4-3', names: ['A', 'D', 'G'] },
  { indices: [2, 3, 4], label: 'Strings 4-3-2', names: ['D', 'G', 'B'] },
  { indices: [3, 4, 5], label: 'Strings 3-2-1', names: ['G', 'B', 'high E'] }
];

/** Whether the dots on the neck carry their note names. Rarely changed. */
export const DOT_LABELS: { value: 'names' | 'blank'; label: string }[] = [
  { value: 'names', label: 'Note names' },
  { value: 'blank', label: 'Blank' }
];

/** The qualities learning mode offers. */
export const QUALITIES: { value: Tonality; label: string }[] = [
  { value: 'major', label: 'Major' },
  { value: 'minor', label: 'Minor' }
];

export const INVERSIONS: { value: Inversion; label: string }[] = [
  { value: 'root', label: 'Root position' },
  { value: 'first', label: 'First inversion' },
  { value: 'second', label: 'Second inversion' }
];

/** Semitones from the root to the 3rd and 5th of each triad. */
export const TRIAD_INTERVALS: Record<Quality, { third: number; fifth: number }> = {
  major: { third: 4, fifth: 7 },
  minor: { third: 3, fifth: 7 },
  diminished: { third: 3, fifth: 6 }
};

/** Every inversion, in the order they are offered. */
export const ALL_INVERSIONS: Inversion[] = INVERSIONS.map((inversion) => inversion.value);

/** Which chord tone lands on each string, lowest-pitched string first. */
const TONE_ORDER: Record<Inversion, ChordTone[]> = {
  root: ['root', 'third', 'fifth'],
  first: ['third', 'fifth', 'root'],
  second: ['fifth', 'root', 'third']
};

/**
 * Movable-do name for each chord tone. Every chord uses the same ones, so the
 * colours mark the tone's job in the chord and the note name shows whether the
 * 3rd, 5th or 7th is flat.
 */
export const SOLFEGE: Record<ChordTone | 'seventh', string> = {
  root: 'do',
  third: 'mi',
  fifth: 'so',
  seventh: 'ti'
};

export function inversionLabel(inversion: Inversion): string {
  return INVERSIONS.find((i) => i.value === inversion)!.label;
}

export function noteName(pitchClass: number): string {
  return NOTE_NAMES[pitchClass];
}

/**
 * Every playable spot on the neck for one inversion, lowest first.
 *
 * Each string's chord tone fixes its fret to within an octave, so there are
 * eight ways to distribute the three notes across octaves. A voicing is kept
 * when the notes ascend across the strings and the hand can reach it, and each
 * keeper then repeats every twelve frets until it runs off the neck.
 */
function neckPositions(item: TriadItem): number[][] {
  const { indices } = STRING_SETS[item.string_set];
  const tones = chordTones(item);
  const order = TONE_ORDER[item.inversion];
  const base = indices.map(
    (stringIndex, i) => (((tones[order[i]] - OPEN_MIDI[stringIndex]) % OCTAVE) + OCTAVE) % OCTAVE
  );

  const found = new Map<string, number[]>();

  for (let octaveMask = 0; octaveMask < 8; octaveMask++) {
    let frets = base.map((fret, i) => fret + ((octaveMask >> i) & 1 ? OCTAVE : 0));
    const pitches = frets.map((fret, i) => OPEN_MIDI[indices[i]] + fret);

    if (pitches[0] >= pitches[1] || pitches[1] >= pitches[2]) continue;
    if (Math.max(...frets) - Math.min(...frets) > MAX_SPAN) continue;

    while (Math.min(...frets) - OCTAVE >= 0) frets = frets.map((fret) => fret - OCTAVE);
    for (; Math.max(...frets) <= MAX_FRET; frets = frets.map((fret) => fret + OCTAVE)) {
      found.set(frets.join(','), frets);
    }
  }

  return [...found.values()].sort((a, b) => Math.min(...a) - Math.min(...b));
}

/** The pitch class of each tone of a triad. */
export function chordTones(item: Pick<ChordItem, 'root_pc' | 'quality'>): Record<ChordTone, number> {
  const { third, fifth } = TRIAD_INTERVALS[item.quality];
  return {
    root: item.root_pc,
    third: (item.root_pc + third) % 12,
    fifth: (item.root_pc + fifth) % 12
  };
}

function shapeAt(item: TriadItem, frets: number[]): Shape {
  return { item, frets, order: TONE_ORDER[item.inversion], tones: chordTones(item) };
}

/** Lowest fret the shape reaches. */
export function shapePosition(shape: Shape): number {
  return Math.min(...shape.frets);
}

/** How a shape is named for screen readers: "First inversion, fret 2". */
export function positionLabel(shape: Shape): string {
  const fret = shapePosition(shape);
  return `${inversionLabel(shape.item.inversion)}, ${fret === 0 ? 'open' : `fret ${fret}`}`;
}

/**
 * Every playable shape of a chord on its string set, ordered up the neck.
 *
 * Each inversion repeats an octave higher until it runs off the end of the
 * neck, so this is the three inversions laid end to end through two or so
 * octaves.
 */
export function chordShapes(item: ChordItem): Shape[] {
  const shapes: Shape[] = [];

  for (const inversion of ALL_INVERSIONS) {
    const triad: TriadItem = { ...item, inversion };
    for (const frets of neckPositions(triad)) {
      shapes.push(shapeAt(triad, frets));
    }
  }

  return shapes.sort((a, b) => shapePosition(a) - shapePosition(b));
}

/** A stretch of the neck, lowest and highest fret inclusive. */
export type FretWindow = [number, number];

/** The shapes that sit wholly inside a stretch of the neck. */
export function shapesInWindow(shapes: Shape[], window: FretWindow | null | undefined): Shape[] {
  if (!window) return shapes;
  const [low, high] = window;
  return shapes.filter((shape) => shape.frets.every((fret) => fret >= low && fret <= high));
}

/** Frets a window spans beyond its lowest, so 4 means five frets, a hand's width. */
export const WINDOW_WIDTH = 4;

/**
 * The stretch of the neck, `width` frets beyond its lowest, where every chord
 * has at least one whole shape on the string set. Searches outward from
 * `prefer`, so the answer stays in the middle of the neck where it can.
 */
export function findWindow(
  chords: Pick<ChordItem, 'root_pc' | 'quality'>[],
  stringSet: number,
  prefer = 3,
  width = WINDOW_WIDTH
): FretWindow {
  const fits = (low: number) =>
    chords.every(
      (chord) => shapesInWindow(chordShapes({ root_pc: chord.root_pc, quality: chord.quality, string_set: stringSet }), [low, low + width]).length > 0
    );
  for (let step = 0; step <= MAX_FRET; step++) {
    for (const low of [prefer + step, prefer - step]) {
      if (low >= 0 && low + width <= MAX_FRET && fits(low)) return [low, low + width];
    }
  }
  return [0, MAX_FRET];
}

/** Every spot on the given strings, inside the window, where a pitch class sounds. */
export function toneSpots(
  pitchClass: number,
  strings: number[],
  window: FretWindow
): { string: number; fret: number }[] {
  const spots: { string: number; fret: number }[] = [];
  for (const string of strings) {
    for (let fret = window[0]; fret <= window[1]; fret++) {
      if ((OPEN_MIDI[string] + fret) % OCTAVE === pitchClass) spots.push({ string, fret });
    }
  }
  return spots;
}
