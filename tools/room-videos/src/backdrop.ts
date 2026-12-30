import {
  AdditiveBlending,
  CanvasTexture,
  Color,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
} from "three";

/** What a projector throws where the picture's black: it can't throw less than its lamp leaks. */
const LEAK = 0x12_14_1a;
/** The screen's black border, which sets it off from the curtain. */
const BORDER = 0.07;

/** The curtain behind the screen, in the room's units, and how finely it's painted. */
const CURTAIN = { width: 26, height: 15, pixels: 48 };
/** How far from the screen its light fades to about a third. */
const FADES = 1.5;
/** And how far the glow right behind its edges does. */
const RIM = 0.22;
/** How much light the curtain catches whatever's on, and how much of the picture's own. */
const ALWAYS = new Color(0x2a_30_44);
const CAUGHT = 0.6;

const smooth = (part: number) => part * part * (3 - 2 * part);

/** How lit a fold of the curtain is at `x` across it: folds of uneven widths, from their hollows, 0, to their crests, 1. */
function foldAt(x: number): number {
  const uneven = x * 9 + 1.3 * Math.sin(x * 1.7) + 0.8 * Math.sin(x * 4.1 + 1);
  return smooth(0.5 + 0.5 * Math.sin(uneven));
}

/** The curtain as a screen this big lights it: brightest beside the screen, and dark by the room's edges. */
function paintCurtain(width: number, height: number): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = CURTAIN.width * CURTAIN.pixels;
  canvas.height = CURTAIN.height * CURTAIN.pixels;
  const ctx = canvas.getContext("2d")!;
  const image = ctx.createImageData(canvas.width, canvas.height);
  const folds = Array.from({ length: canvas.width }, (_, i) => foldAt(i / CURTAIN.pixels));
  for (let row = 0; row < canvas.height; row++) {
    const y = Math.abs(row / CURTAIN.pixels - CURTAIN.height / 2) - height / 2;
    for (let column = 0; column < canvas.width; column++) {
      const x = Math.abs(column / CURTAIN.pixels - CURTAIN.width / 2) - width / 2;
      const away = Math.hypot(Math.max(0, x), Math.max(0, y));
      const wash = Math.exp(-away / FADES) * (0.35 + 0.65 * folds[column]);
      const lit = Math.min(1, 0.55 * wash + 0.85 * Math.exp(-away / RIM));
      const at = (row * canvas.width + column) * 4;
      image.data.set([255 * lit, 255 * lit, 255 * lit, 255], at);
    }
  }
  ctx.putImageData(image, 0, 0);
  return new CanvasTexture(canvas);
}

/**
 * What makes the front a projector's screen, `width` by `height` around its own middle: its lifted
 * blacks, its border, and a curtain behind it that catches the light of what's on `front`.
 */
export function createBackdrop(front: HTMLCanvasElement, width: number, height: number) {
  const group = new Group();
  // Dithered, as it's too dark to fade smoothly in whole steps.
  const cloth = new MeshBasicMaterial({ map: paintCurtain(width, height), dithering: true });
  const curtain = new Mesh(new PlaneGeometry(CURTAIN.width, CURTAIN.height), cloth);
  curtain.position.z = -0.2;
  curtain.renderOrder = -6;
  const border = new Mesh(
    new PlaneGeometry(width + 2 * BORDER, height + 2 * BORDER),
    new MeshBasicMaterial({ color: 0 }),
  );
  border.position.z = -0.02;
  border.renderOrder = -4;
  const leak = new Mesh(
    new PlaneGeometry(width, height),
    new MeshBasicMaterial({ color: LEAK, blending: AdditiveBlending, depthWrite: false }),
  );
  leak.position.z = 0.02;
  leak.renderOrder = -2;
  group.add(curtain, border, leak);

  // Shrunk to a few pixels, whose mean is near enough the picture's.
  const small = document.createElement("canvas");
  small.width = 16;
  small.height = 9;
  const ctx = small.getContext("2d", { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = "high";
  const pixels = small.width * small.height;
  return {
    group,
    /** Lights the curtain by what's on the front now. */
    light: () => {
      ctx.drawImage(front, 0, 0, small.width, small.height);
      const { data } = ctx.getImageData(0, 0, small.width, small.height);
      const mean = [0, 0, 0];
      for (let i = 0; i < data.length; i += 4) {
        for (const channel of [0, 1, 2]) {
          mean[channel] += data[i + channel] / 255 / pixels;
        }
      }
      const [r, g, b] = mean.map((channel) => channel * CAUGHT);
      cloth.color.setRGB(ALWAYS.r + r, ALWAYS.g + g, ALWAYS.b + b);
    },
  };
}
