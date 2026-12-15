/** Where a chord's tones sit inside a lesson's stretch of the neck. */
import type { KeyChord } from '../harmony';
import { toneSpots, type FretWindow } from '../music';
import { fnsOf, nameOf, pcOf } from './earQuestions';
import type { Fn } from './types';

const ALL_STRINGS = [0, 1, 2, 3, 4, 5];

/**
 * Every spot on all six strings, inside the window, where one of the chord's
 * tones sounds. Melodies want the same tone in more than one octave, which a
 * single three-string shape cannot show.
 */
export function windowTones(
  chord: KeyChord,
  window: FretWindow
): { string: number; fret: number; name: string; tone: Fn }[] {
  return fnsOf(chord).flatMap((fn) =>
    toneSpots(pcOf(chord, fn), ALL_STRINGS, window).map((spot) => ({
      ...spot,
      tone: fn,
      name: nameOf(chord, fn)
    }))
  );
}
