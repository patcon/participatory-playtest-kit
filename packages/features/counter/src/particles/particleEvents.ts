/**
 * Whatever a particle stands for, as the caller sees it: an id, whether it's on the screen now, and
 * how many times it has pulsed, a count that only goes up (or back to zero, which isn't a pulse).
 */
export interface ParticleItem {
  id: string;
  present: boolean;
  pulses: number;
}

/**
 * What happened to one particle between two lists of items: shown in place (there when the screen
 * first saw the list), brought in from an edge, pulsed, or sent off.
 */
export interface ParticleEvent {
  type: "appear" | "arrive" | "pulse" | "depart";
  id: string;
}

/** Each present item's pulse count, by id: which have a particle. */
function presentPulses(items: ReadonlyArray<ParticleItem>): Map<string, number> {
  return new Map(items.flatMap((item) => (item.present ? [[item.id, item.pulses] as const] : [])));
}

function changeFor(id: string, pulses: number, before: Map<string, number>): ParticleEvent | null {
  const previous = before.get(id);
  if (previous === undefined) {
    return { id, type: "arrive" };
  }
  // Up by any amount is one pulse, since several can land between two lists. Down is a reset, not a pulse.
  return pulses > previous ? { id, type: "pulse" } : null;
}

/**
 * The particle events that take the screen from `prev` to `next`. `prev` is null for the first list,
 * where everything present appears in place, so a reload doesn't look like a crowd arriving.
 */
export function diffItems(
  prev: ReadonlyArray<ParticleItem> | null,
  next: ReadonlyArray<ParticleItem>,
): Array<ParticleEvent> {
  const after = presentPulses(next);
  if (prev === null) {
    return [...after.keys()].map((id) => ({ id, type: "appear" }));
  }
  const before = presentPulses(prev);
  const changes = [...after].flatMap(([id, pulses]) => changeFor(id, pulses, before) ?? []);
  const departures = [...before.keys()].flatMap((id): Array<ParticleEvent> =>
    after.has(id) ? [] : [{ id, type: "depart" }],
  );
  return [...changes, ...departures];
}
