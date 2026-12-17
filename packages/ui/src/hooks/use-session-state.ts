import { useState } from "react";

/** `key`'s value in this tab's session storage, if `parse` accepts it. A value that isn't JSON is as good as none. */
function read<T>(key: string, parse: (value: unknown) => T | null): T | null {
  const raw = sessionStorage.getItem(key);
  if (raw === null) {
    return null;
  }
  try {
    return parse(JSON.parse(raw));
  } catch {
    // Left by something else, or by an older shape: start afresh rather than fail.
    return null;
  }
}

/**
 * State kept in session storage under `key`, so it lasts as long as the tab, reloads included, and
 * no longer. What's stored is read through `parse`, and `initial` stands in for anything it rejects.
 */
export function useSessionState<T>(
  key: string,
  parse: (value: unknown) => T | null,
  initial: T,
): [T, (next: T) => void] {
  const [value, setValue] = useState<T>(() => read(key, parse) ?? initial);
  const set = (next: T) => {
    setValue(next);
    sessionStorage.setItem(key, JSON.stringify(next));
  };
  return [value, set];
}

/** A `parse` for a stored number: any finite number, and nothing else. */
export function parseNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

/** A `parse` for a stored choice: one of `options`, and nothing else. */
export function parseOneOf<T>(options: ReadonlyArray<T>): (value: unknown) => T | null {
  return (value) => options.find((option) => option === value) ?? null;
}
