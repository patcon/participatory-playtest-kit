import type { SoundKind } from "@workspace/seat-map/scrub";
import type { Film } from "../film.ts";
import { joiningLight } from "../joining.ts";
import { cut, keepSound } from "../render.ts";
import { channelsOf, hear, looped } from "../sound.ts";
import { drawFront } from "./front.ts";
import { drawKeypad } from "./phone-screen.ts";
import { JOINING, LINKED_AT, LOOP_FROM, PARTS, SECONDS, litAt, storyAt } from "./story.ts";
import { SWEEP_SECONDS } from "./thumb.ts";

const NAME = "seat-mapping";
/** The film's, and the loop's with the plain name. */
const SOUND: SoundKind = "crickets";
/** The loop is made with each of these too, to compare. */
const OTHERS: Array<SoundKind> = ["chimes", "birds", "glass", "drops", "wind"];
/** Longer than any sound rings on. */
const RINGING_S = 4;
/** What little light a keypad gives off. */
const KEYPAD_GLOW = 0.09;

const hearFilm = () => hear(SOUND, SECONDS, litAt, LINKED_AT);

async function makeVideos(say: (status: string) => void) {
  say("Making the film");
  await keepSound(NAME, "film", channelsOf(await hearFilm()));
  await cut({ film: NAME, name: NAME, from: 0, to: SECONDS, sound: "film", fade: "all" });

  const [scrubbing] = PARTS.slice(-1);
  for (const part of PARTS.slice(0, -1)) {
    await cut({ film: NAME, ...part, sound: "film", soundFrom: part.from, fade: "sound" });
  }
  for (const kind of [SOUND, ...OTHERS]) {
    say(`Making ${kind}`);
    // One at a time, as each is a lot of work.
    const sweep = await hear(kind, SWEEP_SECONDS + RINGING_S, (now) =>
      litAt(now < SWEEP_SECONDS ? LOOP_FROM + now : 0),
    );
    await keepSound(NAME, kind, looped(channelsOf(sweep), SWEEP_SECONDS));
    const name = kind === SOUND ? scrubbing.name : `${scrubbing.name}-${kind}`;
    await cut({ film: NAME, ...scrubbing, name, sound: kind });
  }
}

/** Seat Mapping: everyone links up, the map spreads out, and a circle sweeps light over the phones. */
export const film: Film = {
  name: NAME,
  seconds: SECONDS,
  shotAt: (now) => {
    const moment = storyAt(now);
    return {
      drawFront: (ctx) => drawFront(ctx, moment),
      sway: moment.sway,
      lowered: moment.lowered,
      phoneOf: (id) => {
        const camera = moment.cameraOf(id);
        const keypad = moment.keypadOf(id);
        return {
          level: moment.levels.get(id) ?? 0,
          light: joiningLight(camera, KEYPAD_GLOW),
          showing: moment.showing,
          says: JSON.stringify([camera, keypad]),
          draw: (ctx) => JOINING.drawPhone(ctx, camera, () => drawKeypad(ctx, keypad)),
        };
      },
    };
  },
  hear: hearFilm,
  makeVideos,
};
