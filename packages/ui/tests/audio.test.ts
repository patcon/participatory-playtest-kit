import { afterEach, beforeEach, expect, test, vi } from "vite-plus/test";

/** Just enough of a browser's: suspended until resumed, and says when that changes. */
class FakeContext extends EventTarget {
  state = "suspended";
  sampleRate = 48_000;
  destination = {};
  createBuffer = () => ({});
  createBufferSource = () => ({ buffer: null, connect: () => {}, start: () => {} });
  resume = async () => this.become("running");
  become(state: string) {
    this.state = state;
    this.dispatchEvent(new Event("statechange"));
  }
}

beforeEach(() => {
  vi.resetModules();
  vi.stubGlobal("AudioContext", FakeContext);
});
afterEach(() => {
  vi.unstubAllGlobals();
});

test("someone listening from before the first unlock hears that the context is running, and later stops", async () => {
  const { onAudioChange, unlockAudio, unlockedAudio } = await import("../src/lib/audio.ts");
  const heard: Array<string | undefined> = [];
  const stop = onAudioChange(() => heard.push(unlockedAudio()?.state));
  expect(unlockedAudio()).toBeNull();

  unlockAudio();
  expect(heard.at(-1)).toBe("running");
  unlockedAudio()?.dispatchEvent(new Event("statechange"));
  const count = heard.length;
  stop();
  unlockedAudio()?.dispatchEvent(new Event("statechange"));
  expect(heard).toHaveLength(count);
});
