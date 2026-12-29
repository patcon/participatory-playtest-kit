import { useAudioRunning } from "@workspace/ui/hooks/effects/use-audio-running";
import { unlockedAudio } from "@workspace/ui/lib/audio";
import { useEffect, useRef } from "react";
import type { Scrub } from "../../scrub.ts";
import type { Voice } from "../../sound/voice.ts";
import { VOICES } from "../../sound/voices.ts";

/** How quickly a sound fades out as it stops, so it doesn't click; and the same at the least for any change. */
const FADE_S = 0.02;
/** `setTargetAtTime` nears its target by its time constant: three of them get it 95% there. */
const CONSTANTS = 3;
const STOP_AFTER_MS = FADE_S * 8 * 1000;

interface Playing {
  context: AudioContext;
  volume: GainNode;
  voice: Voice;
}

function start(context: AudioContext, kind: Scrub["sound"]["kind"]): Playing {
  // Strikes that overlap can add up to more than a speaker has.
  const limiter = new DynamicsCompressorNode(context, {
    attack: 0.003,
    knee: 0,
    ratio: 20,
    release: 0.25,
    threshold: -3,
  });
  const volume = new GainNode(context, { gain: 0 });
  volume.connect(limiter).connect(context.destination);
  return { context, volume, voice: VOICES[kind](context, volume) };
}

function stop({ context, volume, voice }: Playing): void {
  volume.gain.setTargetAtTime(0, context.currentTime, FADE_S);
  setTimeout(() => {
    voice.stop();
    volume.disconnect();
  }, STOP_AFTER_MS);
}

/**
 * Plays this phone's part of the room's sound while it's on and mounted, as near as `level` (0 to 1)
 * says, following it over `glideMs`. Returns whether this page can play sound: if not, `unlockAudio`
 * from a tap.
 */
export function useSound(
  { on, kind, hz, maxVolume }: Scrub["sound"],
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
    const started = start(context, kind);
    playing.current = started;
    return () => {
      playing.current = null;
      stop(started);
    };
  }, [on, running, kind]);

  // After the effect above, so a sound that has just started takes these too.
  useEffect(() => {
    if (playing.current) {
      const { context, volume, voice } = playing.current;
      volume.gain.setTargetAtTime(maxVolume, context.currentTime, FADE_S);
      voice.tune?.(hz);
    }
  }, [on, running, kind, hz, maxVolume]);

  useEffect(() => {
    playing.current?.voice.follow(level, Math.max(FADE_S, glideMs / 1000 / CONSTANTS));
  }, [on, running, kind, level, glideMs]);

  return running;
}
