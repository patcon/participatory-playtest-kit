import type { Sound } from "../../../../packages/features/arrivals/src/feature.ts";
import { CuedSound } from "../../../../packages/features/arrivals/src/participant/arrivalSound.ts";
import type { ArrivalSound } from "../../../../packages/features/arrivals/src/participant/arrivalSound.ts";
import { DeepNote } from "../../../../packages/features/arrivals/src/participant/deepNote.ts";
import { Soundscape } from "../../../../packages/features/arrivals/src/participant/soundscape/Soundscape.ts";
import { JUNGLE } from "../../../../packages/features/arrivals/src/participant/soundscape/jungle.ts";
import { loadSounds } from "../../../../packages/features/arrivals/src/participant/soundscape/loadSounds.ts";
import { PEOPLE } from "../audience.ts";
import { LOUDNESS_S, RATE, fakeClock, listen } from "../sound.ts";
import { SECONDS, darkAt, fillAt, playbackAt, tappedAt } from "./story.ts";

/** The front's speakers are this much louder than a phone, and carry the sound while few have joined. */
const FRONT_GAIN = 2.5;

/** How to make `sound`'s players, once whatever they play has loaded. */
async function makerOf(sound: Sound, context: AudioContext): Promise<() => ArrivalSound> {
  if (sound === "jungle") {
    const sounds = loadSounds(context, JUNGLE);
    await sounds;
    return () => new Soundscape(context, JUNGLE, sounds);
  }
  return () => new DeepNote(context);
}

/** Runs `work` with whatever it plays to `context`'s speakers going to `out` instead. */
function playingInto<T>(context: AudioContext, out: AudioNode, work: () => T): T {
  Object.defineProperty(context, "destination", { value: out, configurable: true });
  try {
    return work();
  } finally {
    // Uncovers the real one, which it has from its prototype.
    Reflect.deleteProperty(context, "destination");
  }
}

/** Where a player is heard, and when it starts. */
interface Player {
  /** Whose phone, or none for the front's speakers. */
  id: string | null;
  from: number;
}

const PLAYERS: ReadonlyArray<Player> = [
  { id: null, from: 0 },
  ...PEOPLE.map(({ id }) => ({ id, from: tappedAt(id) })),
];

/** The players are worked out in this many groups at once, each on a thread of its own, as it's a lot of work. */
const GROUPS = 8;
/** How often the players hear from the room: often enough for a tap, and as seldom as that allows, as each time holds the work up. A whole number of the 128 samples audio is made in. */
const STEP_S = 2048 / RATE;

/** Sets up some of the players, and returns how to work out what the viewer hears of them. */
async function setUp(sound: Sound, players: ReadonlyArray<Player>, seed: number) {
  const { context, front, phone, render } = listen(SECONDS);
  const speakers = new GainNode(context, { gain: FRONT_GAIN });
  speakers.connect(front);
  // The players only use what every audio context has.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion, quality/no-chained-type-assertions
  const live = context as unknown as AudioContext;
  const make = await makerOf(sound, live);
  const clock = fakeClock(seed);
  const leave = clock.enter();
  const playing = players.map(({ id, from }) => {
    const out = id === null ? speakers : phone(id);
    const start = () => new CuedSound(playingInto(live, out, make));
    // The jungle's have to load first. A note's made at its phone's tap, as in the app, to save work.
    return { from, start, cued: sound === "jungle" ? start() : null, shown: "" };
  });
  // The jungle's players each start their loops somewhere by chance, just after they're made.
  for (let i = 0; i < 5; i++) {
    await Promise.resolve();
  }
  leave();

  return (onStep: (now: number) => void) =>
    render((now) => {
      onStep(now);
      clock.advance(now * 1000);
      const { stage, count } = playbackAt(now);
      // The app only tells its player when one of these changes.
      const shown = `${stage} ${count}`;
      for (const player of playing) {
        if (now >= player.from && player.shown !== shown) {
          player.shown = shown;
          clock.within(() => {
            player.cued ??= player.start();
            player.cued.show(stage, fillAt(now), true);
          });
        }
      }
    }, STEP_S);
}

/**
 * Halves how far apart loud and quiet are, in decibels. The thunder claps on every phone at once, so without
 * this, it's so loud that the crickets before it can't be heard.
 */
const EVENED = { threshold: -80, ratio: 2, knee: 0, attack: 0.003, release: 0.3 };

/** All the groups together, evened out if it's the jungle, and fading in and out with the film. */
function mix(sound: Sound, groups: ReadonlyArray<AudioBuffer>): Promise<AudioBuffer> {
  const context = new OfflineAudioContext(2, groups[0].length, RATE);
  const loudness = new GainNode(context);
  loudness.connect(context.destination);
  for (let now = 0; now < SECONDS; now += LOUDNESS_S) {
    loudness.gain.setValueAtTime(1 - darkAt(now), now);
  }
  const together = sound === "jungle" ? new DynamicsCompressorNode(context, EVENED) : null;
  together?.connect(loudness);
  for (const buffer of groups) {
    const source = new AudioBufferSourceNode(context, { buffer });
    source.connect(together ?? loudness);
    source.start();
  }
  return context.startRendering();
}

/**
 * What the viewer hears: the front from the start, and each phone from its tap, all playing `sound` with
 * the app's own player, by how full the room is. The same every time.
 */
export async function hearArrivals(
  sound: Sound,
  onProgress?: (part: number) => void,
): Promise<AudioBuffer> {
  const renders = [];
  // Set up one at a time, as each borrows the page's clock and chance while it is.
  for (let group = 0; group < GROUPS; group++) {
    const players = PLAYERS.filter((_, i) => i % GROUPS === group);
    renders.push(await setUp(sound, players, 31 + group));
  }
  const reached = renders.map(() => 0);
  const groups = await Promise.all(
    renders.map((render, group) =>
      render((now) => {
        reached[group] = now;
        onProgress?.(Math.min(...reached) / SECONDS);
      }),
    ),
  );
  return mix(sound, groups);
}
