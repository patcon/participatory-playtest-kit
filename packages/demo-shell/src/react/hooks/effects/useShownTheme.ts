import { useEffect } from "react";
import type { Theme } from "../../../machine.ts";
import { applyTheme, storeTheme } from "../../theme.ts";

/** Shows `theme` on the root, so portalled popovers and tooltips follow it too, and keeps it for a reload. */
export function useShownTheme(uuid: string, theme: Theme): void {
  useEffect(() => {
    applyTheme(theme);
    storeTheme(uuid, theme);
  }, [uuid, theme]);
}
