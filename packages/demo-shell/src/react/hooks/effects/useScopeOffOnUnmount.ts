import { useEffect } from "react";
import { shortcuts } from "@ui-sdk/react/shortcuts";

/** Turns the shortcut `scope` off when the component unmounts, so its keys don't outlive it. */
export function useScopeOffOnUnmount(scope: string): void {
  useEffect(() => () => shortcuts.setScope(scope, false), [scope]);
}
