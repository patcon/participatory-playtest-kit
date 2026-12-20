import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  ColorManagement,
  DoubleSide,
  DynamicDrawUsage,
  LessDepth,
  Line,
  LineBasicMaterial,
  LineLoop,
  LineSegments,
  LinearSRGBColorSpace,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Points,
  PointsMaterial,
  SRGBColorSpace,
  Scene,
  Vector3,
  WebGLRenderer,
} from "three";
import type { PointsMaterialParameters } from "three";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import { LineSegments2 } from "three/examples/jsm/lines/LineSegments2.js";
import { LineSegmentsGeometry } from "three/examples/jsm/lines/LineSegmentsGeometry.js";
import { growth, reconcile } from "./cursors.ts";
import type { Cursor, RGB, ShownCursor } from "./cursors.ts";
import { CENTER, GEO_TARGET, R, R_MID, chordPoints, clamp01, ease, morphAt } from "./layout.ts";
import type { ChordGeo, Morph } from "./layout.ts";
import { CLICK_SLOP, Orbit } from "./orbit.ts";
import type { Offsets } from "./orbit.ts";
import { Particles } from "./particles.ts";
import { pickCursor } from "./picking.ts";
import { DEFAULT_STYLE } from "./settings.ts";
import type { ColorBy, GeoMode, TracesSettings } from "./settings.ts";
import { valenceAt } from "./traces.ts";
import type { Traces } from "./traces.ts";

/** A faint line between two cursors, drawn in the particle geometry. */
export interface Edge {
  from: string;
  to: string;
  /** 0 to 1: how strongly it's drawn. */
  weight: number;
  /** Without one, each end takes its cursor's colour. */
  color?: RGB;
}

/** What a frame works from, worked out once at its start. */
interface Frame {
  input: SceneInput;
  /** The ring's sample shown now, fractional. */
  at: number;
  /** Ring samples between trail samples. */
  step: number;
  /** How far back a trail reaches per trail sample. */
  zStep: number;
  inParticles: boolean;
  /** How far cursors are towards their particles, eased. */
  pb: number;
  showTrace: boolean;
  /** Valence 0's colour, where valence-coloured chords start. */
  zero: Array<number>;
}

export type Theme = "light" | "dark";

/** What the scene reads every frame. */
export interface SceneInput extends TracesSettings {
  traces: Traces;
  cursors: ReadonlyArray<Cursor>;
  /** A valence's colour, −1 to +1. */
  colorOf: (v: number) => RGB;
  /** How much each cursor counts each other as a neighbour (m × m, over `cursors` in order); without it, groups set the forces. */
  affinity?: Float32Array;
  edges?: ReadonlyArray<Edge>;
  focus?: string | null;
  /** Cursors ringed in a colour, swelling and shrinking: a phone touched, say. */
  highlights?: ReadonlyArray<{ id: string; color: RGB }>;
  /** Changes when particles should be scattered afresh. */
  particleReset?: unknown;
  /** Changes when the camera should ease back from wherever it was dragged or zoomed to. */
  cameraReset?: unknown;
  /** The page's mode, which the background, guides and focus ring follow; dark when not given. */
  theme?: Theme;
  /** The camera cuts to a new view and the chords to a new geometry, rather than sweeping and morphing; trails still move. */
  reducedMotion?: boolean;
  /** A cursor (or its chord) was clicked, or nothing was (null). */
  onFocus?: (id: string | null) => void;
  /** The pointer is over a cursor (or its chord), or none. */
  onHover?: (id: string | null) => void;
}

export interface SceneElements {
  canvas: HTMLCanvasElement;
  wrap: HTMLDivElement;
  holdRing: HTMLDivElement;
  onOrbiting: (orbiting: boolean) => void;
}

/** Cursors drawn at most, arriving and leaving ones included. */
export const MAX_CURSORS = 256;
const MAX_EDGES = MAX_CURSORS * 16;
/** Samples along each trail, oldest to newest. */
const TRACE_LEN = 160;
const TRACE_SEGS = TRACE_LEN - 1;
/**
 * How far back (into the screen) a trail reaches per second. Fixed, so trails keep their proportions: a longer trail
 * reaches further into the distance before it fades, rather than squashing to fit. v4.0's 6.4 a moment, at its 14
 * moments a second.
 */
