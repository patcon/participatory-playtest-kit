import { valenceRgb } from "../../../../packages/features/valence/src/remote/lib/valenceColor.ts";
import { DEFAULT_AUDIO } from "../../../../packages/features/valence/src/audio.ts";
import { AMBIENT_PRESETS } from "../../../../packages/valence-audio/src/ambient/score.ts";
import { KINDS, defaultChoice } from "@workspace/valence-audio/settings";
import type { AudioChoice } from "@workspace/valence-audio/settings";
import type { Film } from "../film.ts";
import { joiningLight } from "../joining.ts";
import { cut, keepSound } from "../render.ts";
import { channelsOf } from "../sound.ts";
import { START_GLOW } from "../start-screen.ts";
import { drawFront } from "./front.ts";
import { drawRemote, drawRemoteStart } from "./phone-screen.ts";
import { hearStatements } from "./sound.ts";
import { JOINING, SECONDS, storyAt } from "./story.ts";

const NAME = "statements";
/** The film is made with each of these, to compare. */
const SOUNDS = {
  "blade-runner": DEFAULT_AUDIO.choice,
  upbeat: {
    kind: "ambient",
    options: {
      ...KINDS.ambient.defaults,
      preset: "upbeat",
      tonic: AMBIENT_PRESETS.upbeat.defaultTonic,
    },
  },
  melancholic: defaultChoice("ambient"),
} satisfies Record<string, AudioChoice>;
/** How loud each is made, in LUFS, so that none wins by being louder: less than any is already, so none clips. */
const LOUDNESS = -16;
/** How much light a phone gives off that's all in its valence's colour. */
const VALENCE_GLOW = 0.6;

async function makeVideos(say: (status: string) => void) {
  for (const [kind, choice] of Object.entries(SOUNDS)) {
    say(`Making ${kind}`);
    // One at a time, as each is a lot of work.
    await keepSound(NAME, kind, channelsOf(await hearStatements(choice)));
    const name = `${NAME}-${kind}`;
    await cut({ film: NAME, name, from: 0, to: SECONDS, sound: kind, loudness: LOUDNESS });
  }
}

/** Valence Gyro (Statements): the room answers each statement by turning their phones face up or down. */
export const film: Film = {
  name: NAME,
  seconds: SECONDS,
  shotAt: (now) => {
    const moment = storyAt(now);
    return {
      drawFront: (ctx) => drawFront(ctx, moment, now),
      sway: moment.sway,
      lowered: moment.lowered,
      dark: moment.dark,
      phoneOf: (id) => {
        const camera = moment.cameraOf(id);
        const { flip, drawn } = moment.phoneOf(id);
        const pressed = moment.pressedOf(id);
        return {
          level: 0,
          light: drawn === null ? joiningLight(camera, START_GLOW) : VALENCE_GLOW,
          colour: drawn === null ? undefined : valenceRgb(drawn),
          showing: 1,
          says: JSON.stringify([camera, drawn?.toFixed(3) ?? pressed]),
          draw: (ctx) =>
            JOINING.drawPhone(ctx, camera, () =>
              drawn === null ? drawRemoteStart(ctx, pressed) : drawRemote(ctx, drawn),
            ),
          flip,
        };
      },
    };
  },
  hear: (onProgress) => hearStatements(SOUNDS["blade-runner"], onProgress),
  makeVideos,
};
