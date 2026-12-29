/**
 * Calls `send` with each value, at most once every `everyMs`: at once if it's been that long, else once
 * it has, with only the latest by then, so the last is always sent.
 */
export function spaced<T>(everyMs: number, send: (value: T) => void): (value: T) => void {
  let sentAt = -Infinity;
  let waiting: { value: T } | undefined;
  const go = (value: T) => {
    sentAt = Date.now();
    send(value);
  };
  return (value) => {
    if (waiting) {
      waiting.value = value;
      return;
    }
    const wait = sentAt + everyMs - Date.now();
    if (wait <= 0) {
      go(value);
      return;
    }
    const next = { value };
    waiting = next;
    setTimeout(() => {
      waiting = undefined;
      go(next.value);
    }, wait);
  };
}
