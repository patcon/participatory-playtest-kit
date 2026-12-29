import { LINK_NOTES } from "./score.ts";
import { ping } from "./strikes.ts";

/** How long after the first note the second comes, and after one link the next of those made at once. */
const SECOND_S = 0.09;
const NEXT_S = 0.12;
/** The most that sound of those made at once, such as after the front was away. */
const MOST = 4;

/**
 * Two people linking: two soft notes, one for each, the second a little higher. They're from the same
 * scale as the chimes, so links made together are in tune.
 */
export function linkSound(context: BaseAudioContext, out: AudioNode, afterS = 0): void {
  const low = Math.floor(Math.random() * (LINK_NOTES.length - 2));
  for (const [i, hz] of [LINK_NOTES[low], LINK_NOTES[low + 2]].entries()) {
    const at = afterS + i * SECOND_S;
    ping(context, out, { hz, gain: 0.1, decayS: 1.4, afterS: at, attackS: 0.012 });
    ping(context, out, { hz: hz * 2, gain: 0.025, decayS: 0.6, afterS: at, attackS: 0.012 });
  }
}

/**
 * Says when to play it, given every link so far each time they change: once for each new one, up to a
 * few, one after another, and never for those there at first.
 */
export function linkListener() {
  let known: ReadonlySet<string> | undefined;
  return (links: Iterable<string>): Array<number> => {
    const before = known;
    known = new Set(links);
    return before
      ? [...known]
          .filter((link) => !before.has(link))
          .slice(0, MOST)
          .map((_, i) => i * NEXT_S)
      : [];
  };
}
