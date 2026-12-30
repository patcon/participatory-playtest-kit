import type { Sound } from "../../../../packages/features/arrivals/src/feature.ts";
import { CuedSound } from "../../../../packages/features/arrivals/src/participant/arrivalSound.ts";
import type { ArrivalSound } from "../../../../packages/features/arrivals/src/participant/arrivalSound.ts";
import { DeepNote } from "../../../../packages/features/arrivals/src/participant/deepNote.ts";
import { Soundscape } from "../../../../packages/features/arrivals/src/participant/soundscape/Soundscape.ts";
import { JUNGLE } from "../../../../packages/features/arrivals/src/participant/soundscape/jungle.ts";
import { loadSounds } from "../../../../packages/features/arrivals/src/participant/soundscape/loadSounds.ts";
import { PEOPLE } from "../audience.ts";
import { fakeClock, listen } from "../sound.ts";
import { SECONDS, fillAt, loudnessAt, playbackAt, tappedAt } from "./story.ts";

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

/**
 * What the viewer hears: the front from the start, and each phone from its tap, all playing `sound` with
 * the app's own player, by how full the room is. The same every time.
 */
export async function hearArrivals(sound: Sound): Promise<AudioBuffer> {
  const { context, front, phone, follow, render } = listen(SECONDS);
  follow(loudnessAt);
  const speakers = new GainNode(context, { gain: FRONT_GAIN });
  speakers.connect(front);
  // The players only use what every audio context has.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion, quality/no-chained-type-assertions
  const live = context as unknown as AudioContext;
  const make = await makerOf(sound, live);
  const clock = fakeClock(31);
  const leave = clock.enter();
  const players = [
    { out: speakers, from: 0 },
    ...PEOPLE.map(({ id }) => ({ out: phone(id), from: tappedAt(id) })),
  ].map(({ out, from }) => ({
    from,
    cued: new CuedSound(playingInto(live, out, make)),
    shown: "",
  }));
  // The jungle's players each start their loops somewhere by chance, just after they're made.
  for (let i = 0; i < 5; i++) {
    await Promise.resolve();
  }
  leave();

  return render((now) => {
    clock.advance(now * 1000);
    const { stage, count } = playbackAt(now);
    // The app only tells its player when one of these changes.
    const shown = `${stage} ${count}`;
    for (const player of players) {
      if (now >= player.from && player.shown !== shown) {
        player.shown = shown;
        clock.within(() => player.cued.show(stage, fillAt(now), true));
      }
    }
  });
}
