import { afterEach, beforeEach, expect, it, vi } from 'vitest';

vi.mock('../audio', () => {
  const node = () => ({ connect() {}, disconnect() {} });
  return {
    audioContext: () => ({ createMediaStreamSource: node, createAnalyser: node }),
    wakeAudio: async () => {}
  };
});

import { closeMic, mic, openMic } from './mic';

const track = { stop: vi.fn() };
const getUserMedia = vi.fn();

beforeEach(() => {
  track.stop.mockClear();
  getUserMedia.mockReset().mockResolvedValue({ getTracks: () => [track] });
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } });
});

afterEach(() => vi.unstubAllGlobals());

it('I15: the mic stays on while any drill holds it, and goes off with the last', async () => {
  const [first, second] = [{}, {}];
  expect(await Promise.all([openMic(first), openMic(second)])).toEqual([true, true]);
  expect(getUserMedia).toHaveBeenCalledTimes(1);

  closeMic(first);
  expect(track.stop).not.toHaveBeenCalled();
  closeMic(second);
  expect(track.stop).toHaveBeenCalledTimes(1);
  expect(mic.open).toBe(false);
});

it('I15: permission granted after the drill has gone does not leave the mic on', async () => {
  let grant!: (stream: unknown) => void;
  getUserMedia.mockReturnValue(new Promise((resolve) => (grant = resolve)));
  const drill = {};
  const opening = openMic(drill);
  closeMic(drill);
  grant({ getTracks: () => [track] });

  expect(await opening).toBe(false);
  expect(track.stop).toHaveBeenCalledTimes(1);
});
