<script lang="ts">
  /**
   * One position. Each of the day's chords in turn, only inside today's
   * stretch of the neck, with the arpeggio orders to play it in. Sing each
   * note before you play it.
   */
  import { chordShapes } from '../../music';
  import { windowTones } from '../../teacher/neck';
  import { ARPEGGIO_ORDERS, type Lesson } from '../../teacher/curriculum';
  import { nameOf } from '../../teacher/earQuestions';
  import Fretboard from '../Fretboard.svelte';
  import ToneTiles from '../ToneTiles.svelte';

  interface Props {
    lesson: Lesson;
    /** 0 to 1 through the block, which moves the chord on. */
    progress: number;
  }

  let { lesson, progress }: Props = $props();

  let index = $derived(
    Math.min(lesson.earChords.length - 1, Math.floor(progress * lesson.earChords.length))
  );
  let chord = $derived(lesson.earChords[index]);
  let shapes = $derived(
    chordShapes({ root_pc: chord.root_pc, quality: chord.quality, string_set: lesson.stringSet })
  );
  let extras = $derived(windowTones(chord, lesson.window));
  let orders = $derived(
    ARPEGGIO_ORDERS.map((order) => order.map((fn) => nameOf(chord, fn)).join(' '))
  );
</script>

<div class="position">
  <section class="hero">
    <h2 class="chord">{chord.name}</h2>
    <ToneTiles spelling={chord.spelling} />
  </section>

  <p class="instruction">
    Sing each note, then play it. Stay between frets {lesson.window[0]} and {lesson.window[1]}.
  </p>

  <ol class="orders">
    {#each orders as order, i (i)}
      <li class="figures">{order}</li>
    {/each}
  </ol>

  <section class="card" aria-label="Shapes in today's position">
    <Fretboard {shapes} showLabels spelling={chord.spelling} window={lesson.window} {extras} />
  </section>

  {#if lesson.earChords.length > 1}
    <p class="next">
      {#if index < lesson.earChords.length - 1}
        Then {lesson.earChords[index + 1].name}.
      {:else}
        Last chord.
      {/if}
    </p>
  {/if}
</div>

<style>
  .position {
    display: flex;
    flex-direction: column;
    gap: 18px;
  }

  .hero {
    display: grid;
    grid-template-columns: minmax(160px, 1fr) minmax(0, 1.3fr);
    align-items: end;
    gap: 24px;
  }

  .chord {
    margin: 0;
    font-weight: 800;
    font-size: clamp(48px, 6vw, 72px);
    line-height: 0.85;
    letter-spacing: -0.035em;
    font-variation-settings: 'opsz' 96;
  }

  .instruction {
    margin: 0;
    font-size: 18px;
    font-weight: 600;
  }

  .orders {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .orders li {
    padding: 8px 14px;
    border-radius: 999px;
    background: var(--sand);
    font-weight: 700;
    letter-spacing: 0.04em;
  }

  .card {
    padding: 14px 22px 10px;
    border-radius: var(--radius-card);
    background: var(--card);
    box-shadow: 0 1px 2px color-mix(in srgb, var(--ink) 8%, transparent);
  }

  .next {
    margin: 0;
    color: var(--ink-soft);
    font-weight: 600;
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
