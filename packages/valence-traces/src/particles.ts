import type { ParticleSettings } from "./settings.ts";

/** Closer than this, particles push apart whatever their groups. */
const P_R_MIN = 12;
const P_DT = 0.5;
const P_G = 1.1;
/** The centre's reach; beyond it, the boundary pushes particles back. */
const P_S_RMAX = 175;
const P_S_BWIDTH = 400;
const P_S_BG = 20;

/** The force on particle i towards j, `r` apart, `fall` of the way in from the edge of their reach. */
type PairForce = (i: number, j: number, r: number, fall: number) => number;

/**
 * Closer than P_R_MIN, particles push apart whatever their groups. Further, with `affinity` over the first m particles,
 * the force on i towards j runs from `separation` at 0 to `cohesion` at 1; otherwise, it's `cohesion` within a group
 * and `separation` between groups.
 */
function pairForce(
  groupOf: Int32Array,
  affinity: Float32Array | undefined,
  ps: ParticleSettings,
): PairForce {
  const m = affinity ? Math.floor(Math.sqrt(affinity.length)) : 0;
  const span = ps.cohesion - ps.separation;
  return (i, j, r, fall) => {
    if (r < P_R_MIN) {
      return r / P_R_MIN - 1;
    }
    if (affinity && i < m && j < m) {
      return (ps.separation + span * affinity[i * m + j]) * fall;
    }
    return (groupOf[i] === groupOf[j] ? ps.cohesion : ps.separation) * fall;
  };
}

/**
 * The particle geometry's simulation, as v4.0's (the prototype's defaults), in the authoring space's units:
 * positions and velocities pushed by group forces, or by an affinity, and held in by a boundary round the origin,
 * and trails recorded as they move.
 *
 * Particle trails can't be read off the ring, so they're recorded, on the same grid of samples as chord trails: a
 * ring of `trailLength` samples (x, y, valence) per particle, and each sample's grid point.
 */
export class Particles {
  n = 0;
  x = new Float32Array(0);
  y = new Float32Array(0);
  /** Where each particle was before the last step, to draw it partway from there towards where it is now. */
  prevX = new Float32Array(0);
  prevY = new Float32Array(0);
  private vx = new Float32Array(0);
  private vy = new Float32Array(0);
  private ax = new Float32Array(0);
  private ay = new Float32Array(0);
  /** Recorded trail samples: (x, y, valence) for each particle and ring slot. */
  history = new Float32Array(0);
  /** Each ring slot's grid point. */
  readonly grid: Float64Array;
  /** The ring slot the next sample goes in. */
  head = 0;
  /** Samples recorded, oldest first ending just before `head`. */
  count = 0;
  private lastGrid = Number.NEGATIVE_INFINITY;
  private step = 0;
  private readonly trailLength: number;

  constructor(trailLength: number) {
    this.trailLength = trailLength;
    this.grid = new Float64Array(trailLength);
  }

  /**
   * Keeps each particle that's still drawn where it was, moving as it was, trail and all: `from[i]` is new particle
   * i's old index, or −1 for one joining, which starts at the centre.
   */
  carryOver(from: ReadonlyArray<number>) {
    const old = {
      x: this.x,
      y: this.y,
      prevX: this.prevX,
      prevY: this.prevY,
      vx: this.vx,
      vy: this.vy,
      history: this.history,
    };
    const n = from.length;
    const L = this.trailLength;
    this.n = n;
    [this.x, this.y, this.prevX, this.prevY, this.vx, this.vy, this.ax, this.ay] = Array.from(
      { length: 8 },
      () => new Float32Array(n),
    );
    this.history = new Float32Array(n * L * 3);
    for (let i = 0; i < n; i++) {
      const j = from[i];
      if (j >= 0) {
        this.x[i] = old.x[j];
        this.y[i] = old.y[j];
        this.prevX[i] = old.prevX[j];
        this.prevY[i] = old.prevY[j];
        this.vx[i] = old.vx[j];
        this.vy[i] = old.vy[j];
        this.history.set(old.history.subarray(j * L * 3, (j + 1) * L * 3), i * L * 3);
      } else {
        this.x[i] = this.prevX[i] = (Math.random() - 0.5) * 2;
        this.y[i] = this.prevY[i] = (Math.random() - 0.5) * 2;
        for (let k = 0; k < L; k++) {
          this.history.set([this.x[i], this.y[i], Number.NaN], (i * L + k) * 3);
        }
      }
    }
  }

  clearTrails() {
    this.count = 0;
    this.lastGrid = Number.NEGATIVE_INFINITY;
  }

