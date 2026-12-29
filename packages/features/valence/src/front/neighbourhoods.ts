/*
 * Ported from "Valence neighbourhoods", whose force model follows Jeffrey Ventrella's Clusters
 * (https://github.com/amugoodbad229/Clusters, GPL-3.0), and which is GPL-3.0 itself.
 */

import type { Tuning } from "../tuning.ts";
import type { Shown } from "./fade.ts";

/** One phone's dot: where it is, how it's moving, and its valence with how fast that's changing. */
export interface Body {
  x: number;
  y: number;
  vx: number;
  vy: number;
  v: number;
  /** dv/dt, smoothed over `TAU`. */
  dv: number;
  /** The colour it's drawn in, once it has been: it fades to its phone's. */
  shown?: Shown;
}

/** Every phone's dot, by pid. */
export type World = Map<string, Body>;

const TAU = 0.3;

/** A dot's radius on a screen this size, in px. */
export const dotRadius = (width: number, height: number) =>
  Math.max(4, Math.min(width, height) / 90);

/** How far a dot's glow reaches at most, in dot radii. */
export const GLOW = 4.3;

/** How much a dot is moving in valence now, from −1 (falling fast) to +1 (rising fast). */
export const motion = (body: Body, { gain }: Tuning) => Math.tanh(gain * body.dv);

/** The edge weight to someone at rank share `q`: +1 pulls (most similar), −1 pushes (most different). */
export function weightOf(q: number, { attract, repel }: Tuning): number {
  const full = Math.max(attract + 0.005, repel);
  if (q <= attract) {
    return 1;
  }
  if (q >= full) {
    return -1;
  }
  const t = (q - attract) / (full - attract);
  return 1 - 2 * t * t * (3 - 2 * t);
}

/** Sets everyone else's weight for `body` in `weight`: they're ranked by valence distance, walking outward from it in `sorted`, everyone by valence. */
function weighOthers(
  body: Body,
  sorted: ReadonlyArray<Body>,
  tuning: Tuning,
  weight: Map<Body, number>,
): void {
  const n = sorted.length;
  const at = sorted.indexOf(body);
  let l = at - 1;
  let r = at + 1;
  for (let rank = 0; l >= 0 || r < n; rank++) {
    const other =
      l < 0 || (r < n && sorted[r].v - body.v < body.v - sorted[l].v) ? sorted[r++] : sorted[l--];
    weight.set(other, weightOf(rank / Math.max(1, n - 2), tuning));
  }
}

/**
 * Advances `world` one frame on a `width` × `height` screen: phones gone from `phones` leave, new ones
 * land near the centre, and every one with a valence is tied to every other, pulled towards those
 * whose valence is nearest now and pushed from the furthest, plus a kick apart while two valences
 * move apart. A phone with no valence keeps its place, while that's on the screen, and takes no part.
 */
export function step(
  world: World,
  phones: ReadonlyArray<{ id: string; v: number | null }>,
  dt: number,
  width: number,
  height: number,
  tuning: Tuning,
  random: () => number = Math.random,
): void {
  const ids = new Set(phones.map((phone) => phone.id));
  const edge = dotRadius(width, height);
  for (const id of world.keys()) {
    if (!ids.has(id)) {
      world.delete(id);
    }
  }
  const side = Math.min(width, height);
  for (const { id, v } of phones) {
    let body = world.get(id);
    if (!body) {
      const a = random() * Math.PI * 2;
      const r = Math.sqrt(random()) * side * 0.3;
      body = {
        x: width / 2 + Math.cos(a) * r,
        y: height / 2 + Math.sin(a) * r,
        vx: 0,
        vy: 0,
        v: v ?? 0,
        dv: 0,
      };
      world.set(id, body);
    }
    if (v !== null && dt > 0) {
      body.dv += ((v - body.v) / dt - body.dv) * (1 - Math.exp(-dt / TAU));
      body.v = v;
    } else {
      body.dv *= Math.exp(-dt / TAU);
      body.x = Math.max(edge, Math.min(width - edge, body.x));
      body.y = Math.max(edge, Math.min(height - edge, body.y));
    }
  }

  const live = phones.flatMap(({ id, v }) => (v === null ? [] : [world.get(id)!]));
  const n = live.length;
  // Distances scale with the screen: a 700 px screen moves as the sketch did.
  const scale = side / 700;
  const rest = side * tuning.rest;
  const collide = dotRadius(width, height) * tuning.collide;
  const sorted = [...live].sort((a, b) => a.v - b.v);
  const weight = new Map<Body, number>();
  const force = live.map((body) => {
    weighOthers(body, sorted, tuning, weight);
    let ax = 0,
      ay = 0,
      na = 0,
      rx = 0,
      ry = 0,
      nr = 0,
      cx = 0,
      cy = 0,
      kx = 0,
      ky = 0;
    for (const other of live) {
      if (other === body) {
        continue;
      }
      let dx = other.x - body.x;
      let dy = other.y - body.y;
      let d = Math.hypot(dx, dy);
      if (d < 0.01) {
        dx = random() - 0.5;
        dy = random() - 0.5;
        d = 0.5;
      }
      const ux = dx / d,
        uy = dy / d,
        w = weight.get(other)!,
        gap = body.v - other.v;
      if (d < collide) {
        const c = (1 - d / collide) * tuning.collideForce;
        cx -= ux * c;
        cy -= uy * c;
      }
      if (w > 0) {
        const f = w * Math.max(-1, Math.min(1.5, (d - rest) / rest));
        ax += ux * f;
        ay += uy * f;
        na += w;
      } else if (w < 0) {
        const f = (w * Math.min(1, Math.abs(gap) / tuning.minDiff) * rest) / (d + rest);
        rx += ux * f;
        ry += uy * f;
        nr -= w;
      }
      const apart = (gap >= 0 ? 1 : -1) * (body.dv - other.dv);
      if (apart > 0) {
        const f = (-Math.tanh(tuning.gain * apart) * rest) / (d + rest);
        kx += ux * f;
        ky += uy * f;
      }
    }
    const fx =
      (tuning.kAttract * ax) / Math.max(na, 1) +
      (tuning.kRepel * rx) / Math.max(nr, 1) +
      (tuning.kick * kx) / Math.max(n - 1, 1);
    const fy =
      (tuning.kAttract * ay) / Math.max(na, 1) +
      (tuning.kRepel * ry) / Math.max(nr, 1) +
      (tuning.kick * ky) / Math.max(n - 1, 1);
    return { x: cx + fx * scale, y: cy + fy * scale };
  });

  const keep = 1 - tuning.friction;
  const pull = tuning.centre / (side / 2);
  live.forEach((body, i) => {
    const jitter = tuning.jitter * Math.abs(motion(body, tuning)) * scale;
    body.vx =
      (body.vx + force[i].x + (width / 2 - body.x) * pull + (random() - 0.5) * jitter) * keep;
    body.vy =
      (body.vy + force[i].y + (height / 2 - body.y) * pull + (random() - 0.5) * jitter) * keep;
    body.x += body.vx;
    body.y += body.vy;
    // Bounce off the screen's edges.
    if (body.x < edge || body.x > width - edge) {
      body.vx = body.x < edge ? Math.abs(body.vx) : -Math.abs(body.vx);
      body.x = Math.max(edge, Math.min(width - edge, body.x));
    }
    if (body.y < edge || body.y > height - edge) {
      body.vy = body.y < edge ? Math.abs(body.vy) : -Math.abs(body.vy);
      body.y = Math.max(edge, Math.min(height - edge, body.y));
    }
  });
}
