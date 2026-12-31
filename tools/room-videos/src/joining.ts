import type { QrBox } from "@workspace/ui/lib/floating-qr";
import { ME, PEOPLE, seeded } from "./audience.ts";
import { eased } from "./eased.ts";
import { qrTo } from "./qr.ts";
import { PHONE_HEIGHT, PHONE_WIDTH } from "./stage.ts";

/** From the front's code opening to the first phone having joined, and to the viewer's. */
const FIRST = 1.5;
const MINE = 2.1;
/** How long the others take to join, after the first. */
const ARRIVING = 2.4;
const FADE_SECONDS = 0.3;

/** How long the code takes to slide to the middle of a phone's camera, and to be read once there. */
const SLIDE_SECONDS = 0.75;
const READ_SECONDS = 0.45;
const OPEN_SECONDS = 0.25;

/** The code's light tile gives off this much light, once it's in the camera's view. */
const CODE_GLOW = 0.26;

const CODE_SIDE = 200;
/** How far off the middle the code starts: out of sight, whichever side it comes from. */
const CODE_AWAY = 520;

/** A phone's camera as it joins. */
export interface Camera {
  /** How far the code is from the middle of its view, from 1 to 0, and the way it came, as an angle. */
  away: number;
  from: number;
  /** Whether it has the code. */
  found: boolean;
  /** How much of the app is showing over it, from 0 to 1. */
  joined: number;
}

/** How much light a phone gives off as it joins, to an app that gives off `glow`. */
export const joiningLight = ({ away, joined }: Camera, glow: number) =>
  joined * glow + (1 - joined) * (1 - away) * CODE_GLOW;

/** How long after the code opens someone joins, in seconds, given chance's next numbers. */
type Pace = (id: string, random: () => number) => number;

const allAtOnce: Pace = (id, random) => (id === ME ? MINE : FIRST + random() * ARRIVING);

/**
 * Everyone joining by a code on the front, which opens the demo at `path` and comes out at `opens` and goes away
 * at `closes`, in seconds. They join within a few seconds of each other, unless `pace` says otherwise.
 */
export function joining(path: string, opens: number, closes: number, pace: Pace = allAtOnce) {
  const drawQr = qrTo(path);
  const arrivals = seeded(41);
  /** When each phone has read the code and joined, and the way the code slid into its camera, as an angle. */
  const joins = new Map(
    PEOPLE.map(({ id }) => [
      id,
      {
        at: opens + pace(id, arrivals),
        from: arrivals() * 2 * Math.PI,
      },
    ]),
  );

  /** The camera in the dark: nothing, then the code sliding in, a little askew, and corners round it once it's read. */
  function drawCamera(ctx: CanvasRenderingContext2D, { away, from, found }: Camera) {
    ctx.fillStyle = "#060608";
    ctx.fillRect(0, 0, PHONE_WIDTH, PHONE_HEIGHT);
    ctx.save();
    ctx.translate(
      PHONE_WIDTH / 2 + Math.cos(from) * away * CODE_AWAY,
      PHONE_HEIGHT / 2 + Math.sin(from) * away * CODE_AWAY,
    );
    ctx.rotate(away * 0.5 * Math.sign(Math.cos(from)));
    drawQr(ctx, CODE_SIDE);
    if (found) {
      ctx.strokeStyle = "#facc15";
      ctx.lineWidth = 7;
      ctx.lineCap = "round";
      const [out, arm] = [CODE_SIDE / 2 + 20, 36];
      for (const [x, y] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ]) {
        ctx.beginPath();
        ctx.moveTo(x * (out - arm), y * out);
        ctx.lineTo(x * out, y * out);
        ctx.lineTo(x * out, y * (out - arm));
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  return {
    joinedAt: (id: string) => joins.get(id)!.at,
    joinedBy: (now: number) => PEOPLE.filter(({ id }) => joins.get(id)!.at <= now),
    cameraOf: (id: string, now: number): Camera => {
      const { at, from } = joins.get(id)!;
      const found = at - READ_SECONDS;
      return {
        away: 1 - eased(found - SLIDE_SECONDS, SLIDE_SECONDS, now),
        from,
        found: now >= found,
        joined: eased(at, OPEN_SECONDS, now),
      };
    },
    /** How much of the front's code is showing. */
    codeAt: (now: number) =>
      eased(opens, FADE_SECONDS, now) * (1 - eased(closes, FADE_SECONDS, now)),
    /** The front's code in its `box`, `showing` from 0 to 1. */
    drawCode: (ctx: CanvasRenderingContext2D, { left, top, size }: QrBox, showing: number) => {
      if (showing > 0) {
        ctx.save();
        ctx.globalAlpha = showing;
        ctx.translate(left + size / 2, top + size / 2);
        drawQr(ctx, size * (0.8 + 0.2 * showing));
        ctx.restore();
      }
    },
    /** A phone's screen as it joins: its camera, which gives way to the app. */
    drawPhone: (ctx: CanvasRenderingContext2D, camera: Camera, drawApp: () => void) => {
      const scale = ctx.canvas.width / PHONE_WIDTH;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      if (camera.joined < 1) {
        drawCamera(ctx, camera);
      }
      if (camera.joined > 0) {
        ctx.globalAlpha = camera.joined;
        drawApp();
        ctx.globalAlpha = 1;
      }
    },
  };
}

const PRESS_SECONDS = 0.16;

/** Everyone tapping the button on an app's start screen, by `random`, once they've joined and read what it says. */
export function starting(joinedAt: (id: string) => number, random: () => number) {
  const taps = new Map(
    PEOPLE.map(({ id }) => [id, joinedAt(id) + (id === ME ? 1.1 : 0.7 + random() * 0.6)]),
  );
  const tappedAt = (id: string) => taps.get(id)!;
  return {
    tappedAt,
    startedBy: (id: string, now: number) => now >= tappedAt(id),
    pressedBy: (id: string, now: number) => now >= tappedAt(id) - PRESS_SECONDS,
  };
}
