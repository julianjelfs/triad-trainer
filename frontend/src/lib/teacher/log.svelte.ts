/**
 * The teacher's memory: an append-only list of events, kept on the device
 * first and shared through the Pi so the laptop and the phone agree.
 *
 * Writing never waits on the network. Every event goes into IndexedDB with an
 * "unsent" mark, and a sync sends whatever is marked, then fetches anything
 * the Pi has that this device does not. Events carry their own ids, so
 * sending one twice changes nothing on either side.
 *
 * Exit-test takes wait in the same way and go up after the events, because
 * the Pi only accepts a take that an exit test it holds refers to.
 */
import { api as piApi, type Api } from '../api';
import { localDay } from './dates';
import { deriveProgress, type Progress } from './progress';
import type { NewEvent, TeacherEvent } from './types';

export interface Stored {
  events: TeacherEvent[];
  unsent: string[];
  pulled: number;
  takes: { id: string; blob: Blob }[];
}

/** Where the device copy lives. IndexedDB in the browser; a fake in tests. */
export interface EventStore {
  load(): Promise<Stored>;
  add(events: TeacherEvent[], unsent: boolean): Promise<void>;
  markSent(ids: string[]): Promise<void>;
  setPulled(position: number): Promise<void>;
  addTake(id: string, blob: Blob): Promise<void>;
  removeTake(id: string): Promise<void>;
}

type SyncApi = Pick<Api, 'pushEvents' | 'pullEvents' | 'uploadTake'>;

const SYNC_DELAY_MS = 500;

export class TeacherLog {
  events = $state<TeacherEvent[]>([]);
  loaded = $state(false);
  /** The Pi did not answer the last time it was asked. */
  offline = $state(false);
  /** Bumped when the calendar day may have changed, so progress is worked out again. */
  today = $state(localDay());

  progress: Progress = $derived(deriveProgress(this.events, this.today));

  #unsent = new Set<string>();
  #pulled = 0;
  #takes = new Map<string, Blob>();
  #timer: ReturnType<typeof setTimeout> | null = null;
  #syncing: Promise<void> | null = null;

  constructor(
    private store: EventStore = idbStore(),
    private api: SyncApi = piApi,
    private newId: () => string = () => crypto.randomUUID(),
    private clock: () => Date = () => new Date()
  ) {}

  async load() {
    const stored = await this.store.load();
    this.events = stored.events;
    this.#unsent = new Set(stored.unsent);
    this.#pulled = stored.pulled;
    this.#takes = new Map(stored.takes.map((t) => [t.id, t.blob]));
    this.loaded = true;
    await this.sync();
  }

  refreshDay() {
    this.today = localDay(this.clock());
  }

  /** Keeps an event on the device at once and sends it to the Pi soon after. */
  async record(event: NewEvent): Promise<TeacherEvent> {
    const now = this.clock();
    // Callers often pass component state, and IndexedDB cannot clone Svelte's
    // proxies. Events travel as JSON anyway, so a JSON copy loses nothing.
    const plain = JSON.parse(JSON.stringify(event)) as NewEvent;
    const full = { ...plain, id: this.newId(), at: now.getTime(), day: localDay(now) } as TeacherEvent;
    this.events = [...this.events, full];
    this.today = full.day;
    this.#unsent.add(full.id);
    await this.store.add([full], true);
    this.#scheduleSync();
    return full;
  }

  /** Holds an exit-test take until the Pi has it. */
  async keepTake(id: string, blob: Blob) {
    this.#takes.set(id, blob);
    await this.store.addTake(id, blob);
    this.#scheduleSync();
  }

  /** A take still waiting on this device, to play before it reaches the Pi. */
  localTake(id: string): Blob | undefined {
    return this.#takes.get(id);
  }

  #scheduleSync() {
    if (this.#timer) clearTimeout(this.#timer);
    this.#timer = setTimeout(() => void this.sync(), SYNC_DELAY_MS);
  }

