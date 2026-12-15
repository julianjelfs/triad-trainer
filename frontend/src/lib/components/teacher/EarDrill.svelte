<script lang="ts">
  /**
   * Chord tones by ear. A chord, then a reference tone, then another tone of
   * the chord above or below it: name the second tone's job. Wrong answers
   * play the pair again so the right sound is the last thing you hear.
   */
  import { accompanimentVoicing, type KeyChord } from '../../harmony';
  import { play } from '../../notes';
  import {
    FN_NAME,
    FN_NUMBER,
    LISTEN_RANGE,
    fnsOf,
    makeChordToneQuestion,
    nameOf,
    type ChordToneQuestion,
    type ToneStats
  } from '../../teacher/earQuestions';
  import { EAR_RUNGS, answersOn, type Rung } from '../../teacher/ladder';
  import { teacherLog } from '../../teacher/log.svelte';
  import type { Fn } from '../../teacher/types';
  import { onDestroy, onMount } from 'svelte';

  interface Props {
    chords: KeyChord[];
    focus: string;
    stats: ToneStats;
    /** Ask on this rung, not the one your ladder has reached (the exit test). */
    rung?: Rung;
    /** Stop after this many questions (the exit test). */
    limit?: number;
    /** Checked after each answer: the session clock has run out. */
    shouldStop?: () => boolean;
    onFinish: (result: { asked: number; correct: number }) => void;
  }

  let { chords, focus, stats, rung, limit, shouldStop = () => false, onFinish }: Props = $props();

  let current = $derived(rung ?? EAR_RUNGS[teacherLog.progress.climbs.listen.rung]);
  /** The rung the question on screen was asked on. */
  let askedOn = $state<Rung | null>(null);
  /** Set on the first question after the ladder moves, so the change is said where you can read it. */
  let moved = $state<{ up: boolean; goal: string } | null>(null);

  function askOn(rung: Rung) {
    moved = askedOn && askedOn.id !== rung.id ? { up: EAR_RUNGS.indexOf(rung) > EAR_RUNGS.indexOf(askedOn), goal: rung.goal } : null;
    askedOn = rung;
  }

  let question = $state<ChordToneQuestion | null>(null);
  let answered = $state<Fn | null>(null);
  let playing = $state(false);
  let asked = $state(0);
  let correct = $state(0);
  let advance: ReturnType<typeof setTimeout> | null = null;
  let done = false;

  const NEXT_AFTER_MS = 1200;

  const FNS: Fn[] = ['root', 'third', 'fifth', 'seventh'];
  let options = $derived(
    question && askedOn ? FNS.filter((fn) => answersOn(askedOn!, question!).includes(fn)) : []
  );

  async function sound(q: ChordToneQuestion, withChord = true) {
    playing = true;
    const pair = [
      { notes: [q.ref], after: withChord ? 1.5 : 0, duration: 1 },
      { notes: [q.target], after: 1, duration: 1.4 }
    ];
    const sounds = withChord
      ? [{ notes: accompanimentVoicing(q.chord).chord, after: 0, duration: 1.3 }, ...pair]
      : pair;
    try {
      const seconds = await play(sounds);
      setTimeout(() => (playing = false), seconds * 1000);
    } catch {
      playing = false;
    }
  }

  function next() {
    if (done) return;
    if ((limit !== undefined && asked >= limit) || (limit === undefined && shouldStop())) {
      done = true;
      onFinish({ asked, correct });
      return;
    }
    answered = null;
    askOn(current);
    question = makeChordToneQuestion({ chords, range: LISTEN_RANGE, stats, rung: current });
    void sound(question);
  }

  function answer(fn: Fn) {
    if (!question || answered) return;
    answered = fn;
    const ok = fn === question.targetFn;
    asked += 1;
    if (ok) correct += 1;
    const key = question.key;
    stats[key] = {
      asked: (stats[key]?.asked ?? 0) + 1,
      correct: (stats[key]?.correct ?? 0) + (ok ? 1 : 0)
    };
    void teacherLog.record({ type: 'answer', focus, mode: 'listen', key, rung: askedOn?.id, ok });
    if (ok) advance = setTimeout(next, NEXT_AFTER_MS);
    else void sound(question, false);
  }

  function onKey(event: KeyboardEvent) {
    const fn = FNS.find((f) => FN_NUMBER[f] === event.key);
    if (fn && options.includes(fn)) answer(fn);
    else if (event.key === ' ' && question) {
      event.preventDefault();
      void sound(question, !answered);
    } else if (event.key === 'Enter' && answered && answered !== question?.targetFn) next();
  }

  onMount(next);
  onDestroy(() => {
    done = true;
    if (advance) clearTimeout(advance);
  });

  let directionWord = $derived(question?.direction === 'up' ? 'above' : 'below');
