import { TriangleAlertIcon } from "lucide-react";
import { Alert, AlertDescription } from "@workspace/ui/components/shadcn/alert";
import type { PointerEvent, ReactNode } from "react";
import type { AxisLabels } from "../lib/axisLabels.ts";
import { formatValence, valenceColor } from "../lib/valenceColor.ts";
import { inkFor } from "./ink.ts";
import { ValenceBar } from "./ValenceBar.tsx";
import type { BarVariant } from "./BarTracks.tsx";
import type { BarPosition } from "./ValenceBar.tsx";

/** Whether the screen's colour follows the raw reading (`continuous`) or the level sent (`discrete`). */
export type BackgroundMode = "continuous" | "discrete";

export const BACKGROUND_MODES: ReadonlyArray<BackgroundMode> = ["continuous", "discrete"];

export function isBackgroundMode(value: unknown): value is BackgroundMode {
  return BACKGROUND_MODES.some((mode) => mode === value);
}

interface RemoteScreenProps {
  valence: number | null;
  /** The valence snapped to the levels sent, for the bar's bright fill; `valence` when not given. */
  snapped?: number | null;
  /** Show the valence as a number in the middle. */
  showNumeric?: boolean;
  /** Which edge the valence bar runs along. */
  barPosition?: BarPosition;
  /** How the bar shows the raw reading against the level sent. */
  barVariant?: BarVariant;
  /** Words beside the bar's ends (and middle), or none. */
  axisLabels?: AxisLabels | null;
  /** Fill with the idle colour (see `valenceColor`). */
  idle?: boolean;
  /** Colour the screen by the level sent (default) or by the raw reading. */
  background?: BackgroundMode;
  instruction: string;
  /** Shown in place of the instruction card: a picture, tinted to sit over the colour behind it. */
  illustration?: ReactNode;
  notes: Array<string>;
  /** Badges for the top-left corner, or none. */
  badges?: ReactNode;
  /** Controls for the top-right corner, or none. Pointers on them don't reach `onPointer`. */
  controls?: ReactNode;
  onPointer?: (y: number, event: PointerEvent<HTMLDivElement>) => void;
  /** A finger lifted, or the browser took the pointer away. */
  onRelease?: () => void;
  children?: ReactNode;
}

/**
 * Fades into no valence or idle; a discrete colour also eases between levels, at the bar's pace.
 * Otherwise none: CSS takes the transition from the new state, so the colour still follows a moving
 * finger or tilt at once.
 */
function transitionFor(shown: number | null, idle: boolean, background: BackgroundMode): string {
  if (shown === null || idle) {
    return "transition-colors duration-300";
  }
  return background === "discrete" ? "transition-colors duration-300 ease-out" : "";
}

/** Keeps a pointer on the controls from reading as touch. */
function stop(event: PointerEvent) {
  event.stopPropagation();
}

/** Where the corners sit, clear of the bar's labels when they run along that corner's edge. */
type Clearance = "none" | BarPosition;

const BADGES_INSET: Record<Clearance, string> = {
  left: "pt-[max(1rem,env(safe-area-inset-top))] pl-[calc(max(1rem,env(safe-area-inset-left))+1.25rem)]",
  none: "pt-[max(1rem,env(safe-area-inset-top))] pl-[max(1rem,env(safe-area-inset-left))]",
  top: "pt-[calc(max(1rem,env(safe-area-inset-top))+1.25rem)] pl-[max(1rem,env(safe-area-inset-left))]",
};

const CONTROLS_INSET: Record<Clearance, string> = {
  left: "pt-[max(1rem,env(safe-area-inset-top))]",
  none: "pt-[max(1rem,env(safe-area-inset-top))]",
  top: "pt-[calc(max(1rem,env(safe-area-inset-top))+1.25rem)]",
};

function share(event: PointerEvent<HTMLDivElement>): number {
  const rect = event.currentTarget.getBoundingClientRect();
  return Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height));
}

/**
 * The running remote: the whole screen in the valence's colour, a thin bar along one edge for where
 * it sits from −1 to +1 (with any axis labels), any badges top left and controls top right, an optional readout,
 * the instruction on a card (or an illustration in its place), and any notes as banners.
 */
export function RemoteScreen({
  valence,
  snapped = valence,
  showNumeric = false,
  barPosition = "top",
  barVariant,
  axisLabels,
  idle = false,
  background = "discrete",
  instruction,
  illustration,
  notes,
  badges,
  controls,
  onPointer,
  onRelease,
  children,
}: RemoteScreenProps) {
  const clearance: Clearance = axisLabels ? barPosition : "none";
  const handle = (event: PointerEvent<HTMLDivElement>) => onPointer?.(share(event), event);
  const shown = background === "discrete" ? snapped : valence;

  return (
    <div
      className={`absolute inset-0 touch-none text-white select-none ${transitionFor(shown, idle, background)}`}
      data-testid="valence-remote"
      onContextMenu={(event) => event.preventDefault()}
      onPointerDown={handle}
      onPointerCancel={onRelease}
      onPointerMove={handle}
      onPointerUp={onRelease}
      style={{ backgroundColor: valenceColor(shown, idle) }}
    >
      <ValenceBar
        idle={idle}
        labels={axisLabels}
        position={barPosition}
        snapped={snapped}
        valence={valence}
        variant={barVariant}
      />
      {children}
      {badges && (
        <div className={`pointer-events-none absolute top-0 left-0 p-4 ${BADGES_INSET[clearance]}`}>
          <div className="flex items-center gap-2 rounded-full bg-background px-3 py-1.5 text-foreground shadow-xs ring-1 ring-border">
            {badges}
          </div>
        </div>
      )}
      {controls && (
        <div
          className={`absolute top-0 right-0 p-4 pr-[max(1rem,env(safe-area-inset-right))] ${CONTROLS_INSET[clearance]}`}
          onPointerDown={stop}
          onPointerMove={stop}
          onPointerUp={stop}
        >
          {controls}
        </div>
      )}
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center">
        {/* The readout hangs above the instruction, so showing it doesn't move the instruction. */}
        <div className="relative">
          {showNumeric && (
            <output
              aria-label="Valence"
              className={`absolute bottom-full left-1/2 mb-3 -translate-x-1/2 font-mono text-5xl whitespace-nowrap tabular-nums ${inkFor(idle).picture}`}
            >
              {formatValence(valence)}
            </output>
          )}
          {illustration ?? (
            <div className="max-w-sm rounded-lg bg-background/85 px-4 py-2 text-sm text-foreground ring-1 ring-border backdrop-blur">
              {instruction}
            </div>
          )}
        </div>
        {notes.map((note) => (
          <Alert className="max-w-sm text-left" key={note}>
            <TriangleAlertIcon />
            <AlertDescription>{note}</AlertDescription>
          </Alert>
        ))}
      </div>
    </div>
  );
}
