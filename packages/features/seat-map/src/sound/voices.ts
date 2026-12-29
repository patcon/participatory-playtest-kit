import type { SoundKind } from "../scrub.ts";
import { birds, crickets } from "./calls.ts";
import { chimes, drops } from "./strikes.ts";
import { glass, pulse, tone, wind } from "./sustained.ts";
import type { MakeVoice } from "./voice.ts";

/** What each kind of sound is on one phone. */
export const VOICES: Record<SoundKind, MakeVoice> = {
  tone,
  pulse,
  chimes,
  glass,
  wind,
  drops,
  birds,
  crickets,
};
