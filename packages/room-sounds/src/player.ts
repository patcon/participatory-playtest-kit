import { unlockedAudio } from "@workspace/ui/lib/audio";
import { crowd } from "./crowd.ts";
import { playSound } from "./play.ts";
import type { Occasion, SoundChoices } from "./settings.ts";
import { roomWatcher } from "./watch.ts";
import type { Happening, Seen } from "./watch.ts";

const ECHO_S = 1.8;
const ECHO_GAIN = 0.25;

/** The room's echo: noise that dies away, different in each ear. */
function echo(context: BaseAudioContext): ConvolverNode {
  const { sampleRate } = context;
  const length = Math.ceil(sampleRate * ECHO_S);
  const buffer = new AudioBuffer({ length, numberOfChannels: 2, sampleRate });
  for (const side of [0, 1]) {
    buffer.getChannelData(side).forEach((_, i, samples) => {
      samples[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3;
    });
  }
  return new ConvolverNode(context, { buffer });
}

/** Where sounds go in: out to the speakers with an echo, and no louder than they can bear when many overlap. */
function output(context: AudioContext): AudioNode {
  const input = new GainNode(context);
  const limiter = new DynamicsCompressorNode(context, {
    attack: 0.003,
    knee: 6,
    ratio: 12,
    release: 0.2,
    threshold: -10,
  });
  input.connect(limiter);
  input
    .connect(echo(context))
    .connect(new GainNode(context, { gain: ECHO_GAIN }))
    .connect(limiter);
  limiter.connect(context.destination);
  return input;
}

const OCCASIONS: ReadonlyArray<Occasion> = ["arriving", "leaving", "linking"];

export interface Wanted {
  seen: Seen;
  choices: SoundChoices;
  /** Whether to play. It keeps watching while off, so turning it on doesn't play what was missed. */
  on: boolean;
}

/** One screen's sounds for what it sees happen in a room. */
export function createRoomPlayer() {
  const watcher = roomWatcher();
  const crowds = { arriving: crowd(), leaving: crowd(), linking: crowd() };
  let out: AudioNode | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;

  function play(happened: ReadonlyArray<Happening>, choices: SoundChoices): void {
    const context = unlockedAudio();
    if (context?.state !== "running") {
      return;
    }
    // Made before there's anything to play, as making the echo would hold up the first sound.
    out ??= output(context);
    for (const occasion of OCCASIONS) {
      const at = context.currentTime;
      const times = happened.some(({ what }) => what === occasion) ? crowds[occasion](at) : 0;
      if (times > 0) {
        playSound(occasion, choices, { context, out, at, times });
      }
    }
  }

  function look(wanted: Wanted): void {
    clearTimeout(timer);
    const now = Date.now();
    const happened = watcher.look(wanted.seen, now);
    if (wanted.on) {
      play(happened, wanted.choices);
    }
    const next = watcher.nextLook();
    timer = next === undefined ? undefined : setTimeout(() => look(wanted), next - now);
  }

  return {
    /** Takes what's seen and wanted now, and plays what has happened since. */
    look,
    stop: () => clearTimeout(timer),
  };
}
