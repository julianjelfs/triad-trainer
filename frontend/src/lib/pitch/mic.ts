/**
 * The microphone: pitch readings for the sing drills, and a rolling
 * recording of the last minute or two for listening back to improvisation.
 *
 * It records the mic only, never the page's own sound, so the backing is not
 * in the take unless it leaks from speakers into the mic. Headphones keep it out.
 */
import { audioContext, wakeAudio } from '../audio';
import { detectPitch, hzToMidi } from './yin';

const FRAME = 2048;
/** Readings below this clarity are treated as no pitch. */
const MIN_CLARITY = 0.65;
/** Below this RMS the mic is hearing next to nothing. */
export const QUIET_LEVEL = 0.004;

export class Mic {
  #stream: MediaStream | null = null;
  #source: MediaStreamAudioSourceNode | null = null;
  #analyser: AnalyserNode | null = null;
  #frame = new Float32Array(FRAME);
  #recorder: ScriptProcessorNode | null = null;
  #ring: Float32Array | null = null;
  #written = 0;

  get open(): boolean {
    return this.#stream !== null;
  }

  /** Asks for the mic. Throws if it is refused or there is none. */
  async start(): Promise<void> {
    if (this.#stream) return;
    const ctx = audioContext();
    await wakeAudio(ctx);
    // Echo cancellation and noise suppression bend pitch, so both go.
    this.#stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
    });
    this.#source = ctx.createMediaStreamSource(this.#stream);
    this.#analyser = ctx.createAnalyser();
    this.#analyser.fftSize = FRAME;
    this.#source.connect(this.#analyser);
  }

  /** RMS of the last frame read, 0 to 1. Lets a drill tell "too quiet" from "no clear note". */
  level = 0;

  /** The pitch being sung or played right now, as a fractional MIDI note, or null. */
  read(): number | null {
    if (!this.#analyser) return null;
    this.#analyser.getFloatTimeDomainData(this.#frame);
    let energy = 0;
    for (const v of this.#frame) energy += v * v;
    this.level = Math.sqrt(energy / this.#frame.length);
    const reading = detectPitch(this.#frame, this.#analyser.context.sampleRate);
    return reading && reading.clarity >= MIN_CLARITY ? hzToMidi(reading.hz) : null;
  }

  /** Start keeping the last `seconds` of sound. */
  record(seconds: number) {
    if (!this.#source) return;
    this.stopRecording();
    const ctx = this.#source.context;
    this.#ring = new Float32Array(Math.round(seconds * ctx.sampleRate));
    this.#written = 0;
    this.#recorder = ctx.createScriptProcessor(4096, 1, 1);
    this.#recorder.onaudioprocess = (event) => {
      const input = event.inputBuffer.getChannelData(0);
      const ring = this.#ring!;
      for (let i = 0; i < input.length; i++) ring[(this.#written + i) % ring.length] = input[i];
      this.#written += input.length;
    };
    // A processor only runs while connected through to the output; the
    // silent gain keeps the mic out of the speakers.
    const mute = ctx.createGain();
    mute.gain.value = 0;
    this.#source.connect(this.#recorder);
    this.#recorder.connect(mute);
    mute.connect(ctx.destination);
  }

  /** Stop recording and hand back what was kept, as a WAV file, or null if nothing was. */
  stopRecording(): Blob | null {
    if (!this.#recorder || !this.#ring || !this.#source) return null;
    this.#recorder.disconnect();
    this.#recorder.onaudioprocess = null;
    this.#recorder = null;
    const ring = this.#ring;
    this.#ring = null;
    const kept = Math.min(this.#written, ring.length);
    if (!kept) return null;
    const samples = new Float32Array(kept);
    const start = this.#written > ring.length ? this.#written % ring.length : 0;
    for (let i = 0; i < kept; i++) samples[i] = ring[(start + i) % ring.length];
    return encodeWav(samples, this.#source.context.sampleRate);
  }

  stop() {
    this.stopRecording();
    this.#source?.disconnect();
    this.#stream?.getTracks().forEach((track) => track.stop());
    this.#stream = null;
    this.#source = null;
    this.#analyser = null;
  }
}

/**
 * Mono 16-bit WAV at half the context's rate, which is plenty for a guitar
 * and halves the upload.
 */
export function encodeWav(samples: Float32Array, sampleRate: number): Blob {
  const rate = Math.round(sampleRate / 2);
  const length = Math.floor(samples.length / 2);
  const buffer = new ArrayBuffer(44 + length * 2);
  const view = new DataView(buffer);
  const text = (offset: number, value: string) =>
    [...value].forEach((char, i) => view.setUint8(offset + i, char.charCodeAt(0)));

  text(0, 'RIFF');
  view.setUint32(4, 36 + length * 2, true);
  text(8, 'WAVE');
  text(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, 'data');
  view.setUint32(40, length * 2, true);

  for (let i = 0; i < length; i++) {
    const value = Math.max(-1, Math.min(1, (samples[2 * i] + samples[2 * i + 1]) / 2));
    view.setInt16(44 + i * 2, value < 0 ? value * 0x8000 : value * 0x7fff, true);
  }
  return new Blob([buffer], { type: 'audio/wav' });
}

export const mic = new Mic();

/** Who is using the mic now. The browser shows it as live until the last of them lets go. */
const holders = new Set<object>();
/** The one request in flight, shared so that two askers never open two streams. */
let starting: Promise<void> | null = null;

function stopIfUnheld() {
  if (!holders.size) mic.stop();
}

/**
 * Opens the mic for `holder`, or gives up after `ms`: a permission prompt
 * nobody answers should not leave a drill hanging. True if the mic is open.
 * Whoever opens it must call `closeMic` with the same holder when done.
 */
export async function openMic(holder: object, ms = 8000): Promise<boolean> {
  holders.add(holder);
  starting ??= mic.start().finally(() => (starting = null));
  // Permission can arrive after the asker has given up or gone.
  const started = starting.then(stopIfUnheld);
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      started,
      new Promise((_, reject) => (timer = setTimeout(() => reject(new Error('timeout')), ms)))
    ]);
    return mic.open && holders.has(holder);
  } catch {
    holders.delete(holder);
    return false;
  } finally {
    clearTimeout(timer);
  }
}

/** Lets go of the mic, which turns off once nobody holds it. Safe to call twice, or before it has opened. */
export function closeMic(holder: object) {
  holders.delete(holder);
  stopIfUnheld();
}
