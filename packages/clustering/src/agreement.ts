const pairs = (x: number) => (x * (x - 1)) / 2;

function counts<T>(items: Iterable<T>): Map<T, number> {
  const out = new Map<T, number>();
  for (const item of items) {
    out.set(item, (out.get(item) ?? 0) + 1);
  }
  return out;
}

/**
 * How far two clusterings of the same items agree, beyond chance (Hubert and Arabie's adjusted Rand
 * index): 1 when they group the items the same way, whatever the codes, about 0 for unrelated
 * groupings, and below 0 for worse than chance. `a[i]` and `b[i]` are item i's codes.
 */
export function adjustedRandIndex(a: ArrayLike<number>, b: ArrayLike<number>): number {
  if (a.length !== b.length) {
    throw new RangeError(`clusterings of ${a.length} and ${b.length} items`);
  }
  const n = a.length;
  const as = Array.from(a);
  const bs = Array.from(b);
  let index = 0;
  for (const c of counts(as.map((x, i) => `${x},${bs[i]}`)).values()) {
    index += pairs(c);
  }
  let sumA = 0;
  for (const c of counts(as).values()) {
    sumA += pairs(c);
  }
  let sumB = 0;
  for (const c of counts(bs).values()) {
    sumB += pairs(c);
  }
  const expected = n < 2 ? 0 : (sumA * sumB) / pairs(n);
  const max = (sumA + sumB) / 2;
  return max === expected ? 1 : (index - expected) / (max - expected);
}
