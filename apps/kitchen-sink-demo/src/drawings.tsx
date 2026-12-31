import type { ReactNode } from "react";

/** The panel every drawing sits on: one size, one stroke, and greys from the theme. */
function Frame({ children }: { children: ReactNode }) {
  return (
    <svg
      aria-hidden
      className="aspect-video w-full bg-muted text-muted-foreground"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={2}
      viewBox="0 0 160 90"
    >
      {children}
    </svg>
  );
}

type Point = [x: number, y: number];

function Dots({ at }: { at: Array<Point> }) {
  return at.map(([x, y]) => <circle key={`${x},${y}`} cx={x} cy={y} fill="currentColor" r={4} />);
}

/**
 * A row for each value, to the left of a centre line when it's negative and to the right when not, with
 * a minus, a neutral circle and a plus under them.
 */
function Bars({ top, values }: { top: number; values: Array<number> }) {
  const bottom = top + values.length * 10;
  return (
    <>
      <path d={`M80 ${top - 6}V${bottom}`} />
      <path d={`M39 ${bottom + 12}h10M111 ${bottom + 12}h10M116 ${bottom + 7}v10`} />
      <circle cx={80} cy={bottom + 12} r={4} />
      {values.map((value, row) => (
        <rect
          key={value}
          fill="currentColor"
          height={6}
          rx={1}
          width={Math.abs(value)}
          x={80 + Math.min(value, 0)}
          y={top + row * 10}
        />
      ))}
    </>
  );
}

export function CounterDrawing() {
  return (
    <Frame>
      <rect height={50} rx={12} width={80} x={40} y={20} />
      <path d="M61 45h16M69 37v16M91 38l8-6v26" />
    </Frame>
  );
}

export function ArrivalsDrawing() {
  return (
    <Frame>
      {[25, 45, 65].flatMap((y, row) =>
        [40, 60, 80, 100, 120].map((x, column) => (
          <circle
            key={`${x},${y}`}
            cx={x}
            cy={y}
            fill={row * 5 + column < 11 ? "currentColor" : "none"}
            r={5}
          />
        )),
      )}
    </Frame>
  );
}

/** The room's map, with a circle swept over it that lights up two people's phones. */
export function SeatMapDrawing() {
  return (
    <Frame>
      <path d="M60 64L45 30L80 22L115 34L98 66L60 64L80 22L98 66" />
      {[
        [45, 30],
        [80, 22],
        [115, 34],
      ].map(([x, y]) => (
        <circle key={x} className="fill-muted" cx={x} cy={y} r={4} />
      ))}
      <ellipse cx={79} cy={65} fill="currentColor" fillOpacity={0.15} rx={36} ry={18} />
      <Dots
        at={[
          [60, 64],
          [98, 66],
        ]}
      />
    </Frame>
  );
}

export function MatchmakingDrawing() {
  return (
    <Frame>
      <g fill="currentColor">
        <circle cx={34} cy={38} r={5} />
        <circle cx={27} cy={52} r={5} />
        <circle cx={41} cy={52} r={5} />
        <path d="M75 33h10v10h-10zM68 47h10v10h-10zM82 47h10v10h-10z" />
        <path d="M126 32l5 10h-10zM119 47l5 10h-10zM133 47l5 10h-10z" />
      </g>
    </Frame>
  );
}

export function ValenceDrawing() {
  return (
    <Frame>
      <Bars top={14} values={[-38, 26, 48, -16, 36]} />
    </Frame>
  );
}

export function ValenceStatementsDrawing() {
  return (
    <Frame>
      <rect height={22} rx={4} width={100} x={30} y={5} />
      <path d="M40 13h80M40 20h48" />
      <Bars top={38} values={[34, -22, 46]} />
    </Frame>
  );
}

export function ValenceCanvasDrawing() {
  return (
    <Frame>
      <rect height={74} rx={8} width={110} x={25} y={8} />
      <path d="M116 20h10M121 15v10M34 70h10" />
      <circle cx={121} cy={70} r={4} />
      <Dots
        at={[
          [98, 26],
          [84, 36],
          [104, 42],
          [56, 58],
          [88, 64],
        ]}
      />
    </Frame>
  );
}

/** A video, playing, beside the canvas with everyone's fingers on it. */
export function ValenceWatchPartyDrawing() {
  return (
    <Frame>
      <rect height={56} rx={4} width={84} x={14} y={17} />
      <path d="M50 35l16 10-16 10z" fill="currentColor" />
      <rect height={56} rx={4} width={40} x={106} y={17} />
      <Dots
        at={[
          [132, 30],
          [120, 38],
          [134, 46],
          [118, 60],
        ]}
      />
    </Frame>
  );
}

export function ImageCanvasDrawing() {
  return (
    <Frame>
      <rect height={74} rx={4} width={110} x={25} y={8} />
      <path d="M25 68l32-28 22 20 16-14 40 28" />
      <circle cx={112} cy={26} r={8} />
      <Dots
        at={[
          [48, 26],
          [60, 58],
          [72, 38],
          [88, 28],
          [108, 66],
        ]}
      />
    </Frame>
  );
}

export function TldrawDrawing() {
  return (
    <Frame>
      <path d="M28 58c6-26 16-30 18-14s-4 26 6 22 10-30 20-26 2 24 14 20" />
      <rect height={28} rx={2} width={40} x={92} y={16} />
      <path d="M92 58l20 7-9 4-4 9z" fill="currentColor" />
    </Frame>
  );
}
