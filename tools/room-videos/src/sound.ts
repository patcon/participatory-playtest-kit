import type { SoundKind } from "@workspace/seat-map/scrub";
import { playSound } from "@workspace/room-sounds/play";
import { DEFAULT_SOUNDS } from "@workspace/room-sounds/settings";
import { DEFAULT_SCRUB } from "@workspace/seat-map/scrub";
import { VOICES } from "../../../packages/features/seat-map/src/sound/voices.ts";
import { ME, PLACES, seeded } from "./audience.ts";

export const RATE = 48_000;
/** How often the phones hear where the circle is: a whole number of the 128 samples audio is made in. */
const STEP_S = 512 / RATE;
/** How often the loudness changes. */
const LOUDNESS_S = 0.02;
/** As the app's phones follow the circle, and limit themselves. */
const FOLLOW_S = Math.max(0.02, DEFAULT_SCRUB.glideMs / 1000 / 3);
const LIMITER = { attack: 0.003, knee: 0, ratio: 20, release: 0.25, threshold: -3 };

/** How far to one side the outermost columns are: 1 is wholly in one ear. Wider than the room would really sound. */
const WIDEST = 0.96;
/** How much quieter the front row is than the back one, where the viewer sits. */
const FARTHEST_GAIN = 0.4;
const ECHO_GAIN = 0.1;
const ECHO_S = 1.1;
const PEAK = 0.8;

/**
 * Time and chance for the voices, which are made to run live: they wait with timers and choose with
 * `Math.random`. Whatever runs `within` this has the clock's timers and the same numbers every time.
 */
export function fakeClock(seed: number) {
  let now = 0;
  let lastId = 0;
  const random = seeded(seed);
  const timers = new Map<number, { at: number; run: () => void; every?: number }>();
  const fakes = {
    setTimeout: (run: () => void, ms = 0) => {
      lastId += 1;
      timers.set(lastId, { at: now + ms, run });
      return lastId;
    },
    clearTimeout: (id: number) => timers.delete(id),
    setInterval: (run: () => void, ms: number) => {
      lastId += 1;
      timers.set(lastId, { at: now + ms, run, every: ms });
      return lastId;
    },
    clearInterval: (id: number) => timers.delete(id),
  };
  /** Puts the fakes in place, and returns how to take them away. */
  const enter = () => {
    const { setTimeout, clearTimeout, setInterval, clearInterval } = globalThis;
    const { random: realRandom } = Math;
    Object.assign(globalThis, fakes);
    Object.assign(performance, { now: () => now });
    Object.assign(Math, { random });
    return () => {
      Object.assign(globalThis, { setTimeout, clearTimeout, setInterval, clearInterval });
      // Uncovers the real one, which it has from its prototype.
      Reflect.deleteProperty(performance, "now");
      Object.assign(Math, { random: realRandom });
    };
  };
  const within = <T>(work: () => T): T => {
    const leave = enter();
    try {
      return work();
    } finally {
      leave();
    }
  };
  return {
    enter,
    within,
    /** Moves on to `ms`, running the timers that are due, in order. */
    advance: (ms: number) => {
      now = ms;
      for (;;) {
        const due = [...timers].filter(([, { at }]) => at <= now);
        if (due.length === 0) {
          return;
        }
        for (const [id, { at, run, every }] of due.toSorted(([, a], [, b]) => a.at - b.at)) {
          if (every === undefined) {
            timers.delete(id);
          } else {
            timers.set(id, { at: at + every, run, every });
          }
          within(run);
        }
      }
    },
  };
}

/** A small room's echo: noise that dies away, different in each ear. */
function echo(context: OfflineAudioContext): ConvolverNode {
  const random = seeded(5);
  const buffer = context.createBuffer(2, ECHO_S * RATE, RATE);
  for (const channel of [0, 1]) {
    const samples = buffer.getChannelData(channel);
    for (let i = 0; i < samples.length; i++) {
      samples[i] = (random() * 2 - 1) * Math.exp((-6 * i) / samples.length);
    }
  }
  return new ConvolverNode(context, { buffer });
}

