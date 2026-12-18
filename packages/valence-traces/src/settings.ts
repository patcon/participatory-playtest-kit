import { z } from "zod";

/** Where the camera looks from: the time slice face on, the time series side on, or 3d from above and to the left. */
export type ViewMode = "2d" | "2d-ts" | "3d";
/** How chords are laid out, morphing from one to another; `particle` draws each cursor as a particle instead. */
export type GeoMode = "parallel" | "linear" | "diametric" | "radial" | "particle";
/** What can be coloured and faded. */
export type Element = "cursor" | "chord" | "trace" | "fill";
/** By the valence it shows (the caller's `colorOf`), or by its cursor's own colour. */
export type ColorBy = "valence" | "cursor";

export const VIEW_MODES = ["2d", "2d-ts", "3d"] as const satisfies ReadonlyArray<ViewMode>;
export const GEO_MODES = [
  "parallel",
  "linear",
  "diametric",
  "radial",
  "particle",
] as const satisfies ReadonlyArray<GeoMode>;
export const ELEMENTS = [
  "cursor",
  "chord",
  "trace",
  "fill",
] as const satisfies ReadonlyArray<Element>;

export interface TracesStyle {
  colorBy: Record<Element, ColorBy>;
  /** Each element's opacity, and the edges' between cursors, which show in the particle geometry. */
  opacity: Record<Element | "edge", number>;
  /** Cursor dot size, in the authoring space's units. */
  cursorSize: number;
  /** Chord width, in pixels. */
  chordWidth: number;
  /** Trace width, in world units (the authoring space's, where the ring's radius is 180). */
  traceWidth: number;
  /** Ring the focused cursor. */
  focusRing: boolean;
}

/** Forces in the particle geometry. Positive pulls together, negative pushes apart. */
export interface ParticleSettings {
  /** Between particles of the same group; with an affinity, on a particle towards one it counts fully as a neighbour. */
  cohesion: number;
  /** Between particles of different groups; with an affinity, on a particle towards one it doesn't count. */
  separation: number;
  /** Scales the boundary's reach: below 1 crowds particles in, above 1 lets them spread out. */
  spread: number;
  /** How far particles feel each other, in the authoring space's units. */
  radius: number;
  /** Velocity kept from one step to the next. */
  damping: number;
}

export interface TracesSettings {
  view: ViewMode;
  geometry: GeoMode;
  style: TracesStyle;
  /** How far back trails reach, in seconds; further back, not squashed, for longer. */
  trailSeconds: number;
  particles: ParticleSettings;
}

/** The longest trail: a ring this long holds every trail the settings allow. */
export const MAX_TRAIL_SECONDS = 300;

const unit = z.number().min(0).max(1);
const byElement = <T extends z.ZodType>(value: T) =>
  z.object({ cursor: value, chord: value, trace: value, fill: value });

export const TracesStyleSchema = z.object({
  colorBy: byElement(z.enum(["valence", "cursor"])),
  opacity: byElement(unit).extend({ edge: unit }),
  cursorSize: z.number().min(2).max(30),
  chordWidth: z.number().min(0.5).max(10),
  traceWidth: z.number().min(0.5).max(10),
  focusRing: z.boolean(),
}) satisfies z.ZodType<TracesStyle>;

export const ParticleSettingsSchema = z.object({
  cohesion: z.number().min(-1).max(1),
  separation: z.number().min(-1).max(1),
  spread: z.number().min(0.2).max(1.5),
  radius: z.number().min(10).max(150),
  damping: z.number().min(0.5).max(0.99),
}) satisfies z.ZodType<ParticleSettings>;

export const TracesSettingsSchema = z.object({
  view: z.enum(VIEW_MODES),
  geometry: z.enum(GEO_MODES),
  style: TracesStyleSchema,
  trailSeconds: z.number().min(5).max(MAX_TRAIL_SECONDS),
  particles: ParticleSettingsSchema,
}) satisfies z.ZodType<TracesSettings>;

/** v4.0's style defaults, everything coloured by valence. */
export const DEFAULT_STYLE: TracesStyle = {
  colorBy: { cursor: "valence", chord: "valence", trace: "valence", fill: "valence" },
  opacity: { cursor: 1, chord: 1, trace: 0.8, fill: 0.45, edge: 0.35 },
  cursorSize: 12,
  chordWidth: 8,
  traceWidth: 8,
  focusRing: true,
};

/** The prototype's particle forces, as v4.0 kept them. */
export const DEFAULT_PARTICLES: ParticleSettings = {
  cohesion: 0.6,
  separation: -0.3,
  spread: 1,
  radius: 92,
  damping: 0.94,
};

/** What v4.0 opened on: 3d particles, chords coloured by cursor (its group), and its gentler, wider-reaching forces. */
export const DEFAULT_TRACES_SETTINGS: TracesSettings = {
  view: "3d",
  geometry: "particle",
  style: { ...DEFAULT_STYLE, colorBy: { ...DEFAULT_STYLE.colorBy, chord: "cursor" } },
  trailSeconds: 10,
  particles: { cohesion: 0.2, separation: -0.2, spread: 0.4, radius: 150, damping: 0.7 },
};
