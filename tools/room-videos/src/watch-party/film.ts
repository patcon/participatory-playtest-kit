import type { Film } from "../film.ts";
import { joiningLight } from "../joining.ts";
import { cut, keepSound } from "../render.ts";
import { channelsOf, hearFront } from "../sound.ts";
import { PARTS, loadSound, loadStill, stillAt } from "./footage.ts";
import { drawFront } from "./front.ts";
import { drawPhoneCanvas } from "./phone-screen.ts";
import { JOINING, SECONDS, STRETCHES, darkAt, storyAt } from "./story.ts";

const NAME = "watch-party";
/** What little light the canvas gives off, and with a thumb on it, so that a lift can be seen from the back. */
const CANVAS_GLOW = 0.05;
const THUMB_GLOW = 0.22;
/** How far ahead it loads what it'll show next. */
const AHEAD_S = 1.5;

/** The video's sound, from the front's speakers. The phones make none. */
const hearFilm = () =>
  hearFront(
    SECONDS,
    (now) => 1 - darkAt(now),
    async (context) => {
      const sounds = await Promise.all(
        PARTS.map(async (part) => ({ ...part, sound: await loadSound(context, part.from) })),
      );
      return STRETCHES.map(({ when, at, seconds }) => {
        const { sound, from } = sounds.findLast((part) => part.from <= at)!;
        return { sound, when, from: at - from, seconds };
      });
    },
  );

/** Valence Watch Party: a video plays while enough of the room has a thumb on their phone. */
export const film: Film = {
  name: NAME,
  seconds: SECONDS,
  ready: async (now) => {
    for (let soon = now; soon < now + AHEAD_S; soon += 1 / 30) {
      // What's next can fail again when it's wanted.
      loadStill(stillAt(storyAt(Math.min(soon, SECONDS)).at)).catch(() => undefined);
    }
    await loadStill(stillAt(storyAt(now).at));
  },
  shotAt: (now) => {
    const moment = storyAt(now);
    return {
      drawFront: (ctx) => drawFront(ctx, moment),
      sway: moment.sway,
      lowered: moment.lowered,
      dark: moment.dark,
      phoneOf: (id) => {
        const camera = moment.cameraOf(id);
        const thumb = moment.thumbOf(id);
        return {
          level: 0,
          light: joiningLight(camera, thumb ? THUMB_GLOW : CANVAS_GLOW),
          showing: 1,
          says: JSON.stringify([camera, thumb]),
          draw: (ctx) => JOINING.drawPhone(ctx, camera, () => drawPhoneCanvas(ctx, thumb)),
        };
      },
    };
  },
  hear: hearFilm,
  makeVideos: async (say) => {
    say("Making the film");
    await keepSound(NAME, "film", channelsOf(await hearFilm()));
    await cut({ film: NAME, name: NAME, from: 0, to: SECONDS, sound: "film" });
  },
};