/** Where a phone is heard from in the back row: its side by its column, and quieter and duller by its row. */
function placed(context: OfflineAudioContext, id: string, out: ReadonlyArray<AudioNode>) {
  const { x, y } = PLACES.get(id)!;
  const own = id === ME;
  const away = own ? 0 : 1 - y;
  const near = new GainNode(context, { gain: own ? 1.2 : 1 - (1 - FARTHEST_GAIN) * away });
  const dull = new BiquadFilterNode(context, {
    type: "lowpass",
    frequency: 16_000 - 10_000 * away,
  });
  const side = new StereoPannerNode(context, { pan: own ? 0 : (x - 0.5) * 2 * WIDEST });
  near.connect(dull).connect(side);
  out.forEach((node) => side.connect(node));
  return near;
}

/** The front's speakers: ahead, across the room, and so with more of the room's echo. */
function frontSpeakers(context: OfflineAudioContext, ears: AudioNode, room: AudioNode): AudioNode {
  const speakers = new BiquadFilterNode(context, { type: "lowpass", frequency: 9000 });
  speakers.connect(ears);
  speakers.connect(new GainNode(context, { gain: 1.6 })).connect(room);
  return speakers;
}

/** The viewer's ears for `seconds`, in the back row of the echoing room. */
export function listen(seconds: number) {
  const context = new OfflineAudioContext(2, Math.ceil(seconds * RATE), RATE);
  const ears = context.destination;
  const room = echo(context);
  room.connect(new GainNode(context, { gain: ECHO_GAIN })).connect(ears);
  return {
    context,
    front: frontSpeakers(context, ears, room),
    /** What `id`'s phone plays into. */
    phone: (id: string) => placed(context, id, [ears, room]),
    /** Works it out, calling `step` as often as the phones hear from the room, which is `every` so many seconds. */
    render: (step: (now: number) => void, every = STEP_S) => {
      for (let now = every; now < seconds - every; now += every) {
        void context.suspend(now).then(() => {
          step(context.currentTime);
          return context.resume();
        });
      }
      return context.startRendering();
    },
  };
}

/**
 * What the viewer hears for `seconds`: each phone playing `kind` with the app's own voice, by how lit it
 * is at each moment, and the front as each link is made. The same every time.
 */
export async function hear(
  kind: SoundKind,
  seconds: number,
  levelsAt: (now: number) => ReadonlyMap<string, number>,
  linkedAt: ReadonlyArray<number> = [],
): Promise<AudioBuffer> {
  const { context, front, phone: phoneOf, render } = listen(seconds);
  const clock = fakeClock(31);
  const coming = linkedAt.toSorted((a, b) => a - b);
  const voices = [...PLACES.keys()].map((id) => {
    const volume = new GainNode(context, { gain: DEFAULT_SCRUB.sound.maxVolume });
    volume.connect(new DynamicsCompressorNode(context, LIMITER)).connect(phoneOf(id));
    // The voices only use what every audio context has.
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion, quality/no-chained-type-assertions
    const live = context as unknown as AudioContext;
    return { id, level: 0, voice: clock.within(() => VOICES[kind](live, volume)) };
  });
  // Recorded calls load by themselves, and are silent until they have.
  await new Promise((resolve) => {
    setTimeout(resolve, 1500);
  });

  return render((now) => {
    clock.advance(now * 1000);
    while (coming.length > 0 && coming[0] <= now) {
      coming.shift();
      clock.within(() =>
        playSound("linking", DEFAULT_SOUNDS, { context, out: front, at: context.currentTime }),
      );
    }
    const levels = levelsAt(now);
    for (const phone of voices) {
      const level = levels.get(phone.id) ?? 0;
      if (level !== phone.level) {
        phone.level = level;
        clock.within(() => phone.voice.follow(level, FOLLOW_S));
      }
    }
  });
}

