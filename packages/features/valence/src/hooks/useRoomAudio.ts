import { useValenceAudio } from "@workspace/valence-audio";
import { DEFAULT_AUDIO } from "../audio.ts";
import type { AudioScreen, AudioSettings } from "../audio.ts";
import { phoneSummary } from "../front/phoneSummary.ts";
import { usePhones } from "./usePhones.ts";
import type { Streams } from "./usePhones.ts";

/**
 * The emcee's sound on `screen`, from the room's mean valence while the emcee plays it there, or
 * none. Undefined `audio` (before the room's first view) is off.
 */
export function useRoomAudio(
  streams: Streams,
  audio: AudioSettings | undefined,
  screen: AudioScreen,
) {
  const { choice, playing, on, volume } = audio ?? DEFAULT_AUDIO;
  const here = playing && on === screen;
  const { mean } = phoneSummary(usePhones(streams));
  return { here, ...useValenceAudio(choice, { valence: mean }, { playing: here, volume }) };
}
