/**
 * `next` renumbered so each of its clusters takes the code of the `previous` cluster it shares the
 * most items with, so a group keeps its code (and its colour) from one run to the next. Pairs are
 * matched greedily, most shared items first, each code and each cluster used once; ties go to the
 * lower previous code, then the lower next code. A cluster left over (new, or the smaller half of a
 * split) takes the lowest code that neither this result nor `previous` uses, so it never wears the
 * colour of a group that just went away. Items only in `previous` are ignored.
 */
export function stableCodes<K>(
  previous: ReadonlyMap<K, number>,
  next: ReadonlyMap<K, number>,
): Map<K, number> {
  const candidates = overlaps(previous, next);
  candidates.sort((x, y) => y.count - x.count || x.before - y.before || x.code - y.code);
  const to = new Map<number, number>();
  const taken = new Set<number>();
  for (const { code, before } of candidates) {
    if (!to.has(code) && !taken.has(before)) {
      to.set(code, before);
      taken.add(before);
    }
  }
  const used = new Set([...previous.values(), ...taken]);
  let free = 0;
  for (const code of [...new Set(next.values())].toSorted((x, y) => x - y)) {
    if (!to.has(code)) {
      while (used.has(free)) {
        free++;
      }
      to.set(code, free);
      used.add(free);
    }
  }
  return new Map([...next].map(([item, code]) => [item, to.get(code)!]));
}

/** Each pair of a `next` cluster and a `previous` one that share items, with how many they share. */
function overlaps<K>(previous: ReadonlyMap<K, number>, next: ReadonlyMap<K, number>) {
  const shared = new Map<number, Map<number, number>>();
  for (const [item, code] of next) {
    const before = previous.get(item);
    if (before === undefined) {
      continue;
    }
    const row = shared.get(code) ?? new Map<number, number>();
    row.set(before, (row.get(before) ?? 0) + 1);
    shared.set(code, row);
  }
  return [...shared].flatMap(([code, row]) =>
    [...row].map(([before, count]) => ({ code, before, count })),
  );
}
