import { useState } from "react";
import { unlockAudio } from "@workspace/ui/lib/audio";
import { useWakeLock } from "@workspace/ui/hooks/effects/use-wake-lock";
import { useInterval } from "../../hooks/effects/useInterval.ts";
import { useOnChange } from "../../hooks/effects/useOnChange.ts";
import type { Activity, IdleSettings } from "../lib/activity.ts";
import {
  baselineValence,
  calibrate,
  statusOf,
  touchBaselineValence,
  touchEnds,
} from "../lib/baselines.ts";
import type { BaselineStatus, Calibration, TouchEnds } from "../lib/baselines.ts";
import { createQuantizer, DEFAULT_LEVELS } from "../lib/levels.ts";
import type { Levels } from "../lib/levels.ts";
import { createSender, SEND_MS } from "../lib/sender.ts";
import type { Valence } from "../lib/sender.ts";
import type { Detection } from "../lib/valence.ts";
import { useActivity } from "./useActivity.ts";
import { useBaselines } from "./useBaselines.ts";
import type { Tilt } from "./useTilt.ts";
import { useTilt } from "./useTilt.ts";

export interface ValenceRemoteOptions {
  /** How the phone reads as valence. Touch also works on desktop. */
  detection: Detection;
  /** How finely valence is sent (see `Levels`); DEFAULT_LEVELS (steps of 0.01) unless given. */
  levels?: Levels;
  /** Snapped to `levels`, sent only when it changes and at most every ~50 ms; null when it can't tell. */
  onValence?: (valence: Valence) => void;
  /** On mount and whenever it changes: `arrived`, then `active` or `idle` (see `Activity`). */
  onActivity?: (activity: Activity) => void;
  /** When a tilt remote counts as idle, over DEFAULT_IDLE; read once on mount. */
  idle?: Partial<IdleSettings>;
  /** Keep the screen awake while running, via the Wake Lock API. */
  keepAwake?: boolean;
  /**
   * A request to calibrate (see `Calibration`), taken once per new object: the current detection's high or low becomes how
   * the phone is held now (or where the finger is, or last was), or both are forgotten.
   */
  calibration?: CalibrationRequest | null;
  /** On mount and whenever it changes: which of the current detection's ends are calibrated. */
  onBaseline?: (status: BaselineStatus) => void;
}

/** One request to calibrate; pass a new object for each, even to repeat one. */
export interface CalibrationRequest {
  set: Calibration;
}

export interface ValenceRemoteState {
  /** Whether `start` has been called. Nothing is read or sent before. */
  started: boolean;
  /** Starts the remote. Call it from a tap: it asks for motion access and unlocks audio, which iOS only allows from one. */
  start: () => void;
  /**
   * Readies the remote for `next` from a tap: a tilt mode asks for motion access, which iOS only
   * allows from one. Pass `next` back in as `detection` to switch; any switch, picked here or not,
   * starts reading afresh.
   */
  prepare: (next: Detection) => void;
  /** The current detection's valence, unthrottled and unsnapped, so what shows it moves smoothly; null when it can't tell. */
  valence: Valence;
  /** `valence` snapped to `levels`, as it's sent (unthrottled). */
  snapped: Valence;
  activity: Activity;
  /** Which way is up, read whenever started and not in touch mode. */
  tilt: Tilt;
  /** True when the screen was meant to stay awake but couldn't be kept so. */
  wakeLockLost: boolean;
  /**
   * Touch mode's input: a finger at `y` (0 top, 1 bottom), or lifted (`y` null), and where its +1 (`high`) and −1 (`low`)
   * are, as calibrated or the defaults.
   */
  touch: { y: number | null; press: (y: number) => void; release: () => void; ends: TouchEnds };
}

/** A phone as a valence remote, with no UI: reads it in the chosen detection, throttles what's sent, and tracks activity. */
export function useValenceRemote({
  detection,
  levels = DEFAULT_LEVELS,
  onValence,
  onActivity,
  idle,
  keepAwake = true,
  calibration,
  onBaseline,
}: ValenceRemoteOptions): ValenceRemoteState {
  const [started, setStarted] = useState(false);
  const [valence, setValence] = useState<Valence>(null);
  const [snapped, setSnapped] = useState<Valence>(null);
  const [touchY, setTouchY] = useState<number | null>(null);
  // Where the finger is or last was, for calibrating touch after it's lifted.
  const [lastTouchY, setLastTouchY] = useState<number | null>(null);
  const [baselines, setBaselines] = useBaselines();
  const [sender] = useState(createSender);
  const [quantizer, setQuantizer] = useState(() => ({ levels, quantize: createQuantizer(levels) }));
  if (quantizer.levels !== levels) {
    setQuantizer({ levels, quantize: createQuantizer(levels) });
  }
  const isTouch = detection === "touch";
  const wakeLock = useWakeLock(started && keepAwake);
  const { activity, tracker } = useActivity(started, onActivity, idle);

  const emit = (out: Valence | undefined) => {
    if (out !== undefined) {
      onValence?.(out);
    }
  };

  const report = (v: Valence) => {
    const out = quantizer.quantize(v);
    setValence(v);
    setSnapped(out);
    emit(sender.update(out, performance.now()));
  };

  const tilt = useTilt(started && !isTouch, (up) => {
    tracker.tilt(up, performance.now());
    if (detection !== "touch") {
      report(baselineValence(detection, baselines[detection], up));
    }
  });

  useOnChange(calibration, (request) => {
    if (request) {
      setBaselines(
        calibrate(baselines, request.set, detection, { fingerY: lastTouchY, up: tilt.up }),
      );
    }
  });

  const status = statusOf(baselines, detection);
  useOnChange(`${status.high}/${status.low}`, () => onBaseline?.(status));

  useInterval(() => emit(sender.flush(performance.now())), SEND_MS, started);

  /** Starts reading afresh in a mode; tilt counts as active for a moment while readings arrive. */
  const begin = (next: Detection) => {
    if (next !== "touch") {
      tracker.poke(performance.now());
    }
    setTouchY(null);
    setLastTouchY(null);
    report(null);
  };

  /**
   * The start tap is the one gesture every mode gets, so it asks for everything the remote may need
   * later, whatever the mode: motion access (so a switch to tilt needn't come back here) and audio.
   */
  const start = () => {
    void tilt.requestPermission();
    unlockAudio();
    begin(detection);
    setStarted(true);
  };

  /** Asking again for motion access is a no-op once granted. */
  const prepare = (next: Detection) => {
    if (next !== "touch") {
      void tilt.requestPermission();
    }
  };

  // A switch from outside, such as the emcee's, comes with no tap: the start tap already asked for motion access.
  useOnChange(detection, (next) => {
    if (started) {
      begin(next);
    }
  });

  const press = (y: number) => {
    tracker.touch(true);
    setTouchY(y);
    setLastTouchY(y);
    report(touchBaselineValence(baselines.touch, y));
  };

  /** A lifted finger leaves no valence. */
  const release = () => {
    tracker.touch(false);
    setTouchY(null);
    report(null);
  };

  return {
    activity,
    prepare,
    snapped,
    start,
    started,
    tilt,
    touch: { ends: touchEnds(baselines.touch), press, release, y: touchY },
    valence,
    wakeLockLost: keepAwake && !wakeLock.acquired,
  };
}
