import { useEffect, useRef } from "react";
import type { RefObject } from "react";
import { receive, REPLAY_DELAY_MS, replayAt } from "../../front/replay.ts";
import type { Sample } from "../../front/replay.ts";
import type { BarLook } from "../../front/phoneBar.ts";
import { valenceColor } from "../../remote/lib/valenceColor.ts";

/** A bar's elements: its track, and the fills either side of the centre line. */
export interface BarElements {
  track: RefObject<HTMLDivElement | null>;
  negative: RefObject<HTMLDivElement | null>;
  positive: RefObject<HTMLDivElement | null>;
}

interface Bar {
  elements: BarElements;
  samples: Array<Sample>;
  color: string | null;
  /** What it last drew, to skip writing the same again. */
  drawn: { v: number; color: string } | null;
}

/** Every bar on the page, all drawn by one animation frame loop while any is still moving. */
const bars = new Set<Bar>();
let frame: number | null = null;

function delay(): number {
  return matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : REPLAY_DELAY_MS;
}

/** Sets a bar's fills to reach `v` either side of the centre, in `color`, and its track to that colour, faint. */
function paint({ track, negative, positive }: BarElements, v: number, color: string) {
  if (track.current) {
    track.current.style.backgroundColor = `color-mix(in srgb, ${color} 35%, transparent)`;
  }
  for (const [fill, reach] of [
    [negative.current, -v],
    [positive.current, v],
  ] as const) {
    if (fill) {
      fill.style.width = `${Math.max(reach, 0) * 50}%`;
      fill.style.backgroundColor = color;
    }
  }
}

/** Draws `bar` where its samples put it at `now − lag`; whether it has samples still to reach. */
function draw(bar: Bar, now: number, lag: number): boolean {
  const at = now - lag;
  // Drop samples it's past, keeping the one it glides from.
  while (bar.samples.length > 2 && bar.samples[1].at <= at) {
    bar.samples.shift();
  }
  const v = replayAt(bar.samples, at);
  const color = bar.color ?? valenceColor(v);
  if (bar.drawn?.v !== v || bar.drawn.color !== color) {
    bar.drawn = { color, v };
    paint(bar.elements, v, color);
  }
  return (bar.samples.at(-1)?.at ?? 0) > at;
}

function tick(now: number) {
  const lag = delay();
  let moving = false;
  for (const bar of bars) {
    moving = draw(bar, now, lag) || moving;
  }
  frame = moving ? requestAnimationFrame(tick) : null;
}

function wake() {
  frame ??= requestAnimationFrame(tick);
}

/**
 * Draws a phone's bar a beat behind the valences it receives, gliding in a straight line between
 * them (see `replayAt`) so it moves every frame rather than in a step per sample. Fills the
 * elements' widths and colours directly, not through React. With no valence it stays where it's
 * drawn. With reduced motion, at the latest valence.
 */
export function useReplayBar(look: BarLook): BarElements {
  const track = useRef<HTMLDivElement>(null);
  const negative = useRef<HTMLDivElement>(null);
  const positive = useRef<HTMLDivElement>(null);
  const bar = useRef<Bar | null>(null);

  useEffect(() => {
    const mine: Bar = {
      color: null,
      drawn: null,
      elements: { negative, positive, track },
      samples: [],
    };
    bar.current = mine;
    bars.add(mine);
    return () => {
      bars.delete(mine);
      bar.current = null;
      if (bars.size === 0 && frame !== null) {
        cancelAnimationFrame(frame);
        frame = null;
      }
    };
  }, []);

  useEffect(() => {
    const mine = bar.current;
    if (!mine) {
      return;
    }
    const now = performance.now();
    const lag = delay();
    mine.color = look.color;
    if (look.to === null) {
      // Stays where it's drawn now.
      mine.samples = [{ at: now, v: replayAt(mine.samples, now - lag) }];
    } else {
      mine.samples = receive(mine.samples, now, look.to, lag);
    }
    draw(mine, now, lag);
    wake();
  }, [look.to, look.color]);

  return { negative, positive, track };
}
