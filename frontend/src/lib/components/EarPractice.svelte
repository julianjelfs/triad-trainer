<script lang="ts">
  /**
   * All Ears, brought in: interval and triad-quality drills you set up
   * yourself. A fixed run of questions with no feedback until the end, then
   * the breakdown. Items you miss come up more often next time. Its record
   * stays on this device, apart from the teacher's.
   */
  import {
    INTERVALS,
    PRESETS,
    TRIADS,
    activePreset,
    bucketFor,
    displayLabel,
    isIntervalBucket,
    poolFor,
    runLabel,
    semitones
  } from '../ear/music';
  import { makeQuestion } from '../ear/questions';
  import { appendSession, confusions, correctCount, mergeStats, runRows } from '../ear/stats';
  import { load, save } from '../ear/storage';
  import type { Answer, Config, Direction, Question, RunLength } from '../ear/types';
  import { chosenInstrument, play } from '../notes';
  import { trainer } from '../state/trainer.svelte';
  import type { CompInstrument } from '../types';
  import ToggleGroup from './ToggleGroup.svelte';
  import { onDestroy } from 'svelte';

  const saved = load();
  let cfg = $state<Config>(saved.cfg);
  let stats = $state(saved.stats);
  let sessions = $state(saved.sessions);

  let screen = $state<'config' | 'drill' | 'results'>('config');
  let question = $state<Question | null>(null);
  let log = $state<Answer[]>([]);
  let total = $state(0);
  let loading = $state(false);
  let error = $state('');
  let startTimer: ReturnType<typeof setTimeout> | null = null;

  const NOTE_GAP_S = 0.64;
  const LENGTHS: RunLength[] = [10, 20, 30, 50, 100];
  const DIRECTIONS: { value: Direction; label: string }[] = [
    { value: 'asc', label: 'Ascending' },
    { value: 'desc', label: 'Descending' },
    { value: 'both', label: 'Mixed' }
  ];

  let bucket = $derived(bucketFor(cfg.mode, cfg.content));
  let pool = $derived(poolFor(cfg));
  let preset = $derived(activePreset(cfg.intervals));

  /** One sound for every exercise, kept with the other settings. */
  const SOUNDS: { value: CompInstrument; label: string }[] = [
    { value: 'guitar', label: 'Guitar' },
    { value: 'piano', label: 'Piano' }
  ];

  function patch(change: Partial<Config>) {
    cfg = { ...cfg, ...change };
    save({ stats, sessions, last: saved.last, cfg });
  }

  function toggleInterval(s: number) {
    patch({
      intervals: cfg.intervals.includes(s)
        ? cfg.intervals.filter((x) => x !== s)
        : [...cfg.intervals, s].sort((a, b) => a - b)
    });
  }

  function toggleTriad(id: string) {
    patch({
      triads: cfg.triads.includes(id) ? cfg.triads.filter((x) => x !== id) : [...cfg.triads, id]
    });
  }

  function sound(q: Question) {
    const melodic = cfg.mode === 'melodic';
    const sounds = melodic
      ? q.notes.map((note, i) => ({ notes: [note], after: i ? NOTE_GAP_S : 0, duration: 1.8 }))
      : [{ notes: q.notes, after: 0, duration: 2.6 }];
    void play(sounds).catch(() => (error = 'Could not load the samples.'));
  }

  function nextQuestion() {
    const q = makeQuestion({
      pool,
      bucket,
      direction: cfg.direction,
      stats: stats[bucket] ?? {},
      weightByHistory: true
    });
    question = q;
    if (startTimer) clearTimeout(startTimer);
    startTimer = setTimeout(() => sound(q), 280);
  }

  async function start() {
    if (pool.length < 2) return;
    error = '';
    loading = true;
    try {
      await play([]);
    } catch {
      loading = false;
      error = 'Could not load the samples. They download the first time, so check the connection.';
      return;
    }
    loading = false;
    log = [];
    total = cfg.length;
    screen = 'drill';
    nextQuestion();
  }

  function answer(key: string) {
    if (!question) return;
    log = [...log, { key: question.key, ok: key === question.key, said: key }];
    if (log.length < total) {
      nextQuestion();
      return;
    }
    stats = mergeStats(stats, bucket, log);
    sessions = appendSession(sessions, {
      bucket,
      at: Date.now(),
      asked: log.length,
      correct: correctCount(log),
      label: runLabel(cfg)
    });
    save({ stats, sessions, last: { label: runLabel(cfg), score: `${correctCount(log)}/${log.length}` }, cfg });
    question = null;
    screen = 'results';
  }

  onDestroy(() => {
    if (startTimer) clearTimeout(startTimer);
  });
</script>

