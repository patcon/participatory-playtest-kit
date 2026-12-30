import type { Sound, Visual } from "../../../../packages/features/arrivals/src/feature.ts";
import type { Rgb } from "../../../../packages/features/arrivals/src/participant/visualLook.ts";
import type { Film } from "../film.ts";
import { joiningLight } from "../joining.ts";
import { cut, keepSound } from "../render.ts";
import { channelsOf } from "../sound.ts";
import { drawFront, drawPhone, drawStart } from "./screens.ts";
import { hearArrivals } from "./sound.ts";
import { JOINING, SECONDS, canvasOf, storyAt } from "./story.ts";
import type { Canvas } from "./story.ts";

/** What little light the start screen gives off. */
const START_GLOW = 0.09;
/** How much light a white screen gives off, and what little its count does, even on black. */
const SCREEN_GLOW = 0.62;
const COUNT_GLOW = 14;

/** The colour of the light off a screen, down to the count's own once the activity has covered it. */
function glowOf({ background, flash }: Canvas, activity: number): Rgb {
  const glow = (channel: 0 | 1 | 2) =>
    COUNT_GLOW +
    (1 - activity) * SCREEN_GLOW * (background[channel] + (255 - background[channel]) * flash);
  return [glow(0), glow(1), glow(2)];
}

/** Arrivals: each phone that joins adds its light and sound to the room, until everyone's here. */
function arrivals(name: string, visual: Visual, sound: Sound): Film {
  const canvasAt = canvasOf(visual);
  const hear: Film["hear"] = (onProgress) => hearArrivals(sound, onProgress);
  return {
    name,
    seconds: SECONDS,
    shotAt: (now) => {
      const moment = storyAt(now);
      const canvas = canvasAt(now);
      const glow = glowOf(canvas, moment.activity);
      return {
        drawFront: (ctx) => drawFront(ctx, canvas, moment),
        sway: moment.sway,
        lowered: moment.lowered,
        dark: moment.dark,
        phoneOf: (id) => {
          const camera = moment.cameraOf(id);
          const started = moment.startedOf(id);
          const pressed = moment.pressedOf(id);
          return {
            level: 0,
            light: started ? 1 : joiningLight(camera, START_GLOW),
            colour: started ? glow : undefined,
            showing: 1,
            says: JSON.stringify([camera, started ? [canvas, moment.activity] : pressed]),
            draw: (ctx) =>
              JOINING.drawPhone(ctx, camera, () =>
                started ? drawPhone(ctx, canvas, moment.activity) : drawStart(ctx, pressed),
              ),
          };
        },
      };
    },
    hear,
    makeVideos: async (say) => {
      say("Making the film");
      await keepSound(name, "film", channelsOf(await hear()));
      await cut({ film: name, name, from: 0, to: SECONDS, sound: "film" });
    },
  };
}

export const deepNote = arrivals("arrivals-deep-note", "darkToLight", "deepNote");
export const jungle = arrivals("arrivals-jungle", "sundownLightning", "jungle");