/** A gain that's as loud as `loudnessAt` says at each moment of `seconds`. */
export function followingLoudness(
  context: BaseAudioContext,
  seconds: number,
  loudnessAt: (now: number) => number,
): GainNode {
  const loudness = new GainNode(context);
  for (let now = 0; now < seconds; now += LOUDNESS_S) {
    loudness.gain.setValueAtTime(loudnessAt(now), now);
  }
  return loudness;
}

/** A piece of a recording, to be heard `when` in a film: `seconds` of `sound`, `from` in it. */
export interface Played {
  sound: AudioBuffer;
  when: number;
  from: number;
  seconds: number;
}

/** Long enough that a recording doesn't click as it starts and stops. */
const CLICK_S = 0.012;

/** What the viewer hears for `seconds` of recordings from the front's speakers, as loud as `loudnessAt` says at each moment. */
export async function hearFront(
  seconds: number,
  loudnessAt: (now: number) => number,
  load: (context: BaseAudioContext) => Promise<ReadonlyArray<Played>>,
): Promise<AudioBuffer> {
  const { context, front } = listen(seconds);
  const loudness = followingLoudness(context, seconds, loudnessAt);
  loudness.connect(front);
  for (const { sound, when, from, seconds: length } of await load(context)) {
    const smooth = new GainNode(context, { gain: 0 });
    smooth.gain.setValueAtTime(0, when);
    smooth.gain.linearRampToValueAtTime(1, when + CLICK_S);
    smooth.gain.setValueAtTime(1, when + length - CLICK_S);
    smooth.gain.linearRampToValueAtTime(0, when + length);
    const source = new AudioBufferSourceNode(context, { buffer: sound });
    source.connect(smooth).connect(loudness);
    source.start(when, from, length);
  }
  return context.startRendering();
}

/** Its samples, left and right. */
export const channelsOf = (sound: AudioBuffer) => [0, 1].map((side) => sound.getChannelData(side));

/** Puts whatever rings on after `seconds` back at the start, so the sound loops without a cut. */
export function looped(channels: ReadonlyArray<Float32Array>, seconds: number) {
  const length = Math.round(seconds * RATE);
  return channels.map((samples) => {
    const loop = samples.slice(0, length);
    for (let i = length; i < samples.length; i++) {
      loop[i % length] += samples[i];
    }
    return loop;
  });
}

/** How much louder the samples can go without clipping. */
export function headroom(channels: ReadonlyArray<Float32Array>): number {
  const loudest = channels.reduce(
    (most, samples) => samples.reduce((peak, sample) => Math.max(peak, Math.abs(sample)), most),
    0,
  );
  return loudest > 0 ? PEAK / loudest : 0;
}

/** A WAV file of the samples, as loud as they go without clipping. */
export function wavOf(channels: ReadonlyArray<Float32Array>): Blob {
  const gain = headroom(channels);
  const [{ length }] = channels;
  const bytes = length * channels.length * 4;
  const view = new DataView(new ArrayBuffer(44 + bytes));
  const word = (at: number, letters: string) => {
    for (const [i, letter] of letters.split("").entries()) {
      view.setUint8(at + i, letter.codePointAt(0)!);
    }
  };
  word(0, "RIFF");
  view.setUint32(4, 36 + bytes, true);
  word(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  // 3 is floating point.
  view.setUint16(20, 3, true);
  view.setUint16(22, channels.length, true);
  view.setUint32(24, RATE, true);
  view.setUint32(28, RATE * channels.length * 4, true);
  view.setUint16(32, channels.length * 4, true);
  view.setUint16(34, 32, true);
  word(36, "data");
  view.setUint32(40, bytes, true);
  for (let i = 0; i < length; i++) {
    for (const [side, samples] of channels.entries()) {
      view.setFloat32(44 + (i * channels.length + side) * 4, samples[i] * gain, true);
    }
  }
  return new Blob([view], { type: "audio/wav" });
}
