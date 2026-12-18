import { TriangleAlertIcon } from "lucide-react";
import { Alert, AlertDescription } from "@workspace/ui/components/shadcn/alert";
import type { PointerEvent, ReactNode } from "react";
import type { AxisLabels } from "../lib/axisLabels.ts";
import { useFollow } from "../../hooks/effects/useFollow.ts";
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
  /**
   * Leave the top 3rem to a header floating over the screen (`PhoneHeader overlaid`): a bar along
   * the left edge starts below it.
   */
  belowHeader?: boolean;
  onPointer?: (y: number, event: PointerEvent<HTMLDivElement>) => void;
  /** A finger lifted, or the browser took the pointer away. */
  onRelease?: () => void;
  children?: ReactNode;
}

/**
 * Fades into no valence or idle. Otherwise none: the colour is drawn from the followed valence
 * each frame (see `useFollow`), and CSS takes the transition from the new state.
 */
function transitionFor(shown: number | null, idle: boolean): string {
  return shown === null || idle ? "transition-colors duration-300" : "";
}

function share(event: PointerEvent<HTMLDivElement>): number {
  const rect = event.currentTarget.getBoundingClientRect();
  return Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height));
}

/**
 * The running remote: the whole screen in the valence's colour, a thin bar along one edge for where
 * it sits from −1 to +1 (with any axis labels), an optional readout, the instruction on a card (or
 * an illustration in its place), and any notes as banners.
 */
export function RemoteScreen({
  valence,
  snapped = valence,
  showNumeric = false,
  barPosition = "bottom",
  barVariant,
  axisLabels,
  idle = false,
  background = "discrete",
  instruction,
  illustration,
  notes,
  belowHeader = false,
  onPointer,
  onRelease,
  children,
}: RemoteScreenProps) {
  const handle = (event: PointerEvent<HTMLDivElement>) => onPointer?.(share(event), event);
  /**
   * Holds the pointer as a touchscreen holds a finger, so a mouse dragged off the screen still
   * moves the reading (pinned to the nearer end) and still lets go when released out there.
   */
  const press = (event: PointerEvent<HTMLDivElement>) => {
    if (onPointer) {
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    handle(event);
  };
  // The bar and the colour glide to each reading; the readout and what's sent don't.
  const drawnValence = useFollow(valence);
  const drawnSnapped = useFollow(snapped);
  const shown = background === "discrete" ? drawnSnapped : drawnValence;

  return (
    <div
      className={`absolute inset-0 touch-none text-white select-none ${transitionFor(shown, idle)}`}
      data-testid="valence-remote"
      onContextMenu={(event) => event.preventDefault()}
      onLostPointerCapture={onRelease}
      onPointerDown={press}
      onPointerCancel={onRelease}
      onPointerMove={handle}
      onPointerUp={onRelease}
      style={{ backgroundColor: valenceColor(shown, idle) }}
    >
      {children}
      <div
        className={`pointer-events-none absolute inset-x-0 bottom-0 ${belowHeader ? "top-12" : "top-0"}`}
      >
        <ValenceBar
          idle={idle}
          labels={axisLabels}
          position={barPosition}
          snapped={drawnSnapped}
          valence={drawnValence}
          variant={barVariant}
        />
      </div>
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
