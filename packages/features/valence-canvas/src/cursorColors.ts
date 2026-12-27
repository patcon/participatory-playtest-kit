import { followStep, valenceColor } from "@workspace/valence/parts";

/** Nearer than this to its phone's valence, a drawn one is there: half a step of 0.01. */
const SETTLED = 0.005;

/**
 * Each cursor's colour by its phone's valence, gliding to a new one as valence's own remote does,
 * so a jump between levels fades through the colours between them. Given everyone's valence now and
 * the seconds since the last call; a phone new to it, or back from none, starts at its own colour.
 * The map is the same one until a colour changes.
 */
export function createCursorColors(): (
  valences: ReadonlyMap<string, number | null>,
  dt: number,
) => ReadonlyMap<string, string> {
  const drawn = new Map<string, number>();
  let colors: ReadonlyMap<string, string> = new Map<string, string>();
  return (valences, dt) => {
    let changed = false;
    for (const pid of drawn.keys()) {
      if ((valences.get(pid) ?? null) === null) {
        drawn.delete(pid);
        changed = true;
      }
    }
    for (const [pid, to] of valences) {
      const from = drawn.get(pid);
      if (to !== null && from !== to) {
        const next = from === undefined ? to : followStep(from, to, dt * 1000);
        drawn.set(pid, Math.abs(to - next) < SETTLED ? to : next);
        changed = true;
      }
    }
    if (changed) {
      colors = new Map(Array.from(drawn, ([pid, v]) => [pid, valenceColor(v)]));
    }
    return colors;
  };
}
