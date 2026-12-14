import { useEffect } from "react";
import type { RefObject } from "react";

/**
 * While `active`, shows the drawer holding `content` again whenever another drawer opens. Drawers sit
 * in the top layer, latest shown on top, whatever their z-index, so another opening (a preview) would
 * cover this one; it's shown again, above it, so a tool can tweak what the other shows.
 */
export function useRaiseAboveOtherDrawers(
  active: boolean,
  content: RefObject<HTMLElement | null>,
  viewport: string,
): void {
  useEffect(() => {
    if (!active) {
      return;
    }
    const onToggle = (event: ToggleEvent) => {
      const own = content.current?.closest<HTMLElement>(viewport);
      const others = [...document.querySelectorAll(viewport)].filter((el) => el !== own);
      if (own && event.newState === "open" && others.some((el) => el === event.target)) {
        own.hidePopover();
        own.showPopover();
      }
    };
    document.addEventListener("toggle", onToggle, true);
    return () => document.removeEventListener("toggle", onToggle, true);
  }, [active, content, viewport]);
}
