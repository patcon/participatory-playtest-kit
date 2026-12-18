import { useRef } from "react";
import type { RefObject } from "react";
import { useAnimationFrame } from "../hooks/effects/useAnimationFrame.ts";
import { drawWorld } from "./drawWorld.ts";
import { diffItems } from "./particleEvents.ts";
import type { ParticleItem } from "./particleEvents.ts";
import { apply, createWorld, step } from "./particleWorld.ts";
import type { Bounds, World } from "./particleWorld.ts";

function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function boundsOf(canvas: HTMLCanvasElement): Bounds {
  return { height: canvas.clientHeight, width: canvas.clientWidth };
}

/** Sizes the canvas's pixels to its box at this screen's density, and draws in CSS pixels. */
function fit(canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D, bounds: Bounds) {
  const scale = window.devicePixelRatio;
  const width = Math.round(bounds.width * scale);
  const height = Math.round(bounds.height * scale);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
}

/**
 * Draws `items` on `canvas` as particles, frame by frame, for as long as the calling component is
 * mounted. Each frame first turns any new list of items into arrivals, pulses and departures. The colour is
 * the canvas's own CSS `color`, read every frame, so it follows the light/dark mode.
 */
export function useParticleWorld(
  canvas: RefObject<HTMLCanvasElement | null>,
  items: ReadonlyArray<ParticleItem>,
) {
  const world = useRef<World>(createWorld());
  const drawn = useRef<ReadonlyArray<ParticleItem> | null>(null);

  useAnimationFrame((seconds) => {
    const element = canvas.current;
    const ctx = element?.getContext("2d");
    if (!element || !ctx) {
      return;
    }
    const bounds = boundsOf(element);
    const reducedMotion = prefersReducedMotion();
    if (drawn.current !== items) {
      for (const event of diffItems(drawn.current, items)) {
        world.current = apply(world.current, event, bounds, Math.random, reducedMotion);
      }
      drawn.current = items;
    }
    world.current = step(world.current, seconds, bounds, reducedMotion);
    fit(element, ctx, bounds);
    drawWorld(ctx, world.current, getComputedStyle(element).color, reducedMotion);
  });
}