const TRACE_Z_PER_SECOND = 6.4 * 14;
const FILL_VERTS_PER_SEG = 6;
const FILL_CORNERS = [2, 0, 7, 0, 5, 7];
const FILL_LATER = [false, false, true, false, true, true];
const FILL_IS_ROOT = [true, false, true, false, false, true];
/** The focus ring's size, relative to a cursor dot. */
const FOCUS_RING_SCALE = 2.6;
/** A highlighted cursor's ring, relative to a cursor dot: bigger than the focus ring, to find from across a room. */
const TOUCH_RING_SCALE = 4;
/** How far highlight rings swell and shrink, and how fast, in radians a second. */
const TOUCH_PULSE = 0.18;
const TOUCH_PULSE_RATE = 7;
/** The outer ring's dots, in the authoring space's units. */
const RING_DOT_SIZE = 3;
/** How far from its root a chord reaches full width in the diametric geometry; shorter chords never get there. Others are full width from the root. */
const CHORD_TAPER = 60;
/** A chord's ribbon: root, then the two corners where the taper ends, then the two at the tip. */
const CHORD_VERTS = 9;
/** Frames the camera takes to sweep from one view to another, or back to a view's own place. */
const VIEW_FRAMES = 40;
/** The camera's vertical field of view, in degrees, at full perspective on a panel at least as wide as it is tall. */
const FOV = 53.13;
/** Its field of view at no perspective: narrow enough to look orthographic. */
const FLAT_FOV = 1;
/** The scene's own colours: its background, which trails fade into, the guides and the focus ring. */
interface Palette {
  bg: RGB;
  outerRing: number;
  midRing: number;
  ghostRing: number;
  zAxis: number;
  ringDots: number;
  focus: number;
}
/** A palette for a page in light or dark mode, dark being v4.0's, each on @workspace/ui's --background. */
const PALETTES: Record<Theme, Palette> = {
  dark: {
    // @workspace/ui's dark --background, oklch(0.145 0 0), as sRGB: v4.0's was [15, 15, 14].
    bg: [10, 10, 10],
    outerRing: 0x38_38_35,
    midRing: 0x2a_2a_28,
    ghostRing: 0x1e_1e_1c,
    zAxis: 0x40_40_40,
    ringDots: 0x3a_39_35,
    focus: 0xff_ff_ff,
  },
  light: {
    // @workspace/ui's light --background, oklch(1 0 0).
    bg: [255, 255, 255],
    outerRing: 0x9a_9a_95,
    midRing: 0xa8_a8_a4,
    ghostRing: 0x8a_8a_86,
    zAxis: 0x90_90_90,
    ringDots: 0x8f_8e_89,
    focus: 0x17_17_17,
  },
};
/** Frames a cursor takes to glide from its particle back onto its chord. */
const PARTICLE_EXIT_FRAMES = 30;
/** Seconds of the ring per step of the particle simulation: one step a frame at 60 frames a second, as it was tuned. */
const PARTICLE_STEP_SECONDS = 1 / 60;
/** The most simulation steps a frame catches up on, so a slow frame can't stall the next. */
const MAX_PARTICLE_STEPS = 8;
/** How much of the way a cursor's fade goes each frame towards shown (with a reading) or faded (through a gap). */
const SEEN_EASE = 0.08;
/**
 * While a finger is held, a random spot this many pixels around it is picked every JITTER_MS, as if tapping all round
 * it, and whichever cursor is there is hovered: so many cursors nearby can be previewed, as a mouse could.
 */
export const JITTER_RADIUS = 36;
const JITTER_MS = 110;
/** Spots tried per pick for a cursor other than the one hovered, before keeping it. */
const JITTER_TRIES = 6;

/** tan(fov / 2), for a field of view in degrees. */
function half(deg: number) {
  return Math.tan((deg * Math.PI) / 360);
}

function makeLine(points: Array<[number, number]>, z: number, color: number, closed: boolean) {
  const arr = new Float32Array(points.length * 3);
  points.forEach(([x, y], i) => arr.set([x, y, z], i * 3));
  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(arr, 3));
  const mat = new LineBasicMaterial({ color, transparent: true, opacity: 0 });
  return closed ? new LineLoop(geo, mat) : new Line(geo, mat);
}

function makeRingLine(radius: number, z: number, color: number) {
  return makeLine(
    Array.from({ length: 128 }, (_, i): [number, number] => [
      Math.cos((i / 128) * Math.PI * 2) * radius,
      Math.sin((i / 128) * Math.PI * 2) * radius,
    ]),
    z,
    color,
    true,
  );
}

/** A round sprite for points (PointsMaterial draws squares otherwise); `ring` draws just its outline. */
function dotTexture(ring: boolean) {
  const size = 64;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size / 2 - (ring ? 5 : 1), 0, Math.PI * 2);
  if (ring) {
    ctx.lineWidth = 6;
    ctx.strokeStyle = "#fff";
    ctx.stroke();
  } else {
    ctx.fillStyle = "#fff";
    ctx.fill();
  }
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

function buffer(verts: number) {
  const geo = new BufferGeometry();
  const pos = new Float32Array(verts * 3);
  const col = new Float32Array(verts * 3);
  geo.setAttribute("position", new BufferAttribute(pos, 3).setUsage(DynamicDrawUsage));
  geo.setAttribute("color", new BufferAttribute(col, 3).setUsage(DynamicDrawUsage));
  return { geo, pos, col };
}

function pointsOf(geo: BufferGeometry, options: PointsMaterialParameters, renderOrder: number) {
  const mat = new PointsMaterial({
    sizeAttenuation: true,
    transparent: true,
    depthTest: false,
    ...options,
  });
  const points = new Points(geo, mat);
  points.renderOrder = renderOrder;
  points.frustumCulled = false;
  return { mat, points };
}

/**
 * Starts the visualiser on `canvas`, reading `live.current` every frame, until the returned function stops it. Ported
 * from v4.0's `ChordViz`: each cursor is a chord, rooted at the centre and displaced by its valence, laid out in one of
 * several geometries and seen in three views, or a charged particle; trails are drawn from the ring.
 */
