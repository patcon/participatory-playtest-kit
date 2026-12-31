import { valenceRgb } from "../../../../packages/features/valence/src/remote/lib/valenceColor.ts";
import type { Film } from "../film.ts";
import { joiningLight } from "../joining.ts";
import { makeWhole } from "../render.ts";
import { START_GLOW } from "../start-screen.ts";
import { drawFront } from "./front.ts";
import { drawRemote, drawRemoteStart } from "./phone-screen.ts";
import { hearStatements } from "./sound.ts";
import { JOINING, SECONDS, storyAt } from "./story.ts";

const NAME = "statements";
/** How much light a phone gives off that's all in its valence's colour. */
const VALENCE_GLOW = 0.6;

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
  hear: hearStatements,
  makeVideos: makeWhole({ name: NAME, seconds: SECONDS, hear: hearStatements }),
};
