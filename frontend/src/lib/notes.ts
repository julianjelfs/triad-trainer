/**
 * Single notes and chords for the drills, on the same sampled piano or guitar
 * that comping uses, so there is one set of samples to download and cache.
 */
import { audioContext, loadInstrument, wakeAudio } from './audio';
import { trainer } from './state/trainer.svelte';
import type { CompInstrument } from './types';

/** The sound chosen in settings, the same for every exercise. */
export function chosenInstrument(): CompInstrument {
  return trainer.settings?.comp_instrument ?? 'piano';
}

export interface Sound {
  /** MIDI notes to play together. */
  notes: number[];
  /** Seconds after the previous sound starts. */
  after: number;
  duration: number;
}

const STRUM_S = 0.025;

/** Fetches the samples now, so the first question does not wait on the network. */
export function warmUp(kind: CompInstrument = chosenInstrument()) {
  return loadInstrument(audioContext(), kind);
}

/**
 * Plays the sounds in order and resolves once the last has started
 * sounding, with how long until it ends.
 */
export async function play(sounds: Sound[], kind: CompInstrument = chosenInstrument()): Promise<number> {
  const ctx = audioContext();
  await wakeAudio(ctx);
  const instrument = await loadInstrument(ctx, kind);
  let time = ctx.currentTime + 0.05;
  let end = time;
  sounds.forEach((sound, index) => {
    if (index > 0) time += sound.after;
    sound.notes.forEach((note, i) =>
      instrument.start({ note, time: time + i * (kind === 'guitar' ? STRUM_S : 0), duration: sound.duration, velocity: 80 })
    );
    end = Math.max(end, time + sound.duration);
  });
  return end - ctx.currentTime;
}

export function stopAll(kind: CompInstrument = chosenInstrument()) {
  void loadInstrument(audioContext(), kind).then((instrument) => instrument.stop());
}