export function startScene(
  elements: SceneElements,
  live: { readonly current: SceneInput },
): () => void {
  const { canvas, wrap, holdRing } = elements;

  const renderer = new WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  ColorManagement.enabled = false;
  renderer.outputColorSpace = LinearSRGBColorSpace;
  const scene = new Scene();
  const camera = new PerspectiveCamera(FOV, 1, 0.1, 10_000);

  const outerRing = makeRingLine(R, 0, 0);
  const midRing = makeRingLine(R_MID, 0, 0);
  const ghostRings = [-120, -240, -360].map((z) => makeRingLine(R, z, 0));
  const zAxis = makeLine(
    [
      [0, 0],
      [0, 0],
    ],
    0,
    0,
    false,
  );
  zAxis.geometry.attributes.position.setZ(1, -420);
  const guides = [outerRing, midRing, ...ghostRings, zAxis];
  guides.forEach((g) => scene.add(g));
  const ringDotsArr = new Float32Array(48 * 3);
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    ringDotsArr[i * 3] = Math.cos(a) * R;
    ringDotsArr[i * 3 + 1] = Math.sin(a) * R;
  }
  const ringDotsGeo = new BufferGeometry();
  ringDotsGeo.setAttribute("position", new BufferAttribute(ringDotsArr, 3));
  const ringDotsMat = new PointsMaterial({
    size: RING_DOT_SIZE,
    sizeAttenuation: true,
    transparent: true,
  });
  scene.add(new Points(ringDotsGeo, ringDotsMat));

  const chord = buffer(MAX_CURSORS * CHORD_VERTS);
  const chordMat = new MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
  });
  const chordMesh = new Mesh(chord.geo, chordMat);
  chordMesh.renderOrder = 7;
  chordMesh.frustumCulled = false;
  scene.add(chordMesh);
  let viewHeight = 1;

  const dotTex = dotTexture(false);
  const dot = buffer(MAX_CURSORS);
  const { mat: dotMat, points: dotPoints } = pointsOf(
    dot.geo,
    {
      vertexColors: true,
      size: DEFAULT_STYLE.cursorSize,
      depthWrite: false,
      map: dotTex,
      alphaTest: 0.05,
    },
    10,
  );
  scene.add(dotPoints);

  const ringTex = dotTexture(true);
  const focusGeo = new BufferGeometry();
  focusGeo.setAttribute("position", new BufferAttribute(new Float32Array(3), 3));
  const { mat: focusMat, points: focusPoint } = pointsOf(
    focusGeo,
    { size: DEFAULT_STYLE.cursorSize * FOCUS_RING_SCALE, map: ringTex },
    11,
  );
  scene.add(focusPoint);

  const touch = buffer(MAX_CURSORS);
  const { mat: touchMat, points: touchPoints } = pointsOf(
    touch.geo,
    { vertexColors: true, size: DEFAULT_STYLE.cursorSize * TOUCH_RING_SCALE, map: ringTex },
    12,
  );
  scene.add(touchPoints);

  const edge = buffer(MAX_EDGES * 2);
  const edgeMat = new LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    depthTest: false,
  });
  const edgeLines = new LineSegments(edge.geo, edgeMat);
  edgeLines.renderOrder = 8;
  edgeLines.frustumCulled = false;
  scene.add(edgeLines);

  const trace = {
    pos: new Float32Array(MAX_CURSORS * TRACE_SEGS * 6),
    col: new Float32Array(MAX_CURSORS * TRACE_SEGS * 6),
  };
  const traceGeo = new LineSegmentsGeometry();
  traceGeo.setPositions(trace.pos);
  traceGeo.setColors(trace.col);
  const traceBuffers = ["instanceStart", "instanceColorStart"].flatMap((name) => {
    const attribute = traceGeo.getAttribute(name);
    return "isInterleavedBufferAttribute" in attribute ? [attribute.data] : [];
  });
  for (const b of traceBuffers) {
    b.setUsage(DynamicDrawUsage);
  }
  const traceMat = new LineMaterial({
    vertexColors: true,
    transparent: true,
    depthFunc: LessDepth,
    worldUnits: true,
    linewidth: DEFAULT_STYLE.traceWidth,
  });
  const traceLines = new LineSegments2(traceGeo, traceMat);
  traceLines.renderOrder = 5;
  traceLines.frustumCulled = false;
  scene.add(traceLines);

  const fill = buffer(MAX_CURSORS * TRACE_SEGS * FILL_VERTS_PER_SEG);
  const fillMat = new MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
  });
  const fillMesh = new Mesh(fill.geo, fillMat);
  fillMesh.renderOrder = 4;
  fillMesh.frustumCulled = false;
  scene.add(fillMesh);

  let camRadius = 480;
  let camTheta = 0;
  let camPhi = 0;
  let camTargetZ = 0;
  const CAM_2D = { radius: 480, theta: 0, phi: 0 };
  const CAM_2D_TS = { radius: 820, theta: -Math.PI / 2, phi: 0, nowAcross: 0.5 };
  const tsTargetZ = (trailDepth: number) => {
    const halfWidth = CAM_2D_TS.radius * Math.tan((baseFov * Math.PI) / 360) * camera.aspect;
    return -Math.min(trailDepth / 2, CAM_2D_TS.nowAcross * halfWidth);
  };
  const CAM_3D = { radius: 560, theta: -Math.PI / 5, phi: Math.PI / 9 };
  let to3d = 0;
  let toTs = 0;
  let baseFov = FOV;
  let dolly = 1;
  function setLens() {
    const t = half(FLAT_FOV) + (half(baseFov) - half(FLAT_FOV)) * to3d;
    camera.fov = (2 * Math.atan(t) * 180) / Math.PI;
    dolly = half(baseFov) / t;
    camera.near = 0.1 * dolly * dolly;
    camera.far = 1e6 * dolly;
    camera.updateProjectionMatrix();
  }
  if (live.current.view === "3d") {
    to3d = 1;
  }
  if (live.current.view === "2d-ts") {
    toTs = 1;
  }
  let sweep = { u: 1, from3d: to3d, fromTs: toTs, offsets: null as Offsets | null, fade: 1 };
  let sweepView = live.current.view;

  let hovered: string | null = null;
  const orbit = new Orbit(canvas, {
    dragMode: () => (sweep.u < 1 ? null : live.current.view === "3d" ? "orbit" : "pan"),
    canZoom: () => sweep.u >= 1,
    baseRadius: () => camRadius,
    panScale: (): number =>
      (2 * (camRadius + orbit.dRadius) * Math.tan((baseFov * Math.PI) / 360)) / viewHeight,
    middleRaised: () => 0,
    onTap: (x, y) => live.current.onFocus?.(pickAt(x, y)),
    onOrbiting: elements.onOrbiting,
    onHold,
  });

  const panBy = new Vector3();
  function applyCam() {
    const theta = camTheta + orbit.dTheta;
    const phi = Math.max(-Math.PI / 2.2, Math.min(Math.PI / 2.2, camPhi + orbit.dPhi));
    const effR = (camRadius + orbit.dRadius) * dolly;
    camera.position.set(
      effR * Math.sin(theta) * Math.cos(phi),
      effR * Math.sin(phi),
      camTargetZ + effR * Math.cos(theta) * Math.cos(phi),
    );
    camera.lookAt(0, 0, camTargetZ);
    camera.position.add(panBy.set(orbit.dPanX, orbit.dPanY, 0).applyQuaternion(camera.quaternion));
  }
  let lastCameraReset = live.current.cameraReset;

  let shown: Array<ShownCursor> = [];
  let n = 0;
  let chordGeo: ChordGeo =
    live.current.geometry === "particle" ? "diametric" : live.current.geometry;
  let morphT = GEO_TARGET[chordGeo];
  const vNow = new Float32Array(MAX_CURSORS);
  const vRaw = new Float32Array(MAX_CURSORS);
  const groupOf = new Int32Array(MAX_CURSORS);
  const presence = new Float32Array(MAX_CURSORS);
  const chordRoot = new Float32Array(MAX_CURSORS * 2);

  const sim = new Particles(TRACE_LEN);
  let particleBlend = live.current.geometry === "particle" ? 1 : 0;
  let wasParticle = false;
  let lastReset: unknown = live.current.particleReset;
  let particleStepsOwed = 0;
  let particleClock = Number.NaN;
  const shownParticle = [0, 0];
  const seedParticles = (scatter: boolean) =>
    sim.seed(scatter, live.current.particles.spread, dot.pos);

  let ring: Traces | null = null;
  let ringHead = 0;
  let ringHeadAt = 0;

  const morph: Morph = { p1: 0, p2: 0, pp1: 0, pp2: 0, lp1: 0, lp2: 0 };
  const pts = new Float64Array(4);

  const rgb = [0, 0, 0];
  function colour(by: ColorBy, v: number, cursor: Cursor) {
    const c = by === "cursor" && cursor.color ? cursor.color : live.current.colorOf(v);
    for (let k = 0; k < 3; k++) {
      rgb[k] = c[k] / 255;
    }
  }
  const bg = [0, 0, 0];
  let theme: Theme | null = null;
  /** Paints the background, guides and focus ring in `next`'s palette, and fades trails into its background from now on. */
  function applyTheme(next: Theme) {
    if (next === theme) {
      return;
    }
    theme = next;
    const palette = PALETTES[next];
    palette.bg.forEach((c, k) => {
      bg[k] = c / 255;
    });
    renderer.setClearColor(new Color(bg[0], bg[1], bg[2]), 1);
    outerRing.material.color.setHex(palette.outerRing);
    midRing.material.color.setHex(palette.midRing);
    for (const r of ghostRings) {
      r.material.color.setHex(palette.ghostRing);
    }
    zAxis.material.color.setHex(palette.zAxis);
    ringDotsMat.color.setHex(palette.ringDots);
    focusMat.color.setHex(palette.focus);
  }
  applyTheme(live.current.theme ?? "dark");
  function fadeRgb(amount: number) {
    for (let k = 0; k < 3; k++) {
      rgb[k] = bg[k] + (rgb[k] - bg[k]) * amount;
    }
  }
  const ribbon = new Float64Array(CHORD_VERTS * 3);
  const ribbonCol = new Float64Array(CHORD_VERTS * 3);
  function writeChord(
    i: number,
    rx: number,
    ry: number,
    dx: number,
    dy: number,
    rootCol: ArrayLike<number>,
    tipCol: ArrayLike<number>,
    width: number,
  ) {
    const len = Math.hypot(dx - rx, dy - ry);
    const ux = len > 1e-6 ? (dx - rx) / len : 0;
    const uy = len > 1e-6 ? (dy - ry) / len : 0;
    const cp = camera.position;
    const vx = cp.x - dx;
    const vy = cp.y - dy;
    const vz = cp.z;
    let px = uy * vz;
    let py = -ux * vz;
    let pz = ux * vy - uy * vx;
    const pl = Math.hypot(px, py, pz) || 1;
    const dist = Math.hypot(vx, vy, vz);
    // Tapered only in the diametric geometry, easing in and out as the chords morph to and from it.
    const taper = CHORD_TAPER * clamp01(1 - Math.abs(morphT - GEO_TARGET.diametric));
    const half =
      (width / 2) *
      ((2 * dist * Math.tan((camera.fov * Math.PI) / 360)) / viewHeight) *
      (taper > 1e-6 ? Math.min(1, len / taper) : 1);
    px *= half / pl;
    py *= half / pl;
    pz *= half / pl;
    const tm = Math.min(len, taper);
    const mx = rx + ux * tm;
    const my = ry + uy * tm;
    const f = len > 1e-6 ? tm / len : 1;
    const corners = [
      [rx, ry, 0],
      [mx + px, my + py, pz],
      [mx - px, my - py, -pz],
      [mx + px, my + py, pz],
      [dx + px, dy + py, pz],
      [dx - px, dy - py, -pz],
      [mx + px, my + py, pz],
      [dx - px, dy - py, -pz],
      [mx - px, my - py, -pz],
    ];
    const along = [0, f, f, f, 1, 1, f, 1, f];
    for (let q = 0; q < CHORD_VERTS; q++) {
      ribbon.set(corners[q], q * 3);
      for (let c = 0; c < 3; c++) {
        ribbonCol[q * 3 + c] = rootCol[c] + (tipCol[c] - rootCol[c]) * along[q];
      }
    }
    chord.pos.set(ribbon, i * CHORD_VERTS * 3);
    chord.col.set(ribbonCol, i * CHORD_VERTS * 3);
  }
  const hist = new Float64Array(TRACE_LEN * 5);
  const age = new Float64Array(TRACE_LEN);

  /** Matches the particles to the cursors drawn now, by id, when they've changed. */
  function carryParticles(next: Array<ShownCursor>) {
    const same =
      next.length === shown.length && next.every((s, i) => s.cursor.id === shown[i].cursor.id);
    if (same) {
      return;
    }
    const before = new Map(shown.map((s, i) => [s.cursor.id, i]));
    sim.carryOver(next.map((s) => before.get(s.cursor.id) ?? -1));
  }

  let focusShown = false;
  let animFrameId = 0;

  /** The ring's sample to show now: between its two newest, sliding from one to the next over a sample's time. */
  function readRing(traces: Traces, now: number) {
    if (traces !== ring) {
      particleClock = Number.NaN;
    }
    if (traces !== ring || traces.head !== ringHead) {
      ring = traces;
      ringHead = traces.head;
      ringHeadAt = now;
    }
    return traces.head - 2 + clamp01(((now - ringHeadAt) / 1000) * traces.rate);
  }

  /**
   * A new view, or a camera reset, starts a sweep from wherever the camera is. Moving to another view, drags and zooms
   * fade out sooner than the view changes, so the camera swings through about where the old view puts it.
   */
  function moveCamera({ view, cameraReset, reducedMotion }: SceneInput, trailSeconds: number) {
    if (view !== sweepView || cameraReset !== lastCameraReset) {
      sweep = {
        u: 0,
        from3d: to3d,
        fromTs: toTs,
        offsets: orbit.offsets(),
        fade: view === sweepView ? 1 : 2,
      };
      sweepView = view;
      lastCameraReset = cameraReset;
    }
    if (sweep.u < 1) {
      sweep.u = reducedMotion ? 1 : Math.min(1, sweep.u + 1 / VIEW_FRAMES);
      const s = ease(sweep.u);
      to3d = sweep.from3d + (Number(view === "3d") - sweep.from3d) * s;
      toTs = sweep.fromTs + (Number(view === "2d-ts") - sweep.fromTs) * s;
      if (sweep.offsets) {
        orbit.setOffsets(sweep.offsets, (1 - s) ** sweep.fade);
      }
    }
    camRadius = CAM_2D.radius + (CAM_3D.radius - CAM_2D.radius) * to3d;
    camTheta = CAM_2D.theta + (CAM_3D.theta - CAM_2D.theta) * to3d;
    camPhi = CAM_2D.phi + (CAM_3D.phi - CAM_2D.phi) * to3d;
    camRadius += (CAM_2D_TS.radius - camRadius) * toTs;
    camTheta += (CAM_2D_TS.theta - camTheta) * toTs;
    camPhi += (CAM_2D_TS.phi - camPhi) * toTs;
    camTargetZ = tsTargetZ(trailSeconds * TRACE_Z_PER_SECOND) * toTs;
    setLens();
    applyCam();
  }

  /** The chord geometries morph into one another; the particle geometry keeps the last one's shape for its chords. */
  function morphGeometry(geometry: GeoMode, depth: number, cut: boolean) {
    if (geometry !== "particle") {
      chordGeo = geometry;
    }
    const target = GEO_TARGET[chordGeo];
    morphT = cut ? target : Math.max(-2, Math.min(1, morphT + (target - morphT) * 0.05));
    morphAt(morphT, chordGeo, morph);
    outerRing.material.opacity = 0.8;
    midRing.material.opacity = morph.p1 * 0.35 * (1 - particleBlend);
    zAxis.material.opacity = depth * 0.45;
    ghostRings.forEach((r, i) => {
      r.material.opacity = to3d * (0.12 - i * 0.03);
      r.visible = to3d > 0.02;
    });
  }

  /** Each cursor's valence now, held through a gap, its fade, and how present it is: arriving, leaving or faded. */
  function readCursors(traces: Traces, at: number, pb: number) {
    for (let i = 0; i < n; i++) {
      const s = shown[i];
      const v = valenceAt(traces, s.cursor.id, at);
      const reading = !Number.isNaN(v);
      if (reading) {
        s.held = v;
      }
      s.seen += (Number(reading) - s.seen) * SEEN_EASE;
      const g = growth(s);
      vRaw[i] = v * g;
      vNow[i] = s.held * g;
      groupOf[i] = s.cursor.group;
      presence[i] = s.seen * (1 + (g - 1) * pb);
    }
  }

  /** Entering the particle geometry starts particles at the cursors; there, they step as the ring plays. */
  function stepParticles(input: SceneInput, at: number, step: number) {
    const inParticles = input.geometry === "particle";
    if (inParticles && !wasParticle) {
      seedParticles(false);
    }
    if (input.particleReset !== lastReset) {
      lastReset = input.particleReset;
      seedParticles(true);
    }
    wasParticle = inParticles;
    const clock = at / input.traces.rate;
    if (inParticles) {
      const elapsed = Number.isNaN(particleClock) ? 0 : Math.max(0, clock - particleClock);
      particleStepsOwed = Math.min(
        MAX_PARTICLE_STEPS,
        particleStepsOwed + elapsed / PARTICLE_STEP_SECONDS,
      );
      for (; particleStepsOwed >= 1; particleStepsOwed--) {
        sim.advance(groupOf, input.affinity, input.particles);
      }
      sim.record(at, step, vRaw, particleStepsOwed);
    }
    particleClock = clock;
  }

  /** Cursor i's chord (or particle) and dot, and the focus ring if it's the focus. */
  function drawCursor(i: number, f: Frame) {
    const s = shown[i];
    const { cursor } = s;
    const { style } = f.input;
    const v = vNow[i];
    chordPoints(cursor.slot, Math.max(s.slots, 1), v, morph, pts);
    const rx = pts[0] - CENTER;
    const ry = CENTER - pts[1];
    chordRoot[i * 2] = rx;
    chordRoot[i * 2 + 1] = ry;
    let dx = pts[2] - CENTER;
    let dy = CENTER - pts[3];
    if (f.pb > 0) {
      sim.shownAt(i, particleStepsOwed, shownParticle);
      dx += (shownParticle[0] - dx) * f.pb;
      dy += (shownParticle[1] - dy) * f.pb;
    }
    if (!f.inParticles) {
      colour(style.colorBy.chord, v, cursor);
      fadeRgb(s.seen);
      const root = style.colorBy.chord === "valence" ? f.zero : rgb;
      writeChord(i, rx, ry, dx, dy, root, rgb, style.chordWidth);
    }
    dot.pos.set([dx, dy, 0], i * 3);
    colour(style.colorBy.cursor, v, cursor);
    fadeRgb(presence[i]);
    dot.col.set(rgb, i * 3);
    if (cursor.id === f.input.focus) {
      focusGeo.attributes.position.setXYZ(0, dx, dy, 1);
      focusGeo.attributes.position.needsUpdate = true;
      focusShown = true;
    }
  }

  /** A particle's recorded samples into `hist`, oldest first, then where it is now; returns how many. */
  function particleHistory(i: number, f: Frame) {
    const hlen = sim.count + 1;
    for (let k = 0; k < hlen - 1; k++) {
      const slot = sim.slot(k);
      const o = (i * TRACE_LEN + slot) * 3;
      age[k] = f.at / f.step - sim.grid[slot];
      hist[k * 5] = hist[k * 5 + 2] = sim.history[o];
      hist[k * 5 + 1] = hist[k * 5 + 3] = sim.history[o + 1];
      hist[k * 5 + 4] = sim.history[o + 2];
    }
    const head = (hlen - 1) * 5;
    age[hlen - 1] = 0;
    hist[head] = hist[head + 2] = dot.pos[i * 3];
    hist[head + 1] = hist[head + 3] = dot.pos[i * 3 + 1];
    hist[head + 4] = vRaw[i];
    return hlen;
  }

  /**
   * A chord's recent valence from the ring into `hist`, oldest first, then now: sampled on a fixed grid of samples
   * and slid back between grid points, so a trail scrolls rather than being resampled into a new shape every frame.
   */
  function chordHistory(i: number, f: Frame) {
    const s = shown[i];
    const scale = growth(s);
    if (f.step <= 0) {
      return 0;
    }
    const grid = Math.floor(f.at / f.step);
    const frac = f.at / f.step - grid;
    for (let k = 0; k < TRACE_LEN; k++) {
      const back = TRACE_LEN - 2 - k;
      age[k] = k === TRACE_LEN - 1 ? 0 : back + frac;
      const t = k === TRACE_LEN - 1 ? f.at : (grid - back) * f.step;
      const hv = valenceAt(f.input.traces, s.cursor.id, t) * scale;
      chordPoints(s.cursor.slot, Math.max(s.slots, 1), hv, morph, pts);
      hist[k * 5] = pts[2] - CENTER;
      hist[k * 5 + 1] = CENTER - pts[3];
      hist[k * 5 + 2] = pts[0] - CENTER;
      hist[k * 5 + 3] = CENTER - pts[1];
      hist[k * 5 + 4] = hv;
    }
    return TRACE_LEN;
  }

  /** Cursor i's trail, receding into the screen and fading out, and its fill; a gap where there's no reading. */
  function drawTrail(i: number, f: Frame) {
    const hlen = f.inParticles ? particleHistory(i, f) : chordHistory(i, f);
    const { cursor } = shown[i];
    for (let j = 0; j < TRACE_SEGS; j++) {
      const base = (i * TRACE_SEGS + j) * 6;
      const fbase = (i * TRACE_SEGS + j) * FILL_VERTS_PER_SEG * 3;
      if (j + 1 >= hlen || Number.isNaN(hist[j * 5 + 4] + hist[j * 5 + 9])) {
        trace.pos.fill(0, base, base + 6);
        fill.pos.fill(0, fbase, fbase + FILL_VERTS_PER_SEG * 3);
        continue;
      }
      const zA = -age[j] * f.zStep;
      const zB = -age[j + 1] * f.zStep;
      const fadeA = Math.max(0, 1 - age[j] / TRACE_SEGS) ** 2;
      const fadeB = Math.max(0, 1 - age[j + 1] / TRACE_SEGS) ** 2;
      colour(f.input.style.colorBy.trace, hist[j * 5 + 4], cursor);
      writeTraceSegment(base, j * 5, zA, zB, fadeA, fadeB);
      colour(f.input.style.colorBy.fill, hist[j * 5 + 4], cursor);
      writeFillSegment(fbase, j * 5, zA, zB, fadeA, fadeB);
    }
  }

  /** One segment of a trail, from sample `a` in `hist` to the next, coloured `rgb` fading to the background. */
  function writeTraceSegment(
    base: number,
    a: number,
    zA: number,
    zB: number,
    fadeA: number,
    fadeB: number,
  ) {
    const tp = trace.pos;
    const tc = trace.col;
    tp[base] = hist[a];
    tp[base + 1] = hist[a + 1];
    tp[base + 2] = zA;
    tp[base + 3] = hist[a + 5];
    tp[base + 4] = hist[a + 6];
    tp[base + 5] = zB;
    for (let c = 0; c < 3; c++) {
      tc[base + c] = bg[c] + (rgb[c] - bg[c]) * fadeA;
      tc[base + 3 + c] = bg[c] + (rgb[c] - bg[c]) * fadeB;
    }
  }

  /** One segment of the fill between a chord's root and its cursor over time (two triangles), roots in the background. */
  function writeFillSegment(
    fbase: number,
    a: number,
    zA: number,
    zB: number,
    fadeA: number,
    fadeB: number,
  ) {
    for (let q = 0; q < 6; q++) {
      const h = a + FILL_CORNERS[q];
      const o = fbase + q * 3;
      const fade = FILL_IS_ROOT[q] ? 0 : FILL_LATER[q] ? fadeB : fadeA;
      fill.pos[o] = hist[h];
      fill.pos[o + 1] = hist[h + 1];
      fill.pos[o + 2] = FILL_LATER[q] ? zB : zA;
      for (let c = 0; c < 3; c++) {
        fill.col[o + c] = bg[c] + (rgb[c] - bg[c]) * fade;
      }
    }
  }

  /** Edges between cursors, in the particle geometry, fading with it. */
  function drawEdges(f: Frame, indexOf: ReadonlyMap<string, number>) {
    let count = 0;
    for (const e of f.pb > 0 ? (f.input.edges ?? []) : []) {
      const from = indexOf.get(e.from);
      const to = indexOf.get(e.to);
      if (count >= MAX_EDGES || from === undefined || to === undefined) {
        continue;
      }
      writeEdgeEnd(count * 2, from, e);
      writeEdgeEnd(count * 2 + 1, to, e);
      count++;
    }
    edge.geo.setDrawRange(0, count * 2);
    edgeLines.visible = count > 0;
    edgeMat.opacity = f.input.style.opacity.edge * f.pb;
  }

  /** One end of an edge at cursor i: its colour, or the cursor's, faded by the edge's weight. */
  function writeEdgeEnd(vertex: number, i: number, e: Edge) {
    const o = vertex * 3;
    const w = clamp01(e.weight) * (e.color ? presence[i] : 1);
    edge.pos.set([dot.pos[i * 3], dot.pos[i * 3 + 1], 0], o);
    for (let c = 0; c < 3; c++) {
      const col = e.color ? e.color[c] / 255 : dot.col[i * 3 + c];
      edge.col[o + c] = bg[c] + (col - bg[c]) * w;
    }
  }

  /** A ring round each highlighted cursor, in its colour, swelling and shrinking. */
  function drawHighlights(input: SceneInput, indexOf: ReadonlyMap<string, number>, now: number) {
    let count = 0;
    for (const { id, color } of input.highlights ?? []) {
      const i = indexOf.get(id);
      if (i === undefined) {
        continue;
      }
      touch.pos.set([dot.pos[i * 3], dot.pos[i * 3 + 1], 2], count * 3);
      touch.col.set([color[0] / 255, color[1] / 255, color[2] / 255], count * 3);
      count++;
    }
    touch.geo.setDrawRange(0, count);
    touch.geo.attributes.position.needsUpdate = true;
    touch.geo.attributes.color.needsUpdate = true;
    touchPoints.visible = count > 0;
    touchMat.size =
      input.style.cursorSize *
      TOUCH_RING_SCALE *
      dolly *
      (1 + TOUCH_PULSE * Math.sin((now / 1000) * TOUCH_PULSE_RATE));
  }

  /** What's shown, how opaque, and how big: points shrink with distance but not with the field of view, so they make up for the dolly. */
  function applyStyle(f: Frame, depth: number) {
    const { style } = f.input;
    focusPoint.visible = focusShown && style.focusRing;
    traceLines.visible = f.showTrace;
    fillMesh.visible = f.showTrace && !f.inParticles;
    chordMesh.visible = !f.inParticles;
    chordMat.opacity = style.opacity.chord;
    dotMat.opacity = style.opacity.cursor;
    traceMat.opacity = style.opacity.trace * depth;
    fillMat.opacity = style.opacity.fill * depth;
    dotMat.size = style.cursorSize * dolly;
    focusMat.size = style.cursorSize * FOCUS_RING_SCALE * dolly;
    ringDotsMat.size = RING_DOT_SIZE * dolly;
    traceMat.linewidth = style.traceWidth;
  }

  function animate() {
    animFrameId = requestAnimationFrame(animate);
    const input = live.current;
    applyTheme(input.theme ?? "dark");
    const { traces } = input;
    const now = performance.now();
    const at = readRing(traces, now);
    const trailSeconds = Math.min(input.trailSeconds, (traces.capacity - 2) / traces.rate);
    const next = reconcile(shown, input.cursors).slice(0, MAX_CURSORS);
    carryParticles(next);
    shown = next;
    n = shown.length;

    moveCamera(input, trailSeconds);
    const depth = Math.max(to3d, toTs);
    morphGeometry(input.geometry, depth, input.reducedMotion === true);
    const inParticles = input.geometry === "particle";
    const exitStep = input.reducedMotion === true ? 1 : 1 / PARTICLE_EXIT_FRAMES;
    particleBlend = inParticles ? 1 : Math.max(0, particleBlend - exitStep);
    const step = (trailSeconds * traces.rate) / TRACE_SEGS;
    const f: Frame = {
      input,
      at,
      step,
      zStep: (step / traces.rate) * TRACE_Z_PER_SECOND,
      inParticles,
      pb: ease(particleBlend),
      showTrace: depth > 0.01,
      zero: input.colorOf(0).map((c) => c / 255),
    };
    readCursors(traces, at, f.pb);
    stepParticles(input, at, step);

    focusShown = false;
    for (let i = 0; i < n; i++) {
      drawCursor(i, f);
      if (f.showTrace) {
        drawTrail(i, f);
      }
    }
    chord.geo.setDrawRange(0, n * CHORD_VERTS);
    dot.geo.setDrawRange(0, n);
    traceGeo.instanceCount = n * TRACE_SEGS;
    for (const b of traceBuffers) {
      b.needsUpdate = true;
    }
    fill.geo.setDrawRange(0, n * TRACE_SEGS * FILL_VERTS_PER_SEG);
    const indexOf = new Map(shown.map((s, i) => [s.cursor.id, i]));
    drawEdges(f, indexOf);
    for (const b of [chord, dot, fill, edge]) {
      b.geo.attributes.position.needsUpdate = true;
      b.geo.attributes.color.needsUpdate = true;
    }
    drawHighlights(input, indexOf, now);
    applyStyle(f, depth);
    renderer.render(scene, camera);
  }
  animFrameId = requestAnimationFrame(animate);

  function pickAt(clientX: number, clientY: number): string | null {
    const rect = canvas.getBoundingClientRect();
    const { geometry, style } = live.current;
    const chords =
      geometry === "particle" || style.opacity.chord === 0
        ? null
        : { roots: chordRoot, width: style.chordWidth };
    const i = pickCursor(
      clientX - rect.left,
      clientY - rect.top,
      rect.width,
      rect.height,
      camera,
      n,
      dot.pos,
      chords,
    );
    return i === null ? null : shown[i].cursor.id;
  }
  function setHovered(id: string | null) {
    if (id === hovered) {
      return;
    }
    hovered = id;
    canvas.style.cursor = id === null ? "" : "pointer";
    live.current.onHover?.(id);
  }
  let jitter: ReturnType<typeof setInterval> | undefined;
  let holdAt = { x: 0, y: 0 };
  function onHold(where: { x: number; y: number } | null) {
    if (!where) {
      clearInterval(jitter);
      jitter = undefined;
      holdRing.hidden = true;
      setHovered(null);
      return;
    }
    holdAt = where;
    const rect = wrap.getBoundingClientRect();
    holdRing.style.transform = `translate(${where.x - rect.left}px, ${where.y - rect.top}px)`;
    holdRing.hidden = false;
    if (jitter === undefined) {
      jitterPick();
      jitter = setInterval(jitterPick, JITTER_MS);
    }
  }
  function jitterPick() {
    for (let t = 0; t < JITTER_TRIES; t++) {
      const r = JITTER_RADIUS * Math.sqrt(Math.random());
      const a = Math.random() * 2 * Math.PI;
      const id = pickAt(holdAt.x + r * Math.cos(a), holdAt.y + r * Math.sin(a));
      if (id !== null && id !== hovered) {
        setHovered(id);
        return;
      }
    }
  }

  let pressAt = { x: 0, y: 0 };
  const isClick = (x: number, y: number) => Math.hypot(x - pressAt.x, y - pressAt.y) <= CLICK_SLOP;
  function onPointerDown(e: PointerEvent) {
    pressAt = { x: e.clientX, y: e.clientY };
  }
  function onCanvasMove(e: MouseEvent) {
    setHovered(orbit.dragging ? null : pickAt(e.clientX, e.clientY));
  }
  function onCanvasLeave() {
    setHovered(null);
  }
  function onClick(e: MouseEvent) {
    if (!isClick(e.clientX, e.clientY)) {
      return;
    }
    live.current.onFocus?.(pickAt(e.clientX, e.clientY));
  }
  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("mousemove", onCanvasMove);
  canvas.addEventListener("mouseleave", onCanvasLeave);
  canvas.addEventListener("click", onClick);

  const resize = new ResizeObserver(() => {
    const w = wrap.clientWidth;
    const h = wrap.clientHeight;
    renderer.setSize(w, h, false);
    viewHeight = h;
    traceMat.resolution.set(w, h);
    camera.aspect = w / h;
    baseFov =
      w >= h ? FOV : (2 * Math.atan(Math.tan((FOV * Math.PI) / 360) * (h / w)) * 180) / Math.PI;
    setLens();
  });
  resize.observe(wrap);

  return () => {
    cancelAnimationFrame(animFrameId);
    resize.disconnect();
    canvas.removeEventListener("pointerdown", onPointerDown);
    canvas.removeEventListener("mousemove", onCanvasMove);
    canvas.removeEventListener("mouseleave", onCanvasLeave);
    canvas.removeEventListener("click", onClick);
    orbit.dispose();
    clearInterval(jitter);
    renderer.dispose();
    for (const g of [
      chord.geo,
      dot.geo,
      traceGeo,
      fill.geo,
      focusGeo,
      touch.geo,
      edge.geo,
      ringDotsGeo,
      ...guides.map((l) => l.geometry),
    ]) {
      g.dispose();
    }
    for (const m of [
      chordMat,
      dotMat,
      traceMat,
      fillMat,
      focusMat,
      touchMat,
      edgeMat,
      ringDotsMat,
      ...guides.map((l) => l.material),
    ]) {
      m.dispose();
    }
    dotTex.dispose();
    ringTex.dispose();
  };
}
