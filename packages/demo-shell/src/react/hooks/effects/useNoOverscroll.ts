import { useEffect } from "react";

/**
 * No pull-to-refresh and no swipe back or forward on the page: each drops the page's sockets, and a
 * demo is swiped often, to scroll a list or a drawer.
 */
export function useNoOverscroll(): void {
  useEffect(() => {
    document.documentElement.style.overscrollBehavior = "none";
  }, []);
}
