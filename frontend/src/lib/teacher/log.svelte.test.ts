import { describe, expect, it } from 'vitest';
import { TeacherLog, type EventStore, type Stored } from './log.svelte';
import type { TeacherEvent } from './types';

/** A store that outlives the log using it, as IndexedDB outlives a page. */
function memoryStore(): EventStore & { data: Stored } {
  const data: Stored = { events: [], unsent: [], pulled: 0, takes: [] };
  return {
    data,
    load: async () => ({
      events: [...data.events],
      unsent: [...data.unsent],
      pulled: data.pulled,
      takes: [...data.takes]
    }),
    add: async (events, unsent) => {
      for (const e of events) {
        // Cloned as IndexedDB clones, which refuses proxies.
        if (!data.events.some((x) => x.id === e.id)) data.events.push(structuredClone(e));
        if (unsent && !data.unsent.includes(e.id)) data.unsent.push(e.id);
      }
    },
    markSent: async (ids) => void (data.unsent = data.unsent.filter((id) => !ids.includes(id))),
    setPulled: async (n) => void (data.pulled = n),
    addTake: async (id, blob) => void data.takes.push({ id, blob }),
    removeTake: async (id) => void (data.takes = data.takes.filter((t) => t.id !== id))
  };
}

/** The Pi: events keyed by id in arrival order, reachable or not. */
function fakePi() {
  const pi = {
    up: true,
    events: [] as TeacherEvent[],
    takes: [] as string[],
    api: {
      pushEvents: async (events: TeacherEvent[]) => {
        if (!pi.up) throw new Error('offline');
        for (const e of events) if (!pi.events.some((x) => x.id === e.id)) pi.events.push(e);
        return { stored: events.length };
      },
      pullEvents: async (after: number) => {
        if (!pi.up) throw new Error('offline');
        return { events: pi.events.slice(after), last: pi.events.length };
      },
      uploadTake: async (id: string) => {
        if (!pi.up) throw new Error('offline');
        pi.takes.push(id);
      }
    }
  };
  return pi;
}

let n = 0;
const ids = () => `id-${++n}`;
const block = { type: 'block', focus: 'f1', kind: 'improv', seconds: 600 } as const;

describe('teacher log', () => {
  it('I8: events recorded offline survive a reload and reach the Pi on the next sync', async () => {
    const store = memoryStore();
    const pi = fakePi();
    pi.up = false;

    const first = new TeacherLog(store, pi.api, ids);
    await first.load();
    const recorded = await first.record(block);
    await first.sync();
    expect(first.offline).toBe(true);
    expect(pi.events).toHaveLength(0);

    // The page is closed and opened again, still away from the Pi.
    const second = new TeacherLog(store, pi.api, ids);
    await second.load();
    expect(second.events.map((e) => e.id)).toEqual([recorded.id]);

    pi.up = true;
    await second.sync();
    expect(pi.events.map((e) => e.id)).toEqual([recorded.id]);
    expect(store.data.unsent).toEqual([]);
  });

  it('I8: an event built from component state still reaches the device store', async () => {
    const store = memoryStore();
    const log = new TeacherLog(store, fakePi().api, ids);
    await log.load();
    // Svelte's $state is a Proxy in the browser (not under vitest's server build).
    const ear = new Proxy({ asked: 30, correct: 27 }, {});
    const ticks = new Proxy([true, true, false], {});
    await log.record({
      type: 'exit',
      focus: 'f1',
      passed: false,
      ear,
      sing: { asked: 5, correct: 5 },
      ticks,
      recording: null
    });
    expect(store.data.events).toHaveLength(1);
  });

  it('I7: syncing again sends nothing twice, and events from another device arrive once', async () => {
    const pi = fakePi();
    const laptop = new TeacherLog(memoryStore(), pi.api, ids);
    const phone = new TeacherLog(memoryStore(), pi.api, ids);
    await laptop.load();
    await phone.load();

    await laptop.record(block);
    await laptop.sync();
    await laptop.sync();
    await phone.sync();
    await phone.sync();

    expect(pi.events).toHaveLength(1);
    expect(phone.events).toHaveLength(1);
    expect(phone.progress.practiceDays).toBe(1);
  });

  it('holds a take until the Pi has its exit test, then lets it go', async () => {
    const store = memoryStore();
    const pi = fakePi();
    pi.up = false;
    const log = new TeacherLog(store, pi.api, ids);
    await log.load();
    await log.keepTake('take-1', new Blob(['x']));
    await log.sync();
    expect(store.data.takes.map((t) => t.id)).toEqual(['take-1']);

    pi.up = true;
    await log.sync();
    expect(pi.takes).toEqual(['take-1']);
    expect(store.data.takes).toEqual([]);
  });
});