  /**
   * Scatters particles in a disc (`spread` scales it, as it does the boundary's reach), or starts them where the
   * cursors are: `cursors` holds (x, y, z) per particle, and one at the origin is scattered.
   */
  seed(scatter: boolean, spread: number, cursors: Float32Array) {
    for (let i = 0; i < this.n; i++) {
      const cx = cursors[i * 3];
      const cy = cursors[i * 3 + 1];
      if (!scatter && (cx !== 0 || cy !== 0)) {
        this.x[i] = cx;
        this.y[i] = cy;
      } else {
        const a = Math.random() * Math.PI * 2;
        const r = Math.random() * P_S_RMAX * spread * 0.55;
        this.x[i] = Math.cos(a) * r;
        this.y[i] = Math.sin(a) * r;
      }
      this.vx[i] = 0;
      this.vy[i] = 0;
    }
    this.prevX.set(this.x);
    this.prevY.set(this.y);
    this.clearTrails();
  }

  /**
   * One step of the simulation, with each particle's group. With `affinity` (m × m over the first m particles,
   * `[i * m + j]` how much i counts j as a neighbour), it sets those pairs' forces instead of groups: the force on i
   * towards j runs from `separation` at 0 to `cohesion` at 1, and needn't match j's towards i.
   */
  advance(groupOf: Int32Array, affinity: Float32Array | undefined, ps: ParticleSettings) {
    this.prevX.set(this.x);
    this.prevY.set(this.y);
    this.ax.fill(0);
    this.ay.fill(0);
    const force = pairForce(groupOf, affinity, ps);
    for (let i = 0; i < this.n; i++) {
      for (let j = i + 1; j < this.n; j++) {
        this.pull(i, j, force, ps.radius);
      }
    }
    this.boundary(ps.spread);
    const { n, x: px, y: py, vx, vy, ax, ay } = this;
    for (let i = 0; i < n; i++) {
      vx[i] = (vx[i] + ax[i] * P_DT) * ps.damping;
      vy[i] = (vy[i] + ay[i] * P_DT) * ps.damping;
      px[i] += vx[i] * P_DT;
      py[i] += vy[i] * P_DT;
    }
  }

  /** The forces between particles i and j, within `rMax` of each other, each way. */
  private pull(i: number, j: number, force: PairForce, rMax: number) {
    const dx = this.x[j] - this.x[i];
    const dy = this.y[j] - this.y[i];
    const r2 = dx * dx + dy * dy;
    if (r2 < 0.01 || r2 > rMax * rMax) {
      return;
    }
    const r = Math.sqrt(r2);
    const fall = 1 - r / rMax;
    const invI = (force(i, j, r, fall) * P_G) / r;
    const invJ = (force(j, i, r, fall) * P_G) / r;
    this.ax[i] += dx * invI;
    this.ay[i] += dy * invI;
    this.ax[j] -= dx * invJ;
    this.ay[j] -= dy * invJ;
  }

  /** Past the centre's reach (which `spread` scales), the boundary pushes particles back. */
  private boundary(spread: number) {
    const { n, x: px, y: py, ax, ay } = this;
    const sRMax = P_S_RMAX * spread;
    for (let i = 0; i < n; i++) {
      const r = Math.hypot(px[i], py[i]);
      if (r <= sRMax || r > sRMax + P_S_BWIDTH) {
        continue;
      }
      const inv = (((r - sRMax) / P_S_BWIDTH) * P_S_BG) / r;
      ax[i] -= px[i] * inv;
      ay[i] -= py[i] * inv;
    }
  }

  /** Where particle i is drawn, `t` of the way from before the last step (0) to after it (1), into `out`. */
  shownAt(i: number, t: number, out: Array<number>) {
    out[0] = this.prevX[i] + (this.x[i] - this.prevX[i]) * t;
    out[1] = this.prevY[i] + (this.y[i] - this.prevY[i]) * t;
  }

  /**
   * Records a trail sample when `at` reaches the next grid point (every `step` samples), of where particles are drawn
   * (`t` as for `shownAt`) and each one's valence (NaN for none, a gap in its trail).
   */
  record(at: number, step: number, valence: Float32Array, t: number) {
    if (step !== this.step) {
      this.step = step;
      this.clearTrails();
    }
    if (step <= 0) {
      return;
    }
    const grid = Math.floor(at / step);
    if (grid < this.lastGrid) {
      this.clearTrails();
    }
    if (grid === this.lastGrid) {
      return;
    }
    this.lastGrid = grid;
    const L = this.trailLength;
    for (let i = 0; i < this.n; i++) {
      const o = (i * L + this.head) * 3;
      this.history[o] = this.prevX[i] + (this.x[i] - this.prevX[i]) * t;
      this.history[o + 1] = this.prevY[i] + (this.y[i] - this.prevY[i]) * t;
      this.history[o + 2] = valence[i];
    }
    this.grid[this.head] = grid;
    this.head = (this.head + 1) % L;
    this.count = Math.min(this.count + 1, L - 1);
    while (this.count > 0 && at / step - this.grid[this.slot(0)] > L - 1) {
      this.count--;
    }
  }

  /** The ring slot of the k-th recorded sample, oldest first. */
  slot(k: number) {
    return (this.head - this.count + k + this.trailLength) % this.trailLength;
  }
}
