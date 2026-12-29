import { useAudioRunning } from "@workspace/ui/hooks/effects/use-audio-running";
import { unlockedAudio } from "@workspace/ui/lib/audio";
import { useEffect, useRef } from "react";
import type { Scrub } from "../../scrub.ts";

/** How quickly the tone fades out as it stops, so it doesn't click; and the same at the least for any change. */
const FADE_S = 0.02;
/** `setTargetAtTime` nears its target by its time constant: three of them get it 95% there. */
const CONSTANTS = 3;
const STOP_AFTER_S = FADE_S * 8;

interface Playing {
  context: AudioContext;
  oscillator: OscillatorNode;
  gain: GainNode;
}

/** A silent oscillator, already running. A triangle, whose overtones carry on a phone's small speaker. */
function start(context: AudioContext): Playing {
  const oscillator = new OscillatorNode(context, { type: "triangle" });
  const gain = new GainNode(context, { gain: 0 });
  oscillator.connect(gain).connect(context.destination);
  oscillator.start();
  return { context, oscillator, gain };
}

function stop({ context, oscillator, gain }: Playing): void {
  const now = context.currentTime;
  gain.gain.setTargetAtTime(0, now, FADE_S);
  oscillator.addEventListener("ended", () => {
    oscillator.disconnect();
    gain.disconnect();
  });
  oscillator.stop(now + STOP_AFTER_S);
}

/**
 * Plays one tone while it's on and mounted, as loud as `level` (0 to 1) says, following it over
 * `glideMs`. The level is squared, as ears hear loudness, so it falls away evenly. Returns whether this
 * page can play sound: if not, `unlockAudio` from a tap.
 */
export function useTone(
  { on, hz, maxVolume }: Scrub["tone"],
  level: number,
  glideMs: number,
): boolean {
  const running = useAudioRunning();
  const playing = useRef<Playing | null>(null);

  useEffect(() => {
    const context = unlockedAudio();
    if (!on || !running || !context) {
      return;
    }
    const started = start(context);
    playing.current = started;
    return () => {
      playing.current = null;
      stop(started);
    };
  }, [on, running]);

  // After the effect above, so a tone that has just started takes these too.
  useEffect(() => {
    if (!playing.current) {
      return;
    }
    const { context, oscillator, gain } = playing.current;
    const constant = Math.max(FADE_S, glideMs / 1000 / CONSTANTS);
    oscillator.frequency.setTargetAtTime(hz, context.currentTime, FADE_S);
    gain.gain.setTargetAtTime(level ** 2 * maxVolume, context.currentTime, constant);
  }, [on, running, hz, maxVolume, level, glideMs]);

  return running;
}
