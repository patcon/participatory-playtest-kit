import type { ComponentProps } from "react";
import type { GeoMode, ViewMode } from "./settings.ts";

// Ported from v4.0's `GeometryIcons.tsx` and `ViewIcons.tsx`, unchanged: on Lucide's 24×24 grid with
// its 2px round strokes, solid for chords, faint for what they're laid out along or a trail.

type SvgProps = ComponentProps<"svg">;

function Icon({ children, ...props }: SvgProps) {
  return (
    <svg
      aria-hidden
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={2}
      viewBox="0 0 24 24"
      {...props}
    >
      {children}
    </svg>
  );
}

function Faint(props: ComponentProps<"path">) {
  return <path opacity={0.55} strokeWidth={1.5} {...props} />;
}

function Dot({ x, y, r = 1.7 }: { x: number; y: number; r?: number }) {
  return <circle cx={x} cy={y} fill="currentColor" r={r} stroke="none" />;
}

/** Chord roots along the baseline and tip heights: valence up or down from it. */
const PARALLEL = [
  [4, 5],
  [8, 16.5],
  [12, 7.5],
  [16, 20],
  [20, 9.5],
];
/** The highest and lowest tips on the one line all chords share. */
const LINEAR = [3.5, 20.5];
/** Chord tips, each on its own diameter, one way along it or the other from the centre: rays of uneven length. */
const DIAMETRIC = [
  [2.68, 10.15],
  [16.99, 15.33],
  [7.56, 5.35],
  [13.76, 20.83],
  [13.07, 6.61],
  [7.83, 18.24],
  [19.48, 7],
  [7.1, 12.98],
];
/** The radial chords' tips, joined round: a ring bulging in and out with the valences. */
const RADIAL = Array.from({ length: 96 }, (_, i) => {
  const a = (i / 96) * 2 * Math.PI;
  const r = 7.5 + 1.1 * Math.sin(8 * a + 0.4) + 0.4 * Math.sin(3 * a);
  return `${(12 + Math.cos(a) * r).toFixed(2)} ${(12 + Math.sin(a) * r).toFixed(2)}`;
});
/** Particles, in three groups. */
const PARTICLES = [
  [5, 6],
  [9.5, 5],
  [6.5, 10],
  [15, 4],
  [19, 6.5],
  [16, 9.5],
  [8.5, 18],
  [12.5, 15.5],
  [15, 19.5],
  [11, 21],
];

function ParallelIcon(props: SvgProps) {
  return (
    <Icon {...props}>
      <Faint d="M2 12L22 12" />
      {PARALLEL.map(([x, y]) => (
        <path d={`M${x} 12L${x} ${y}`} key={x} />
      ))}
    </Icon>
  );
}

function LinearIcon(props: SvgProps) {
  return (
    <Icon {...props}>
      <Faint d="M6 12L18 12" />
      <path d={`M12 ${LINEAR[0]}L12 ${LINEAR[1]}`} />
    </Icon>
  );
}

function DiametricIcon(props: SvgProps) {
  return (
    <Icon {...props}>
      {DIAMETRIC.map(([x, y]) => (
        <path d={`M12 12L${x} ${y}`} key={`${x},${y}`} />
      ))}
    </Icon>
  );
}

function RadialIcon(props: SvgProps) {
  return (
    <Icon {...props}>
      <circle cx={12} cy={12} opacity={0.55} r={7.5} strokeWidth={1.5} />
      <path d={`M${RADIAL.join("L")}Z`} />
    </Icon>
  );
}

function ParticleIcon(props: SvgProps) {
  return (
    <Icon {...props}>
      {PARTICLES.map(([x, y]) => (
        <Dot key={`${x},${y}`} x={x} y={y} />
      ))}
    </Icon>
  );
}

/** Each geometry as the time slice shows it. */
export function GeometryIcon({ geometry, ...props }: SvgProps & { geometry: GeoMode }) {
  switch (geometry) {
    case "parallel":
      return <ParallelIcon {...props} />;
    case "linear":
      return <LinearIcon {...props} />;
    case "diametric":
      return <DiametricIcon {...props} />;
    case "radial":
      return <RadialIcon {...props} />;
    case "particle":
      return <ParticleIcon {...props} />;
  }
}

/** Cursor tips, front-on: uneven lengths, so the spokes read as valences, not sun rays. */
const SLICE_TIPS = [
  [13.56, 3.14],
  [17.17, 10.12],
  [18.13, 17.14],
  [11.22, 16.43],
  [4.95, 14.57],
  [7.4, 8.14],
];
/** The same, turned to face right, and where each trail ends on its way to a vanishing point on the left. */
const TURNED = [
  [16.64, 3.31, 6.94, 8.7],
  [18.13, 10.16, 7.51, 11.3],
  [18.52, 17.04, 7.66, 13.92],
  [15.68, 16.34, 6.58, 13.65],
  [13.1, 14.51, 5.6, 12.95],
  [14.11, 8.22, 5.98, 10.56],
];
/** Cursor heights side-on, where the spokes collapse onto the ring's edge. */
const SIDE_HEIGHTS = [4.5, 9, 14, 18.5];

// One object from three sides: chords radiating from a centre, a dot for each one's cursor (now), a
// faint line for its trail (the past). As in the visualiser, the now plane faces right and trails run left.

function TimeSliceIcon(props: SvgProps) {
  return (
    <Icon {...props}>
      {SLICE_TIPS.map(([x, y]) => (
        <g key={`${x},${y}`}>
          <path d={`M12 12L${x} ${y}`} />
          <Dot x={x} y={y} />
        </g>
      ))}
    </Icon>
  );
}

function TimeSeriesIcon(props: SvgProps) {
  return (
    <Icon {...props}>
      <Faint d="M19 2L19 22" />
      {SIDE_HEIGHTS.map((y) => (
        <g key={y}>
          <Faint d={`M19 ${y}L4 ${y}`} />
          <Dot x={19} y={y} />
        </g>
      ))}
    </Icon>
  );
}

function PerspectiveIcon(props: SvgProps) {
  return (
    <Icon {...props}>
      {TURNED.map(([x, y, tx, ty]) => (
        <Faint d={`M${x} ${y}L${tx} ${ty}`} key={`${x},${y}`} />
      ))}
      {TURNED.map(([x, y]) => (
        <g key={`${x},${y}`}>
          <path d={`M16 12L${x} ${y}`} />
          <Dot r={1.5} x={x} y={y} />
        </g>
      ))}
    </Icon>
  );
}

/** Each view: the time slice face on, the time series side on, and 3d. */
export function ViewIcon({ view, ...props }: SvgProps & { view: ViewMode }) {
  switch (view) {
    case "2d":
      return <TimeSliceIcon {...props} />;
    case "2d-ts":
      return <TimeSeriesIcon {...props} />;
    case "3d":
      return <PerspectiveIcon {...props} />;
  }
}
