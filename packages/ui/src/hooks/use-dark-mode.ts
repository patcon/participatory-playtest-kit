import { useSyncExternalStore } from "react";

/** Whether the page is in dark mode now: the `dark` class on the root, as the demo shell and the apps' index.html set it. */
function isDark() {
  return document.documentElement.classList.contains("dark");
}

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  return () => observer.disconnect();
}

/**
 * Whether the page is in dark mode, kept up to date as it switches: for what can't take the
 * theme from CSS, such as a canvas drawing its own background.
 */
export function useDarkMode(): boolean {
  return useSyncExternalStore(subscribe, isDark, () => false);
}
