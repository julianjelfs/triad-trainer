<script lang="ts">
  /**
   * A tuner for the voice: the note being heard, and a needle for how far it
   * is from the target, in whichever octave you sing. The shaded middle is
   * close enough to pass. A level bar underneath shows the mic hears you at all.
   */
  import { TOLERANCE } from '../../pitch/judge';
  import { noteWithOctave } from '../../pitch/yin';

  interface Props {
    /** Smoothed fractional MIDI note being sung, or null. */
    midi: number | null;
    target: number;
    /** Mic RMS, 0 to 1. */
    level: number;
  }

  let { midi, target, level }: Props = $props();

  /** Semitones shown either side of the target. */
  const SPAN = 3;

  /** Offset from the target in semitones, folded into the target's octave. */
  let offset = $derived.by(() => {
    if (midi === null) return null;
    const folded = midi - 12 * Math.round((midi - target) / 12);
    return folded - target;
  });
  let inTune = $derived(offset !== null && Math.abs(offset) <= TOLERANCE);
  let needle = $derived(offset === null ? 50 : 50 + (Math.max(-SPAN, Math.min(SPAN, offset)) / SPAN) * 50);
  let zone = (TOLERANCE / SPAN) * 50;
  let meter = $derived(Math.min(1, level / 0.08));

  let hint = $derived.by(() => {
    if (offset === null) return level < 0.004 ? 'Can’t hear you yet' : 'Hold a steady note';
    if (inTune) return 'On it. Hold it';
    return offset < 0 ? 'Go up a little' : 'Come down a little';
  });
</script>

<div class="meter" class:on={inTune} aria-live="off">
  <div class="readout">
    <span class="heard figures">{midi === null ? '–' : noteWithOctave(midi)}</span>
    <span class="hint">{hint}</span>
  </div>
  <div class="scale" role="img" aria-label={hint}>
    <span class="zone" style="left: {50 - zone}%; width: {zone * 2}%"></span>
    <span class="centre"></span>
    {#if offset !== null}
      <span class="needle" style="left: {needle}%"></span>
    {/if}
  </div>
  <div class="ends" aria-hidden="true"><span>flat</span><span>sharp</span></div>
  <div class="level" aria-hidden="true"><span style="transform: scaleX({meter})"></span></div>
</div>

<style>
  .meter {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 16px 18px;
    border-radius: 16px;
    background: var(--card);
    flex: 1 1 100%;
    max-width: 520px;
  }

  .readout {
    display: flex;
    align-items: baseline;
    gap: 14px;
  }

  .heard {
    font-size: 34px;
    font-weight: 700;
    min-width: 2.6em;
  }

  .hint {
    font-size: 16px;
    font-weight: 600;
    color: var(--ink-soft);
  }

  .on .hint {
    color: var(--ink);
  }

  .scale {
    position: relative;
    height: 28px;
    border-radius: 8px;
    background: var(--sand);
    overflow: hidden;
  }

  .zone {
    position: absolute;
    top: 0;
    bottom: 0;
    background: var(--sand-strong);
    transition: background 120ms;
  }

  .on .zone {
    background: var(--so);
    opacity: 0.35;
  }

  .centre {
    position: absolute;
    left: 50%;
    top: 0;
    bottom: 0;
    width: 2px;
    margin-left: -1px;
    background: var(--ink-soft);
  }

  .needle {
    position: absolute;
    top: 3px;
    bottom: 3px;
    width: 6px;
    margin-left: -3px;
    border-radius: 3px;
    background: var(--ink);
    transition: left 90ms linear;
  }

  .ends {
    display: flex;
    justify-content: space-between;
    font-size: 13px;
    color: var(--ink-soft);
  }

  .level {
    height: 4px;
    border-radius: 2px;
    background: var(--sand);
    overflow: hidden;
  }

  .level span {
    display: block;
    height: 100%;
    background: var(--ink-soft);
    transform-origin: left;
    transition: transform 80ms linear;
  }
</style>
