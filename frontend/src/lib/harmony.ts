/**
 * Keys, progressions, and how their chords are spelled.
 * Pure functions, like `music.ts`. Comping's audio and screen both read from
 * here, and learning mode borrows the spelling.
 */
import { chordTones } from './music';
import type { ChordTone, Quality, Tonality } from './types';

/** Major is a semitone under the octave (Cmaj7), minor a whole tone (C7, Cm7). */
export type Seventh = 'major' | 'minor';

export interface ProgressionChord {
  /** Scale degree, 0 = tonic. */
  degree: number;
  quality: Quality;
  bars: number;
  /** The 7th on top of the triad, if there is one. */
  seventh?: Seventh;
}

export interface Progression {
  id: string;
  name: string;
  tonality: Tonality;
  chords: ProgressionChord[];
}

/** A progression's chord worked out in a real key. */
export interface KeyChord {
  root_pc: number;
  quality: Quality;
  bars: number;
  /** Roman numeral, upper case for major, lower for minor and diminished. */
  numeral: string;
  /** Name as a chord symbol: "Bb", "C#m", "Dm7", "Bm7b5". */
  name: string;
  /** Each chord tone spelled on its own letter, so F major's IV is Bb, not A#. */
  spelling: Record<ChordTone, string>;
  /** The 7th, or null for a plain triad. */
  seventh: { pc: number; name: string } | null;
}

const MAJOR_SCALE = [0, 2, 4, 5, 7, 9, 11];
const NATURAL_MINOR_SCALE = [0, 2, 3, 5, 7, 8, 10];

const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const LETTER_PCS = [0, 2, 4, 5, 7, 9, 11];

/**
 * How each tonic is written, as its letter index and pitch class. The flat or
 * sharp choice is the conventional key signature: Db major but C# minor.
 */
const TONIC_LETTERS: Record<Tonality, number[]> = {
  //       C  C#/Db D  D#/Eb E  F  F#/Gb G  G#/Ab A  A#/Bb B
  major: [0, 1, 1, 2, 2, 3, 3, 4, 5, 5, 6, 6],
  minor: [0, 0, 1, 2, 2, 3, 3, 4, 4, 5, 6, 6]
};

/** Beats in every bar of a progression. */
export const BEATS_PER_BAR = 4;

const I = (degree: number, bars = 1): ProgressionChord => ({ degree, quality: 'major', bars });
const m = (degree: number, bars = 1): ProgressionChord => ({ degree, quality: 'minor', bars });
const V7 = (degree: number, bars = 1): ProgressionChord => ({ ...I(degree, bars), seventh: 'minor' });
const maj7 = (degree: number, bars = 1): ProgressionChord => ({ ...I(degree, bars), seventh: 'major' });
const m7 = (degree: number, bars = 1): ProgressionChord => ({ ...m(degree, bars), seventh: 'minor' });
const dim = (degree: number, bars = 1): ProgressionChord => ({ degree, quality: 'diminished', bars });
/** Half-diminished: a diminished triad with a minor 7th. */
const m7b5 = (degree: number, bars = 1): ProgressionChord => ({ ...dim(degree, bars), seventh: 'minor' });

