/**
 * Make `change` to the page in one step, as a theme switch does. Element transitions are held off
 * for it, so nothing eases between the old colours and the new, and where the browser can (and
 * motion is welcome) the page crossfades as one picture. `change` must update the DOM before it
 * returns: wrap a React state update in `flushSync`. Settles once the crossfade, if any, is over.
 */
export function crossfade(change: () => void): Promise<void> {
  const swap = () => {
    const still = document.createElement("style");
    still.textContent = "*,*::before,*::after{transition:none!important}";
    document.head.append(still);
    change();
    // Resolve styles now, with transitions off, so none start from the old colours.
    void getComputedStyle(document.documentElement).color;
    setTimeout(() => still.remove(), 1);
  };
  if (
    !("startViewTransition" in document) ||
    matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    swap();
    return Promise.resolve();
  }
  return document.startViewTransition(swap).finished;
}