{#if screen === 'config'}
  <section class="ear">
    <h1 class="headline">Ear</h1>
    <ToggleGroup
      title="Mode"
      options={[
        { value: 'melodic', label: 'Melodic' },
        { value: 'harmonic', label: 'Harmonic' }
      ]}
      selected={[cfg.mode]}
      onToggle={(mode) => patch({ mode })}
    />
    {#if cfg.mode === 'melodic'}
      <ToggleGroup
        title="Direction"
        options={DIRECTIONS}
        selected={[cfg.direction]}
        onToggle={(direction) => patch({ direction })}
      />
    {:else}
      <ToggleGroup
        title="What"
        options={[
          { value: 'intervals', label: 'Intervals' },
          { value: 'triads', label: 'Triads' }
        ]}
        selected={[cfg.content]}
        onToggle={(content) => patch({ content })}
      />
    {/if}

    {#if isIntervalBucket(bucket)}
      <ToggleGroup
        title="Presets"
        options={PRESETS.map((p) => ({ value: p.label, label: p.label }))}
        selected={preset ? [preset] : []}
        onToggle={(label) => patch({ intervals: [...PRESETS.find((p) => p.label === label)!.set] })}
      />
      <ToggleGroup
        title="Intervals"
        options={INTERVALS.map((i) => ({ value: semitones(i), label: i.short }))}
        selected={cfg.intervals}
        onToggle={toggleInterval}
        fixedWidth
      />
    {:else}
      <ToggleGroup
        title="Triads"
        options={TRIADS.map((t) => ({ value: t.id, label: t.short }))}
        selected={cfg.triads}
        onToggle={toggleTriad}
      />
    {/if}

    <ToggleGroup
      title="Questions"
      options={LENGTHS.map((n) => ({ value: n, label: `${n}` }))}
      selected={[cfg.length]}
      onToggle={(length) => patch({ length })}
      fixedWidth
    />
    <ToggleGroup
      title="Sound"
      options={SOUNDS}
      selected={[chosenInstrument()]}
      onToggle={(comp_instrument) => trainer.set({ comp_instrument })}
    />

    <div class="go">
      <button type="button" class="pill solid big" disabled={pool.length < 2 || loading} onclick={start}>
        {loading ? 'Loading samples…' : `Start · ${runLabel(cfg).toLowerCase()}`}
      </button>
      {#if pool.length < 2}<span class="hint">Pick at least two.</span>{/if}
    </div>
    {#if error}<p class="error" role="alert">{error}</p>{/if}
  </section>
{:else if screen === 'drill' && question}
  <section class="ear">
    <div class="status">
      <span class="figures">{log.length + 1} / {total}</span>
      <span>{runLabel(cfg)}</span>
      <button type="button" class="pill" onclick={() => sound(question!)}>Play again</button>
      <button type="button" class="pill" onclick={() => (screen = 'config')}>Stop</button>
    </div>
    <div class="answers">
      {#each pool as item (item.short)}
        <button type="button" class="answer" onclick={() => answer(item.short)}>
          <b>{item.short}</b>
          <span>{item.long}</span>
        </button>
      {/each}
    </div>
  </section>
{:else}
  {@const rows = runRows(log)}
  {@const missed = confusions(log)}
  <section class="ear">
    <h1 class="headline figures">{correctCount(log)}/{log.length}</h1>
    <ul class="rows">
      {#each rows as row (row.key)}
        <li class:weak={row.rate < 0.7}>
          <span>{displayLabel(row.key)}</span>
          <span class="figures">{row.correct}/{row.asked}</span>
        </li>
      {/each}
    </ul>
    {#if missed.length}
      <p class="missed">
        Heard as:
        {missed.map((c) => `${displayLabel(c.actual)} → ${displayLabel(c.said)} ×${c.n}`).join(' · ')}
      </p>
    {/if}
    <div class="go">
      <button type="button" class="pill solid" onclick={start}>Again</button>
      <button type="button" class="pill" onclick={() => (screen = 'config')}>Change setup</button>
    </div>
  </section>
{/if}

<style>
  .ear {
    display: flex;
    flex-direction: column;
    gap: 18px;
  }

  .headline {
    margin: 0;
    font-size: clamp(48px, 6vw, 72px);
    font-weight: 700;
    line-height: 0.9;
    letter-spacing: -0.01em;
  }

  .go,
  .status {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px 14px;
  }

  .status {
    font-weight: 600;
    color: var(--ink-soft);
  }

  .big {
    min-height: 52px;
    padding: 0 28px;
    font-size: 17px;
  }

  .hint,
  .missed {
    margin: 0;
    color: var(--ink-soft);
    font-weight: 600;
  }

  .error {
    margin: 0;
    color: var(--do);
    font-weight: 600;
  }

  .answers {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(130px, 1fr));
    gap: 10px;
  }

  .answer {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 2px;
    padding: 16px 18px;
    border: 0;
    border-radius: var(--radius-tile);
    background: var(--card);
    box-shadow: 0 1px 2px color-mix(in srgb, var(--ink) 8%, transparent);
    cursor: pointer;
    transition: transform 160ms var(--ease-out);
  }

  .answer:active {
    transform: scale(0.97);
  }

  .answer b {
    font-size: 26px;
    font-weight: 700;
  }

  .answer span {
    font-size: 13px;
    color: var(--ink-soft);
    font-weight: 600;
  }

  .rows {
    display: flex;
    flex-direction: column;
    gap: 6px;
    margin: 0;
    padding: 0;
    list-style: none;
    max-width: 420px;
  }

  .rows li {
    display: flex;
    justify-content: space-between;
    padding: 10px 16px;
    border-radius: 12px;
    background: var(--sand);
    font-weight: 600;
  }

  .rows li.weak {
    background: var(--do);
    color: var(--on-do);
  }
</style>
