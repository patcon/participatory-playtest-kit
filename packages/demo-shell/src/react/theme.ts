import { crossfade } from "@workspace/ui/lib/crossfade";
import { Theme as ThemeSchema } from "../protocol.ts";
import type { Theme } from "../machine.ts";

/**
 * Where this browser keeps the theme it last saw for a session, so a reload paints in it before the
 * room answers. The app's index.html reads the same key before first paint; see the README.
 */
const themeKey = (uuid: string) => `demo-shell.theme:${uuid}`;

export function storedTheme(uuid: string): Theme | undefined {
  try {
    return ThemeSchema.safeParse(localStorage.getItem(themeKey(uuid))).data;
  } catch {
    // storage blocked
    return undefined;
  }
}

export function storeTheme(uuid: string, theme: Theme) {
  try {
    localStorage.setItem(themeKey(uuid), theme);
  } catch {
    // storage blocked: the room's theme still arrives, a moment later
  }
}

/** As index.html left it, before first paint. */
let requested: Theme = document.documentElement.classList.contains("dark") ? "dark" : "light";

/** Switch the page to `theme` in one step, crossfading it as one picture (`crossfade`). */
export function applyTheme(theme: Theme) {
  // Against the last theme asked for, not the root's class: a crossfade swaps a frame later.
  if (theme === requested) {
    return;
  }
  requested = theme;
  const root = document.documentElement;
  crossfade(() => {
    root.classList.toggle("dark", theme === "dark");
    root.style.colorScheme = theme;
  });
}
