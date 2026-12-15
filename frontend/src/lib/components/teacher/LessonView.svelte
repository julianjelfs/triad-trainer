<script lang="ts">
  import { holdAudio } from '../../audio';
  import { teacherLog } from '../../teacher/log.svelte';
  import { BLOCK_TITLES } from '../../teacher/planner';
  import type { SessionRunner } from '../../teacher/session.svelte';
  import EarDrill from './EarDrill.svelte';
  import ImprovDrill from './ImprovDrill.svelte';
  import PositionDrill from './PositionDrill.svelte';
  import SingDrill from './SingDrill.svelte';
  import { onDestroy, onMount, untrack } from 'svelte';

  interface Props {
    runner: SessionRunner;
    onClose: () => void;
  }

  let { runner, onClose }: Props = $props();

  const IMPROV_KEEP_S = 60;

  let block = $derived(runner.block);
  let lesson = $derived(runner.lesson);
  let progress = $derived(teacherLog.progress);
  let elapsed = $derived(block ? 1 - runner.remaining / block.seconds : 1);

  // Copies, so the drills can keep their own counts as the lesson goes.
  const listenStats = { ...teacherLog.progress.listenStats };
  const singStats = { ...teacherLog.progress.singStats };

  $effect(() => {
    // Untracked: next() reads and writes state, which must not re-run this effect.
    if (block?.kind === 'position' && runner.timeUp) untrack(() => void runner.next());
  });

  // Pausing the lesson pauses its sound: prompts, backing and recording.
  $effect(() => holdAudio(runner.paused));

  /** Skip or End from a pause: let the sound go again first. */
  function unpaused(action: () => void) {
    if (runner.paused) runner.resume();
    action();
  }

  function clock(seconds: number): string {
    const s = Math.ceil(seconds);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }

  async function finishImprov(result: { ticks: boolean[] }) {
    await teacherLog.record({ type: 'checklist', focus: lesson.focus.id, ticks: result.ticks });
    await runner.next();
  }

  onMount(() => runner.start());
  onDestroy(() => {
    runner.dispose();
    holdAudio(false);
  });
</script>

{#if runner.finished}
  <section class="done">
    <h1 class="headline">That's today.</h1>
    <p>
      {#if !progress.practisedToday}
        Nothing counted today: every part was skipped or ended in under a minute.
      {:else}
        {lesson.focus.title}: day {lesson.day} done.
        {#if progress.exitDue}
          You've put in the days for this focus, so next time starts with its exit test.
        {:else if progress.practiceDays < lesson.focus.minDays}
          {lesson.focus.minDays - progress.practiceDays} more day{lesson.focus.minDays - progress.practiceDays === 1 ? '' : 's'}
          before the exit test.
        {/if}
      {/if}
    </p>
    <button type="button" class="pill solid" onclick={onClose}>Back to today</button>
  </section>
{:else if block}
  <header class="bar">
    <div class="where">
      <span class="step figures">{runner.index + 1} of {runner.blocks.length}</span>
      <h1 class="title">{BLOCK_TITLES[block.kind]}</h1>
    </div>
    <div class="controls">
      <span class="clock figures" class:up={runner.timeUp}>
        {runner.timeUp ? 'Time' : clock(runner.remaining)}
      </span>
      {#if runner.paused}
        <button type="button" class="pill" onclick={() => runner.resume()}>Resume</button>
      {:else}
        <button type="button" class="pill" onclick={() => runner.pause()}>Pause</button>
      {/if}
      <button type="button" class="pill" onclick={() => unpaused(() => runner.skip())}>Skip</button>
      <button type="button" class="pill" onclick={() => unpaused(() => runner.end())}>End</button>
    </div>
    <div class="meter" aria-hidden="true">
      <span style="transform: scaleX({Math.min(1, elapsed)})"></span>
    </div>
  </header>

  <div class="stage" class:paused={runner.paused}>
    {#key runner.index}
      {#if block.kind === 'sing'}
        <SingDrill
          chords={lesson.earChords}
          focus={lesson.focus.id}
          voice={progress.setup!.voice}
          stats={singStats}
          paused={runner.paused}
          shouldStop={() => runner.timeUp}
          onFinish={() => runner.next()}
        />
      {:else if block.kind === 'ear'}
        <EarDrill
          chords={lesson.earChords}
          focus={lesson.focus.id}
          stats={listenStats}
          paused={runner.paused}
          shouldStop={() => runner.timeUp}
          onFinish={() => runner.next()}
        />
      {:else if block.kind === 'position'}
        <PositionDrill {lesson} progress={elapsed} />
      {:else}
        <ImprovDrill
          {lesson}
          keepSeconds={IMPROV_KEEP_S}
          over={runner.timeUp}
          onDone={finishImprov}
        />
      {/if}
    {/key}
  </div>
{/if}

<style>
  .bar {
    position: sticky;
    top: 0;
    z-index: 2;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 12px 16px;
    margin: 0 -16px 24px;
    padding: 12px 16px 0;
    background: var(--paper);
  }

  .where {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .step {
    color: var(--ink-soft);
    font-weight: 600;
    font-size: 13px;
  }

  .title {
    margin: 0;
    font-size: 28px;
    font-weight: 700;
    line-height: 1;
    letter-spacing: -0.01em;
  }

  .controls {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .clock {
    min-width: 64px;
    font-size: 26px;
    font-weight: 700;
    text-align: right;
  }

  .clock.up {
    color: var(--do);
  }

  .meter {
    flex-basis: 100%;
    height: 4px;
    border-radius: 2px;
    background: var(--sand);
    overflow: hidden;
  }

  .meter span {
    display: block;
    height: 100%;
    background: var(--ink);
    transform-origin: left;
    transition: transform 250ms linear;
  }

  .stage.paused {
    opacity: 0.4;
    pointer-events: none;
  }

  .done {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 16px;
    padding-top: 24px;
  }

  .headline {
    margin: 0;
    font-size: clamp(36px, 5vw, 56px);
    font-weight: 700;
    line-height: 0.9;
    letter-spacing: -0.01em;
  }

  .done p {
    margin: 0;
    max-width: 52ch;
    font-size: 18px;
  }
</style>