export const PROGRESSIONS: Progression[] = [
  { id: 'I-V-vi-IV', name: 'I–V–vi–IV', tonality: 'major', chords: [I(0), I(4), m(5), I(3)] },
  { id: 'I', name: 'I vamp', tonality: 'major', chords: [I(0, 4)] },
  { id: 'I-IV', name: 'I–IV vamp', tonality: 'major', chords: [I(0, 2), I(3, 2)] },
  { id: 'I-vi-IV-V', name: 'I–vi–IV–V', tonality: 'major', chords: [I(0), m(5), I(3), I(4)] },
  { id: 'vi-IV-I-V', name: 'vi–IV–I–V', tonality: 'major', chords: [m(5), I(3), I(0), I(4)] },
  { id: 'I-IV-V-IV', name: 'I–IV–V–IV', tonality: 'major', chords: [I(0), I(3), I(4), I(3)] },
  { id: 'ii-V-I', name: 'ii–V–I', tonality: 'major', chords: [m(1), I(4), I(0, 2)] },
  {
    id: 'blues',
    name: '12-bar blues',
    tonality: 'major',
    chords: [I(0, 4), I(3, 2), I(0, 2), I(4), I(3), I(0), I(4)]
  },
  { id: 'i-VII-VI-VII', name: 'i–VII–VI–VII', tonality: 'minor', chords: [m(0), I(6), I(5), I(6)] },
  { id: 'i-VI-III-VII', name: 'i–VI–III–VII', tonality: 'minor', chords: [m(0), I(5), I(2), I(6)] },
  { id: 'andalusian', name: 'i–VII–VI–V', tonality: 'minor', chords: [m(0), I(6), I(5), I(4)] },
  { id: 'I-V7', name: 'I–V7 vamp', tonality: 'major', chords: [I(0, 2), V7(4, 2)] },
  { id: 'I-IV-V7-I', name: 'I–IV–V7–I', tonality: 'major', chords: [I(0), I(3), V7(4), I(0)] },
  { id: 'Imaj7-IVmaj7', name: 'Imaj7–IVmaj7 vamp', tonality: 'major', chords: [maj7(0, 2), maj7(3, 2)] },
  { id: 'ii7-V7-Imaj7', name: 'ii7–V7–Imaj7', tonality: 'major', chords: [m7(1), V7(4), maj7(0, 2)] },
  { id: 'I-viidim', name: 'I–vii° vamp', tonality: 'major', chords: [I(0, 2), dim(6, 2)] },
  // A ii-V-i in the relative minor: Bm7b5 E7 Am in C.
  { id: 'viihd7-III7-vi', name: 'viiø7–III7–vi', tonality: 'major', chords: [m7b5(6), V7(2), m(5, 2)] }
];

/** Any key but the current one, so a change is always heard. */
export function randomOtherKey(current: number, random: () => number = Math.random): number {
  return (current + 1 + Math.floor(random() * 11)) % 12;
}

export function findProgression(id: string): Progression {
  return PROGRESSIONS.find((progression) => progression.id === id) ?? PROGRESSIONS[0];
}

/** A pitch class written on a given letter: 1 on letter D is "Db". */
function spellOn(letter: number, pitchClass: number): string {
  const offset = ((pitchClass - LETTER_PCS[letter] + 18) % 12) - 6;
  return LETTERS[letter] + (offset > 0 ? '#'.repeat(offset) : 'b'.repeat(-offset));
}

/** How the tonic itself is written in this tonality: "Eb", "G#". */
export function tonicName(tonicPc: number, tonality: Tonality): string {
  return spellOn(TONIC_LETTERS[tonality][tonicPc], tonicPc);
}

const NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];

export function chordsInKey(progression: Progression, tonicPc: number): KeyChord[] {
  const scale = progression.tonality === 'major' ? MAJOR_SCALE : NATURAL_MINOR_SCALE;
  const tonicLetter = TONIC_LETTERS[progression.tonality][tonicPc];

  return progression.chords.map(({ degree, quality, bars, seventh: kind }) => {
    const root_pc = (tonicPc + scale[degree]) % 12;
    const letter = (tonicLetter + degree) % 7;
    const spelling = spellOnLetter(root_pc, quality, letter);
    const seventh = kind ? seventhOf(root_pc, letter, kind) : null;
    const symbol = SYMBOLS[quality][kind ?? 'none'];
    const numeral =
      (quality === 'major' ? NUMERALS[degree] : NUMERALS[degree].toLowerCase()) + symbol.numeral;
    const name = spelling.root + symbol.name;
    return { root_pc, quality, bars, numeral, name, spelling, seventh };
  });
}

