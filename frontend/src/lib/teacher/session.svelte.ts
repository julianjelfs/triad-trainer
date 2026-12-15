/**
 * Runs one day's lesson: a clock per block, and a record of each block as it
 * finishes. A block's clock running out does not cut it off mid-question; it
 * raises `timeUp`, and the block ends itself at the next sensible moment (the
 * improvisation block, for instance, still wants its listen-back).
 */
import type { Lesson } from './curriculum';
import type { TeacherLog } from './log.svelte';
import type { Block } from './types';

/** Time in a block, ended early, that still counts as practice. */
export const COUNTS_AFTER_S = 60;
const TICK_MS = 250;

export class SessionRunner {
  index = $state(0);
  /** Seconds left on the current block's clock. */
  remaining = $state(0);
  paused = $state(false);
  finished = $state(false);

  #spent = 0;
  #timer: ReturnType<typeof setInterval> | null = null;
  #last = 0;
  #advancing = false;

  constructor(
    readonly lesson: Lesson,
    readonly blocks: Block[],
    private log: TeacherLog
  ) {
    this.remaining = blocks[0]?.seconds ?? 0;
  }

  get block(): Block | undefined {
    return this.blocks[this.index];
  }

  get timeUp(): boolean {
    return this.remaining <= 0;
  }

  start() {
    this.#last = Date.now();
    this.#timer ??= setInterval(() => this.#tick(), TICK_MS);
  }

  #tick() {
    const now = Date.now();
    const elapsed = (now - this.#last) / 1000;
    this.#last = now;
    if (this.paused || this.finished) return;
    this.#spent += elapsed;
    this.remaining = Math.max(0, this.remaining - elapsed);
  }

  pause() {
    this.paused = true;
  }

  resume() {
    this.#last = Date.now();
    this.paused = false;
  }

  /** The current block is over; record it and move to the next. */
  next() {
    return this.#advance(true);
  }

  /**
   * Leave the current block out (somewhere you can't sing, say) and move on.
   * Like ending early, it only counts if it had already run long enough.
   */
  skip() {
    return this.#advance(this.#spent >= COUNTS_AFTER_S);
  }

  async #advance(record: boolean) {
    const block = this.block;
    if (!block || this.#advancing) return;
    this.#advancing = true;
    try {
      if (record) await this.#record(block, Math.round(this.#spent));
    } finally {
      this.#advancing = false;
    }
    this.#spent = 0;
    this.index += 1;
    if (this.index >= this.blocks.length) {
      this.#finish();
    } else {
      this.remaining = this.blocks[this.index].seconds;
    }
  }

  /** Stop now. The block under way counts if it ran long enough. */
  async end() {
    const block = this.block;
    if (block && this.#spent >= COUNTS_AFTER_S) await this.#record(block, Math.round(this.#spent));
    this.#finish();
  }

  #record(block: Block, seconds: number) {
    return this.log.record({
      type: 'block',
      focus: this.lesson.focus.id,
      kind: block.kind,
      seconds
    });
  }

  #finish() {
    this.finished = true;
    if (this.#timer) clearInterval(this.#timer);
    this.#timer = null;
  }

  dispose() {
    if (this.#timer) clearInterval(this.#timer);
    this.#timer = null;
  }
}
