/** How long a poke shows at least: a tap has to be spotted from across the room. */
export const POKE_MS = 1500;

/** Says when a poke starts and ends: it lasts as long as the press, but never less than `POKE_MS`. */
export function pokes(onPoke: (poking: boolean) => void) {
  let startedAt = 0;
  let poking = false;
  let ending: ReturnType<typeof setTimeout> | undefined;
  const stop = () => {
    clearTimeout(ending);
    if (poking) {
      poking = false;
      onPoke(false);
    }
  };
  return {
    press: () => {
      clearTimeout(ending);
      startedAt = Date.now();
      if (!poking) {
        poking = true;
        onPoke(true);
      }
    },
    release: () => {
      clearTimeout(ending);
      ending = setTimeout(stop, Math.max(0, startedAt + POKE_MS - Date.now()));
    },
    /** Ends it now, such as when its button goes. */
    stop,
  };
}
