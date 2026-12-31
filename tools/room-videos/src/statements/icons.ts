import { createElement } from "react";
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

/** Draws a picture from its top left, `size` across. */
type Picture = (ctx: CanvasRenderingContext2D, x: number, y: number, size: number) => void;

/** Large enough for the viewer's own phone, up close. */
const SIDE = 480;

/** One of the app's own icons, an SVG as large as it can be, in `colour`, once it's loaded. */
export async function pictureOf(icon: ReactElement, colour: string): Promise<Picture> {
  const frame = { xmlns: "http://www.w3.org/2000/svg", width: SIDE, height: SIDE, color: colour };
  const svg = createElement("svg", frame, icon);
  const image = new Image();
  image.src = `data:image/svg+xml,${encodeURIComponent(renderToStaticMarkup(svg))}`;
  await image.decode();
  // Kept as pixels, as drawing the vectors on 30 phones every frame is slow.
  const canvas = new OffscreenCanvas(SIDE, SIDE);
  canvas.getContext("2d")!.drawImage(image, 0, 0);
  return (ctx, x, y, size) => {
    ctx.save();
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(canvas, x, y, size, size);
    ctx.restore();
  };
}
