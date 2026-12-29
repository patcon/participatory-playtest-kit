import { qrPath } from "@workspace/ui/lib/qr-path";

/** A real code: it opens the Seat Mapping demo, for whoever scans the video. */
const { d, size } = qrPath("https://kitchen-sink-demo.patcon.workers.dev/seat-map", 0);
const code = new Path2D(d);
/** Blank modules round the code, as on the app's tile. */
const QUIET_ZONE = 2;

/** The code on its light tile, `side` across, around the middle of what's being drawn on. */
export function drawQr(ctx: CanvasRenderingContext2D, side: number) {
  ctx.save();
  ctx.fillStyle = "#fafafa";
  ctx.beginPath();
  ctx.roundRect(-side / 2, -side / 2, side, side, side / 24);
  ctx.fill();
  const module = side / (size + 2 * QUIET_ZONE);
  ctx.scale(module, module);
  ctx.translate(-size / 2, -size / 2);
  ctx.fillStyle = "#0a0a0a";
  // oxlint-disable-next-line unicorn/no-array-fill-with-reference-type -- a canvas, not an array
  ctx.fill(code);
  ctx.restore();
}
