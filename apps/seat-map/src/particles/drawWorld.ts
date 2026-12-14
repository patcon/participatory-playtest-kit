import { RING_LIFE_S } from "./particleWorld.ts";
import type { Particle, Ring, World } from "./particleWorld.ts";

const DOT_RADIUS = 7;
/** How far a pulse's ring spreads beyond the dot before it's gone. */
const RING_SPREAD = 44;

function drawRing(ctx: CanvasRenderingContext2D, at: Particle, ring: Ring, reducedMotion: boolean) {
  const life = ring.age / RING_LIFE_S;
  ctx.beginPath();
  if (reducedMotion) {
    // A glow that fades where the dot is, rather than a ring going out.
    ctx.globalAlpha = (1 - life) * 0.35 * at.opacity;
    ctx.arc(at.x, at.y, DOT_RADIUS * 2.5, 0, 2 * Math.PI);
    ctx.fill();
    return;
  }
  ctx.globalAlpha = (1 - life) * 0.7 * at.opacity;
  ctx.lineWidth = 2.5 * (1 - life) + 0.5;
  ctx.arc(at.x, at.y, DOT_RADIUS + life * RING_SPREAD, 0, 2 * Math.PI);
  ctx.stroke();
}

/** The world on a canvas already scaled to CSS pixels: a dot per particle, and its pulses, in `color`. */
export function drawWorld(
  ctx: CanvasRenderingContext2D,
  world: World,
  color: string,
  reducedMotion: boolean,
) {
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  const byId = new Map(world.particles.map((p) => [p.id, p]));
  for (const ring of world.rings) {
    const at = byId.get(ring.id);
    if (at) {
      drawRing(ctx, at, ring, reducedMotion);
    }
  }
  for (const p of world.particles) {
    ctx.globalAlpha = p.opacity;
    ctx.beginPath();
    ctx.arc(p.x, p.y, DOT_RADIUS, 0, 2 * Math.PI);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}
