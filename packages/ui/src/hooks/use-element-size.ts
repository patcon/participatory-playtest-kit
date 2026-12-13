import { useState } from "react";

export interface Size {
  width: number;
  height: number;
}

type SizeRef = (element: HTMLElement | null) => () => void;

/**
 * The size of the element given the returned ref, kept up to date as it resizes (0 × 0 until it
 * mounts). A ref callback with cleanup rather than an effect, so it follows the element itself. The
 * callback is made once: a new one each render would reattach, and the observer's first report would
 * render again, forever.
 */
export function useElementSize(): [ref: SizeRef, size: Size] {
  const [size, setSize] = useState<Size>({ height: 0, width: 0 });
  const [ref] = useState<SizeRef>(() => (element: HTMLElement | null) => {
    if (!element) {
      return () => {};
    }
    const observer = new ResizeObserver(([entry]) => {
      if (entry) {
        setSize({ height: entry.contentRect.height, width: entry.contentRect.width });
      }
    });
    observer.observe(element);
    return () => observer.disconnect();
  });
  return [ref, size];
}
