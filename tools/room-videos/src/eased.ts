/** How far along something is at `now` that starts at `from` and takes `seconds`: from 0 to 1, slow at both ends. */
export const eased = (from: number, seconds: number, now: number) => {
  const part = Math.max(0, Math.min(1, (now - from) / seconds));
  return part * part * (3 - 2 * part);
};