/** What follows the root's letter, and the numeral, for each kind of chord. */
const SYMBOLS: Record<Quality, Record<Seventh | 'none', { name: string; numeral: string }>> = {
  major: {
    none: { name: '', numeral: '' },
    minor: { name: '7', numeral: '7' },
    major: { name: 'maj7', numeral: 'maj7' }
  },
  minor: {
    none: { name: 'm', numeral: '' },
    minor: { name: 'm7', numeral: '7' },
    major: { name: 'm(maj7)', numeral: '(maj7)' }
  },
  diminished: {
    none: { name: 'dim', numeral: '°' },
    minor: { name: 'm7b5', numeral: 'ø7' },
    major: { name: 'dim(maj7)', numeral: '°(maj7)' }
  }
};

function seventhOf(rootPc: number, letter: number, kind: Seventh): { pc: number; name: string } {
  const pc = (rootPc + (kind === 'major' ? 11 : 10)) % 12;
  return { pc, name: spellOn((letter + 6) % 7, pc) };
}

/** Each chord tone spelled on its own letter, stacking thirds from the root's. */
function spellOnLetter(rootPc: number, quality: Quality, letter: number): Record<ChordTone, string> {
  const tones = chordTones({ root_pc: rootPc, quality });
  return {
    root: spellOn(letter, tones.root),
    third: spellOn((letter + 2) % 7, tones.third),
    fifth: spellOn((letter + 4) % 7, tones.fifth)
  };
}

/**
 * A chord on its own, with no key around it, spelled as the key of the same
 * name would spell it: Db major, but C# minor.
 */
export function chordSpelling(rootPc: number, quality: Tonality): Record<ChordTone, string> {
  return spellOnLetter(rootPc, quality, TONIC_LETTERS[quality][rootPc]);
}

/** Lowest note of the backing's bass register, C2. */
export const BASS_LOW = 36;
/** Lowest note of the backing's chord register, C3. */
export const CHORD_LOW = 48;

/**
 * What the backing plays for a chord, as MIDI notes: the root alone an octave
 * down, and the triad packed into the octave above it. Everything stays below
 * middle C, under the triads you are playing on top. A major 7th sits a
 * semitone from the root, which is mud that low, so there the bass alone has
 * the root.
 */
export function accompanimentVoicing(chord: KeyChord): { bass: number; chord: number[] } {
  const tones = chordTones(chord);
  const pitchClasses = [tones.third, tones.fifth];
  if (chord.seventh) pitchClasses.push(chord.seventh.pc);
  if (chord.seventh?.pc !== (tones.root + 11) % 12) pitchClasses.push(tones.root);
  return {
    bass: BASS_LOW + tones.root,
    chord: pitchClasses
      .map((pitchClass) => CHORD_LOW + pitchClass)
      .sort((a, b) => a - b)
  };
}

export type CompEvent =
  | { beat: number; kind: 'change'; chordIndex: number }
  | { beat: number; kind: 'bass'; note: number; beats: number }
  | { beat: number; kind: 'stab'; notes: number[]; beats: number };

/**
 * One loop of the backing, by beat. Bass on one and three, the chord on two
 * and four, so there is a pulse to lock to and space left for you. Beats, not
 * seconds, so the tempo can change without rebuilding it.
 */
export function timeline(chords: KeyChord[]): { beats: number; events: CompEvent[] } {
  const events: CompEvent[] = [];
  let beat = 0;

  chords.forEach((chord, chordIndex) => {
    const voicing = accompanimentVoicing(chord);
    events.push({ beat, kind: 'change', chordIndex });
    for (let bar = 0; bar < chord.bars; bar++) {
      for (let count = 0; count < BEATS_PER_BAR; count++) {
        const at = beat + bar * BEATS_PER_BAR + count;
        if (count % 2 === 0) events.push({ beat: at, kind: 'bass', note: voicing.bass, beats: 1.8 });
        else events.push({ beat: at, kind: 'stab', notes: voicing.chord, beats: 0.6 });
      }
    }
    beat += chord.bars * BEATS_PER_BAR;
  });

  return { beats: beat, events };
}