  sync(): Promise<void> {
    // One at a time, so a slow sync and a new one never send the same batch twice.
    this.#syncing ??= this.#sync().finally(() => (this.#syncing = null));
    return this.#syncing;
  }

  async #sync() {
    try {
      const sending = this.events.filter((e) => this.#unsent.has(e.id));
      if (sending.length) {
        await this.api.pushEvents(sending);
        const ids = sending.map((e) => e.id);
        ids.forEach((id) => this.#unsent.delete(id));
        await this.store.markSent(ids);
      }

      const { events, last } = await this.api.pullEvents(this.#pulled);
      const known = new Set(this.events.map((e) => e.id));
      const fresh = events.filter((e) => !known.has(e.id));
      if (fresh.length) {
        await this.store.add(fresh, false);
        this.events = [...this.events, ...fresh];
      }
      this.#pulled = last;
      await this.store.setPulled(last);

      for (const [id, blob] of [...this.#takes]) {
        await this.api.uploadTake(id, blob);
        this.#takes.delete(id);
        await this.store.removeTake(id);
      }
      this.offline = false;
    } catch {
      this.offline = true;
    }
  }
}

/** IndexedDB, which unlike localStorage has room for years of answers and a few takes. */
export function idbStore(name = 'triads-teacher'): EventStore {
  let opening: Promise<IDBDatabase> | null = null;
  const db = () =>
    (opening ??= new Promise((resolve, reject) => {
      const request = indexedDB.open(name, 1);
      request.onupgradeneeded = () => {
        const d = request.result;
        d.createObjectStore('events', { keyPath: 'id' });
        d.createObjectStore('unsent');
        d.createObjectStore('takes');
        d.createObjectStore('meta');
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    }));

  const done = (tx: IDBTransaction) =>
    new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });

  const all = <T>(store: IDBObjectStore, keys = false) =>
    new Promise<T[]>((resolve, reject) => {
      const request = keys ? store.getAllKeys() : store.getAll();
      request.onsuccess = () => resolve(request.result as T[]);
      request.onerror = () => reject(request.error);
    });

  return {
    async load() {
      const tx = (await db()).transaction(['events', 'unsent', 'takes', 'meta'], 'readonly');
      const takes = tx.objectStore('takes');
      const [events, unsent, takeIds, takeBlobs, pulled] = await Promise.all([
        all<TeacherEvent>(tx.objectStore('events')),
        all<string>(tx.objectStore('unsent'), true),
        all<string>(takes, true),
        all<Blob>(takes),
        new Promise<number>((resolve) => {
          const r = tx.objectStore('meta').get('pulled');
          r.onsuccess = () => resolve((r.result as number) ?? 0);
          r.onerror = () => resolve(0);
        })
      ]);
      return {
        events,
        unsent,
        pulled,
        takes: takeIds.map((id, i) => ({ id, blob: takeBlobs[i] }))
      };
    },
    async add(events, unsent) {
      const tx = (await db()).transaction(['events', 'unsent'], 'readwrite');
      for (const event of events) {
        tx.objectStore('events').put(event);
        if (unsent) tx.objectStore('unsent').put(true, event.id);
      }
      await done(tx);
    },
    async markSent(ids) {
      const tx = (await db()).transaction('unsent', 'readwrite');
      ids.forEach((id) => tx.objectStore('unsent').delete(id));
      await done(tx);
    },
    async setPulled(position) {
      const tx = (await db()).transaction('meta', 'readwrite');
      tx.objectStore('meta').put(position, 'pulled');
      await done(tx);
    },
    async addTake(id, blob) {
      const tx = (await db()).transaction('takes', 'readwrite');
      tx.objectStore('takes').put(blob, id);
      await done(tx);
    },
    async removeTake(id) {
      const tx = (await db()).transaction('takes', 'readwrite');
      tx.objectStore('takes').delete(id);
      await done(tx);
    }
  };
}

export const teacherLog = new TeacherLog();
