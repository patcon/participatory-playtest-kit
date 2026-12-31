import { Volume2Icon } from "lucide-react";
import { createElement } from "react";
import { DEFAULT_QR_PLACEMENT, boxOf } from "@workspace/ui/lib/floating-qr";
import { DEFAULT_NEIGHBOURHOODS } from "@workspace/valence/display";
import { phoneSummary } from "@workspace/valence/phones";
import { drawDots, stepDots } from "../../../../packages/features/valence/src/front/dots.ts";
import type { Dots } from "../../../../packages/features/valence/src/front/dots.ts";
import { formatValence } from "../../../../packages/features/valence/src/remote/lib/valenceColor.ts";
import { seeded } from "../audience.ts";
import {
  BACKGROUND,
  FONT,
  FOREGROUND,
  MUTED_FOREGROUND,
  drawFrontHeader,
  drawTile,
} from "../chrome.ts";
import { FRONT_SCALE, STAGE } from "../stage.ts";
import { pictureOf } from "./icons.ts";
import { JOINING, STATEMENTS, TICKS, TICKS_PER_SECOND, rowsAt, statementAt } from "./story.ts";
import type { Moment } from "./story.ts";
import { AREA, HEADER, drawCountdown, drawStatement, layOut } from "./words.ts";

const qr = boxOf(DEFAULT_QR_PLACEMENT, AREA);
const CODE = { ...qr, top: qr.top + HEADER };

const WORDS = new Map(STATEMENTS.map(({ text }) => [text, layOut(text)]));
const SCREEN = { ...AREA, display: DEFAULT_NEIGHBOURHOODS, dark: true };

/** Where the app's own dots are at each tick, and what colour. */
function runDots(): ReadonlyArray<Dots> {
  const random = seeded(17);
  const dots: Dots = { world: new Map(), top: 0 };
  return Array.from({ length: TICKS }, (_, tick) => {
    const statement = statementAt(tick / TICKS_PER_SECOND);
    const clearTop = statement ? WORDS.get(statement.text)!.height : 0;
    stepDots(dots, rowsAt(tick), 1 / TICKS_PER_SECOND, { ...SCREEN, clearTop }, random);
    return { top: dots.top, world: new Map([...dots.world].map(([id, dot]) => [id, { ...dot }])) };
  });
}
const DOTS = runDots();

const PADDING = 32;

/** How wide the app's digits and signs are, all alike so that a number keeps still, and its point, in their size. */
const TABULAR = { digit: 0.6484, point: 0.2686 };

/** `label` and a number, `size` across, ending at `right`. */
function drawNumber(
  ctx: CanvasRenderingContext2D,
  {
    label,
    number,
    size,
    right,
    y,
  }: Record<"label" | "number", string> & Record<"size" | "right" | "y", number>,
) {
  let x = right;
  ctx.textAlign = "center";
  for (const letter of number.split("").toReversed()) {
    const width = size * (letter === "." ? TABULAR.point : TABULAR.digit);
    ctx.fillText(letter, x - width / 2, y);
    x -= width;
  }
  ctx.textAlign = "right";
  ctx.fillText(label, x, y);
}

/** How many phones there are and their mean, over the axis's ends. */
function drawHeading(ctx: CanvasRenderingContext2D, { phones }: Moment) {
  const summary = phoneSummary(phones);
  const right = AREA.width - PADDING;
  ctx.textBaseline = "middle";
  ctx.font = `600 24px ${FONT}`;
  ctx.fillStyle = FOREGROUND;
  ctx.textAlign = "left";
  const count = summary.phones === 1 ? "1 phone" : `${summary.phones} phones`;
  ctx.fillText(count, PADDING, PADDING + 17);
  if (summary.mean !== null) {
    drawNumber(ctx, {
      label: "Mean ",
      number: formatValence(summary.mean),
      size: 24,
      right,
      y: PADDING + 17,
    });
  }
  ctx.font = `400 20px ${FONT}`;
  ctx.fillStyle = MUTED_FOREGROUND;
  ctx.textAlign = "left";
  ctx.fillText("−1", PADDING, PADDING + 63);
  ctx.textAlign = "right";
  ctx.fillText("+1", right, PADDING + 63);
}

const speaker = await pictureOf(createElement(Volume2Icon, { size: "100%" }), FOREGROUND);
const SOUND = { width: 98, height: 28 };

function drawSoundButton(ctx: CanvasRenderingContext2D) {
  const [x, y] = [AREA.width - PADDING - SOUND.width, AREA.height - PADDING - SOUND.height];
  drawTile(ctx, { x, y, ...SOUND, radius: 8 });
  speaker(ctx, x + 11, y + 7, 14);
  ctx.font = `500 12.8px ${FONT}`;
  ctx.fillStyle = FOREGROUND;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("Sound on", x + 29, y + SOUND.height / 2 + 0.5);
}

/** A CSS animation's part done at `now` of one that starts at `from`: near enough its `ease-out`, or its `ease`. */
const partOf = (from: number, seconds: number, now: number) =>
  1 - (1 - Math.max(0, Math.min(1, (now - from) / seconds))) ** 1.7;
const FLASH_SECONDS = 0.7;
const FADE_IN_SECONDS = 1;

/** The front screen: the dots below the statement they answer, and the countdown to its capture and its flash. */
export function drawFront(ctx: CanvasRenderingContext2D, moment: Moment, now: number) {
  const { statement, countdown, captured, tick, phones, code } = moment;
  ctx.save();
  ctx.scale(FRONT_SCALE, FRONT_SCALE);
  ctx.fillStyle = BACKGROUND;
  ctx.fillRect(0, 0, STAGE.width, STAGE.height);
  drawFrontHeader(ctx, code);
  ctx.save();
  ctx.translate(0, HEADER);
  ctx.beginPath();
  ctx.rect(0, 0, AREA.width, AREA.height);
  ctx.clip();
  drawDots(ctx, DOTS[tick], phones, SCREEN);
  drawHeading(ctx, moment);
  drawSoundButton(ctx);
  if (statement) {
    ctx.save();
    ctx.globalAlpha = statement.from === 0 ? 1 : partOf(statement.from, FADE_IN_SECONDS, now);
    drawStatement(ctx, WORDS.get(statement.text)!);
    ctx.restore();
  }
  if (countdown !== null) {
    drawCountdown(ctx, countdown);
  }
  if (captured !== undefined) {
    ctx.fillStyle = `rgb(255 255 255 / ${1 - partOf(captured, FLASH_SECONDS, now)})`;
    ctx.fillRect(0, 0, AREA.width, AREA.height);
  }
  ctx.restore();
  JOINING.drawCode(ctx, CODE, code);
  ctx.restore();
}
