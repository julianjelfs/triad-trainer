<script lang="ts">
  /**
   * Chord-tone improvisation, the centre of every lesson. The backing loops
   * the day's progression; the neck shows chord tones in today's position
   * only; one rule shapes the phrases. The mic keeps the last stretch, and
   * when time is up you listen back and tick what you heard.
   */
  import { chordShapes } from '../../music';
  import { windowTones } from '../../teacher/neck';
  import { closeMic, mic, openMic } from '../../pitch/mic';
  import { chosenInstrument } from '../../notes';
  import { Comper } from '../../state/comper.svelte';
  import { CHECKLIST, type Lesson } from '../../teacher/curriculum';
  import Fretboard from '../Fretboard.svelte';
  import ToneTiles from '../ToneTiles.svelte';
  import { onDestroy, onMount, untrack } from 'svelte';

  interface Props {
    lesson: Lesson;
    /** How much of the end to keep for listening back. */
    keepSeconds: number;
    /** Time is up: stop the backing and listen back. */
    over: boolean;
    onDone: (result: { ticks: boolean[]; take: Blob | null }) => void;
  }

  let { lesson, keepSeconds, over, onDone }: Props = $props();

  const comper = new Comper();
  let phase = $state<'playing' | 'listening'>('playing');
  let recording = $state(false);
  let take = $state<Blob | null>(null);
  let takeUrl = $state<string | null>(null);
  let ticks = $state(CHECKLIST.map(() => false));

  let chord = $derived(lesson.chords[comper.chordIndex] ?? lesson.chords[0]);
  let shapes = $derived(
    chordShapes({ root_pc: chord.root_pc, quality: chord.quality, string_set: lesson.stringSet })
  );
  let extras = $derived(windowTones(chord, lesson.window));

  const micHolder = {};

  onMount(async () => {
    void comper.start({ chords: lesson.chords, bpm: lesson.bpm, instrument: chosenInstrument() });
    recording = await openMic(micHolder);
    if (recording && phase === 'playing') mic.record(keepSeconds);
  });

  $effect(() => {
    if (over && phase === 'playing') untrack(stopPlaying);
  });

  function stopPlaying() {
    comper.stop();
    take = recording ? mic.stopRecording() : null;
    closeMic(micHolder);
    if (take) takeUrl = URL.createObjectURL(take);
    phase = 'listening';
  }

  function finish() {
    onDone({ ticks: [...ticks], take });
  }

  onDestroy(() => {
    comper.stop();
    closeMic(micHolder);
    if (takeUrl) URL.revokeObjectURL(takeUrl);
  });
</script>

{#if phase === 'playing'}
  <div class="improv">
    <p class="rule">{lesson.constraint}</p>

    <section class="hero">
      {#key chord.name}
        <h2 class="chord">{chord.name}</h2>
      {/key}
      <ToneTiles spelling={chord.spelling} seventh={chord.seventh?.name} />
    </section>

    <ol class="progression" aria-label="Progression">
      {#each lesson.chords as c, i (i)}
        <li class:on={comper.running && !comper.countingIn && i === comper.chordIndex}>{c.name}</li>
      {/each}
    </ol>

    <section class="card" aria-label="Chord tones in today's position">
      <Fretboard {shapes} showLabels spelling={chord.spelling} window={lesson.window} {extras} />
    </section>

    <p class="note">
      Chord tones only, between frets {lesson.window[0]} and {lesson.window[1]}.
      {#if comper.loading}Loading the piano…{/if}
      {#if comper.error}{comper.error}{/if}
      {#if recording}
        Recording the last {Math.round(keepSeconds / 60)} minute{keepSeconds > 60 ? 's' : ''}. Wear
        headphones so the backing stays out of it.
      {:else}
        No microphone, so nothing is recorded.
      {/if}
    </p>

    <button type="button" class="pill" onclick={stopPlaying}>I'm done, listen back</button>
  </div>
{:else}
  <div class="improv">
    <h2 class="heading">Listen back</h2>
    {#if takeUrl}
      <!-- svelte-ignore a11y_media_has_caption -->
      <audio controls src={takeUrl}></audio>
    {:else}
      <p class="note">Nothing was recorded, so go from memory.</p>
    {/if}

    <fieldset class="checklist">
      <legend>What did you hear?</legend>
      {#each CHECKLIST as item, i (i)}
        <label class="check">
          <input type="checkbox" bind:checked={ticks[i]} />
          <span>{item}</span>
        </label>
      {/each}
    </fieldset>

    <button type="button" class="pill solid" onclick={finish}>Done</button>
  </div>
{/if}

<style>
  .improv {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 18px;
  }

  .improv > .pill {
    align-self: flex-start;
  }

  .rule {
    margin: 0;
    padding: 16px 20px;
    border-radius: var(--radius-tile);
    background: var(--ink);
    color: var(--paper);
    font-size: clamp(20px, 2.6vw, 26px);
    font-weight: 700;
    line-height: 1.25;
  }

  .hero {
    display: grid;
    grid-template-columns: minmax(160px, 1fr) minmax(0, 1.3fr);
    align-items: end;
    gap: 24px;
  }

  .chord {
    margin: 0;
    font-weight: 700;
    font-size: clamp(48px, 6vw, 72px);
    line-height: 0.85;
    letter-spacing: -0.01em;
    animation: chord-in 320ms var(--ease-out) backwards;
  }

  .progression {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .progression li {
    padding: 8px 14px;
    border-radius: 999px;
    background: var(--sand);
    font-weight: 700;
    transition:
      background-color 160ms var(--ease-out),
      color 160ms var(--ease-out);
  }

  .progression li.on {
    background: var(--ink);
    color: var(--paper);
  }

  .card {
    padding: 14px 22px 10px;
    border-radius: var(--radius-card);
    background: var(--card);
    box-shadow: 0 1px 2px color-mix(in srgb, var(--ink) 8%, transparent);
  }

  .note {
    margin: 0;
    color: var(--ink-soft);
    font-weight: 600;
    font-size: 14px;
  }

  .heading {
    margin: 0;
    font-size: 28px;
    font-weight: 700;
    letter-spacing: -0.01em;
  }

  audio {
    width: 100%;
  }

  .checklist {
    display: flex;
    flex-direction: column;
    gap: 10px;
    margin: 0;
    padding: 16px 20px;
    border: 0;
    border-radius: var(--radius-card);
    background: var(--card);
  }

  legend {
    float: left;
    margin-bottom: 4px;
    font-weight: 700;
  }

  .check {
    display: flex;
    align-items: center;
    gap: 12px;
    min-height: 40px;
    font-size: 17px;
    font-weight: 600;
    cursor: pointer;
  }

  .check input {
    width: 22px;
    height: 22px;
  }

  @keyframes chord-in {
    from {
      opacity: 0;
      transform: translateY(6px);
    }
  }

  @media (max-width: 760px) {
    .hero {
      grid-template-columns: 1fr;
      gap: 12px;
    }
  }

  @media (max-width: 600px) {
    .card {
      padding: 14px 10px 10px;
    }
  }
</style>
