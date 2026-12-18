import { CycleButton } from "@workspace/ui/components/cycle-button";
import { FROSTED } from "@workspace/ui/components/emcee-layout";
import { StartScreen } from "@workspace/ui/components/start-screen";
import type { PointerEvent, ReactNode } from "react";
import type { OrientationStatus } from "../hooks/effects/useDeviceOrientation.ts";
import type { BarVariant } from "./components/BarTracks.tsx";
import type { BackgroundMode } from "./components/RemoteScreen.tsx";
import type { BarPosition } from "./components/ValenceBar.tsx";
import type { AxisLabels } from "./lib/axisLabels.ts";
import { FlipIllustration } from "./components/FlipIllustration.tsx";
import { inkFor } from "./components/ink.ts";
import { RemoteScreen } from "./components/RemoteScreen.tsx";
import { TouchGuides } from "./components/TouchGuides.tsx";
import { useValenceRemote } from "./hooks/useValenceRemote.ts";
import type { ValenceRemoteOptions } from "./hooks/useValenceRemote.ts";
import {
  DETECTION_NAMES,
  flipInstruction,
  INSTRUCTIONS,
  ORIENTATION_NOTES,
} from "./lib/instructions.ts";
import { DETECTIONS } from "./lib/valence.ts";
import type { Detection } from "./lib/valence.ts";

export interface ValenceRemoteProps extends Partial<ValenceRemoteOptions> {
  /** Snapped to `levels`, sent only when it changes and at most every ~50 ms; null when it can't tell. */
  onValence: (valence: number | null) => void;
  /** Turn the screen the idle badge's yellow while idle, so it shows on the phone too. */
  tintWhenIdle?: boolean;
  /** Show the valence as a number, and touch mode's ends as +1 and −1. */
  showNumeric?: boolean;
  /** Which edge the valence bar runs along: `bottom` (default) or `left`. */
  barPosition?: BarPosition;
  /**
   * How the bar shows the raw reading against the level sent: `continuous` (default) for the raw
   * reading only; `discrete` for the level sent only; `double` for two bars, the snapped one
   * outermost; or `overlay` for one, the raw reading laid over the snapped.
   */
  barVariant?: BarVariant;
  /** Colour the screen by the level sent (`discrete`, default) or by the raw reading (`continuous`). */
  background?: BackgroundMode;
  /** Words beside the valence bar's ends (and middle), or none. */
  axisLabels?: AxisLabels | null;
  /**
   * Called with the detection the holder picks from the detection control. Without it there's no
   * control. The new detection takes effect once passed back in.
   */
  onPickDetection?: (detection: Detection) => void;
  /**
   * A header floating over the start and running screens, such as `PhoneHeader overlaid`, given
   * the detection control to place (null without `onPickDetection`). A bar along the left edge
   * starts below it. Put the remote in a positioned flex box, as the header's own docs say.
   */
  header?: (detectionControl: ReactNode) => ReactNode;
}

const DETECTION_OPTIONS = DETECTIONS.map((value) => ({ value, ...DETECTION_NAMES[value] }));

/** On the overlaid header's frosted tiles, in both themes, rather than an outline button's own. */
const FROSTED_BUTTON = `${FROSTED} border-transparent hover:bg-background/90 dark:border-transparent dark:bg-background/70 dark:hover:bg-background/90`;

const START_WARNINGS: Partial<Record<OrientationStatus, string>> = {
  insecure: "Tilt needs a secure (https) page, and this one isn’t.",
  unsupported: "This browser can’t read tilt.",
};

function notesFor(touch: boolean, status: OrientationStatus, wakeLockLost: boolean): Array<string> {
  const orientationNote = touch ? null : ORIENTATION_NOTES[status];
  return [orientationNote, wakeLockLost ? "The screen may sleep." : null].filter(
    (note) => note !== null,
  );
}

/**
 * The start screen's warning, or null to show the start screen without one, or undefined once running.
 * It also comes back when switched to tilt (by a prop) before motion access was asked for.
 */
function startScreenWarning(
  started: boolean,
  touch: boolean,
  status: OrientationStatus,
): string | null | undefined {
  if (touch) {
    return started ? undefined : null;
  }
  if (started && status !== "needs-permission") {
    return undefined;
  }
  return START_WARNINGS[status] ?? null;
}

/**
 * Turns a phone into a remote: its orientation (or a finger's height) as a valence from −1 to +1.
 * The screens for `useValenceRemote`, which does the reading without them.
 */
export function ValenceRemote({
  tintWhenIdle = false,
  showNumeric = false,
  barPosition,
  barVariant,
  background,
  axisLabels,
  detection = "flip",
  onPickDetection,
  header,
  ...options
}: ValenceRemoteProps) {
  const remote = useValenceRemote({ ...options, detection });
  const touch = detection === "touch";

  const pick = (next: Detection) => {
    remote.prepare(next);
    onPickDetection?.(next);
  };

  const onPointer = (y: number, event: PointerEvent<HTMLDivElement>) => {
    if (event.type === "pointerdown" || event.buttons > 0) {
      remote.touch.press(y);
    }
  };

  const idle = tintWhenIdle && remote.activity === "idle";
  const warning = startScreenWarning(remote.started, touch, remote.tilt.status);
  const illustrate = (className: string) =>
    detection === "flip" ? (
      <FlipIllustration className={className} label={flipInstruction(axisLabels)} />
    ) : undefined;
  const overlay = header?.(
    onPickDetection && (
      <CycleButton
        aria-label="Detection"
        className={FROSTED_BUTTON}
        onValueChange={pick}
        options={DETECTION_OPTIONS}
        value={detection}
      />
    ),
  );
  if (warning !== undefined) {
    return (
      <>
        <StartScreen
          title="Valence remote"
          illustration={illustrate("size-32 text-muted-foreground")}
          instruction={INSTRUCTIONS[detection]}
          onStart={remote.start}
          startLabel="Tap to start"
          warning={warning}
        />
        {overlay}
      </>
    );
  }

  return (
    <>
      <RemoteScreen
        axisLabels={axisLabels}
        barPosition={barPosition}
        barVariant={barVariant}
        background={background}
        belowHeader={header !== undefined}
        idle={idle}
        illustration={illustrate(`size-40 ${inkFor(idle).picture}`)}
        instruction={INSTRUCTIONS[detection]}
        snapped={remote.snapped}
        notes={notesFor(touch, remote.tilt.status, remote.wakeLockLost)}
        onPointer={touch ? onPointer : undefined}
        onRelease={touch ? remote.touch.release : undefined}
        showNumeric={showNumeric}
        valence={remote.valence}
      >
        {touch && (
          <TouchGuides
            ends={remote.touch.ends}
            fingerY={remote.touch.y}
            idle={idle}
            showLabels={showNumeric}
          />
        )}
      </RemoteScreen>
      {overlay}
    </>
  );
}
