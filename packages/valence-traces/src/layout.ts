/**
 * Where each chord's root and tip go, in the original's 480×480 authoring space, for the four chord geometries,
 * blended in morph phases. Moved from v4.0's `ChordViz.tsx` (itself the reaction canvas's) unchanged.
 */

export const CENTER = 240;
export const R = 180;
export const R_MID = 90;

export function ease(t: number): number {
  return t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
}

export function clamp01(t: number): number {
  return Math.min(1, Math.max(0, t));
}

/** How far each chord geometry has come in: radial (`p1`, `p2`), parallel (`pp1`, `pp2`) and linear (`lp1`, `lp2`). */
export interface Morph {
  p1: number;
  p2: number;
  pp1: number;
  pp2: number;
  lp1: number;
  lp2: number;
}

export function getPhases(mt: number, toRadial: boolean) {
  if (toRadial) {
    return { p1: ease(clamp01(mt * 2)), p2: ease(clamp01((mt - 0.5) * 2)) };
  }
  const rev = 1 - mt;
  return { p2: 1 - ease(clamp01(rev * 2)), p1: 1 - ease(clamp01((rev - 0.5) * 2)) };
}

/** Chord `i` of `n` at valence `v`, into `out` as [rootX, rootY, tipX, tipY]. */
export function chordPoints(i: number, n: number, v: number, m: Morph, out: Float64Array): void {
  const tilt = (Math.PI / n) * 0.5;
  const absV = Math.abs(v);
  const dAx = (i / n) * Math.PI + tilt;
  const dTA = v >= 0 ? dAx + Math.PI : dAx;
  const dTX = CENTER + Math.cos(dTA) * R * absV;
  const dTY = CENTER + Math.sin(dTA) * R * absV;
  const rSA = (i / n) * 2 * Math.PI + tilt - Math.PI / 2;
  let sd = rSA - dAx;
  while (sd > Math.PI) {
    sd -= 2 * Math.PI;
  }
  while (sd < -Math.PI) {
    sd += 2 * Math.PI;
  }
  const sa = dAx + sd * m.p2;
  const sc = Math.cos(sa);
  const ss = Math.sin(sa);
  const rRX = CENTER + sc * R_MID;
  const rRY = CENTER + ss * R_MID;
  const rTR = R_MID * (1 - v);
  let rootX = CENTER + (rRX - CENTER) * m.p1;
  let rootY = CENTER + (rRY - CENTER) * m.p1;
  let tipX = dTX + (CENTER + sc * rTR - dTX) * m.p1;
  let tipY = dTY + (CENTER + ss * rTR - dTY) * m.p1;
  if (m.pp1 > 0 || m.pp2 > 0) {
    const pX = n > 1 ? CENTER + ((i - (n - 1) / 2) / (n - 1)) * 2 * R : CENTER;
    rootX += (pX - rootX) * m.pp1;
    rootY += (CENTER - rootY) * m.pp1;
    tipX += (pX - tipX) * m.pp2;
    tipY += (CENTER - R * v - tipY) * m.pp2;
  }
  if (m.lp1 > 0 || m.lp2 > 0) {
    rootX += (CENTER - rootX) * m.lp1;
    rootY += (CENTER - rootY) * m.lp1;
    tipX += (CENTER - tipX) * m.lp2;
    tipY += (CENTER - R * v - tipY) * m.lp2;
  }
  out[0] = rootX;
  out[1] = rootY;
  out[2] = tipX;
  out[3] = tipY;
}

export type ChordGeo = "radial" | "diametric" | "linear" | "parallel";

/** Each chord geometry's place on the morph's scale, which runs from parallel (−2) through linear and diametric to radial (1). */
export const GEO_TARGET: Record<ChordGeo, number> = {
  radial: 1,
  diametric: 0,
  linear: -1,
  parallel: -2,
};

/** The morph's phases at `morphT` on its way to `chordGeo`, into `morph`. */
export function morphAt(morphT: number, chordGeo: ChordGeo, morph: Morph): void {
  if (morphT >= 0) {
    Object.assign(morph, getPhases(morphT, chordGeo === "radial"), {
      pp1: 0,
      pp2: 0,
      lp1: 0,
      lp2: 0,
    });
  } else if (morphT >= -1) {
    const le = ease(-morphT);
    Object.assign(morph, { p1: 0, p2: 0, pp1: 0, pp2: 0, lp1: le, lp2: le });
  } else {
    const le = ease(2 + morphT);
    Object.assign(morph, { p1: 0, p2: 0, pp1: 1, pp2: 1, lp1: le, lp2: le });
  }
}