</script>

<svelte:window onkeydown={onKey} />

{#if question}
  <div class="drill">
    {#if moved}
      <p class="step" class:up={moved.up}>{moved.up ? 'Step up' : 'Back a step'}: {moved.goal}</p>
    {:else if askedOn}
      <p class="step">{askedOn.goal}</p>
    {/if}
    <p class="prompt">
      <span class="chord">{question.chord.name}</span>, then its
      <b class="tone {question.refFn}">{FN_NAME[question.refFn]}</b>, then which tone
      <b>{directionWord}</b>?
    </p>

    <div class="answers" role="group" aria-label="Which chord tone">
      {#each options as fn (fn)}
        <button
          type="button"
          class="answer {fn}"
          class:right={answered && fn === question.targetFn}
          class:wrong={answered === fn && fn !== question.targetFn}
          disabled={!!answered}
          onclick={() => answer(fn)}
        >
          <span class="number">{FN_NUMBER[fn]}</span>
          <span class="word">{FN_NAME[fn]}</span>
        </button>
      {/each}
    </div>

    <div class="after">
      {#if answered && answered === question.targetFn}
        <p class="verdict">
          Yes: {nameOf(question.chord, question.targetFn)}, the {FN_NAME[question.targetFn]}
          {directionWord}.
        </p>
      {:else if answered}
        <p class="verdict">
          That was the {FN_NAME[question.targetFn]} ({nameOf(question.chord, question.targetFn)})
          {directionWord}. Listen again.
        </p>
        <button type="button" class="pill solid" onclick={next}>Next</button>
      {:else}
        <button type="button" class="pill" disabled={playing} onclick={() => sound(question!)}>
          Play again
        </button>
      {/if}
      <span class="count figures">
        {correct}/{asked}{limit !== undefined ? ` · ${limit - asked} to go` : ''}
      </span>
    </div>
  </div>
{/if}

<style>
  .drill {
    display: flex;
    flex-direction: column;
    gap: 24px;
  }

  .step {
    margin: 0;
    font-size: 15px;
    font-weight: 600;
    color: var(--ink-soft);
  }

  .step.up {
    color: var(--ink);
  }

  .prompt {
    margin: 0;
    font-size: clamp(22px, 3vw, 30px);
    font-weight: 700;
    line-height: 1.25;
    letter-spacing: -0.01em;
  }

  .chord {
    font-weight: 700;
  }

  .tone.root {
    color: var(--do);
  }
  .tone.third {
    color: var(--mi-edge);
  }
  .tone.fifth {
    color: var(--so);
  }

  .answers {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
    gap: 12px;
  }

  .answer {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 4px;
    padding: 18px 20px;
    border: 3px solid transparent;
    border-radius: var(--radius-tile);
    cursor: pointer;
    transition:
      transform 160ms var(--ease-out),
      opacity 160ms var(--ease-out);
  }

  .answer:active {
    transform: scale(0.97);
  }

  .answer:disabled {
    cursor: default;
    opacity: 0.45;
  }

  .answer.right,
  .answer.wrong {
    opacity: 1;
  }

  .answer.right {
    border-color: var(--ink);
  }

  .answer.wrong {
    opacity: 0.8;
    text-decoration: line-through;
  }

  .answer.root {
    background: var(--do);
    color: var(--on-do);
  }
  .answer.third {
    background: var(--mi);
    color: var(--on-mi);
  }
  .answer.fifth {
    background: var(--so);
    color: var(--on-so);
  }
  .answer.seventh {
    background: var(--ink);
    color: var(--paper);
  }

  .number {
    font-size: 40px;
    font-weight: 700;
    line-height: 1;
  }

  .word {
    font-weight: 600;
    font-size: 14px;
  }

  .after {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 12px 16px;
    min-height: 40px;
  }

  .verdict {
    margin: 0;
    font-weight: 600;
  }

  .count {
    margin-left: auto;
    color: var(--ink-soft);
    font-weight: 600;
  }
</style>
