import { DEFAULT_AUDIO } from "../../../../packages/features/valence/src/audio.ts";
import { FADE_IN } from "../../../../packages/valence-audio/src/player.ts";
import { play } from "../../../../packages/valence-audio/src/voices.ts";
import type { AudioChoice } from "@workspace/valence-audio/settings";
import { phoneSummary } from "@workspace/valence/phones";
import { fakeClock, followingLoudness, listen } from "../sound.ts";
import { SECONDS, darkAt, rowsAt, tickAt } from "./story.ts";

/**
 * What the viewer hears: `choice` of the app's own sounds, as loud as the app starts with, from the front's
 * speakers. It follows the mean of the room's valences, and is silent until there's one. The same every time.
 */
export function hearStatements(
  choice: AudioChoice,
  onProgress?: (part: number) => void,
): Promise<AudioBuffer> {
  const { context, front, render } = listen(SECONDS);
  const loudness = followingLoudness(
    context,
    SECONDS,
    (now) => DEFAULT_AUDIO.volume * (1 - darkAt(now)),
  );
  loudness.connect(front);
  const out = new GainNode(context, { gain: 0 });
  out.connect(loudness);
  const clock = fakeClock(31);
  // The sound only uses what every audio context has.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion, quality/no-chained-type-assertions
  const live = context as unknown as AudioContext;
  const sound = clock.within(() => play(live, out, choice));
  let heard: number | null = null;
  return render((now) => {
    onProgress?.(now / SECONDS);
    clock.advance(now * 1000);
    const { mean } = phoneSummary(rowsAt(tickAt(now)));
    if (mean === heard) {
      return;
    }
    if (heard === null) {
      out.gain.setTargetAtTime(1, context.currentTime, FADE_IN);
    }
    heard = mean;
    clock.within(() => sound.update({ valence: mean }));
  });
}
