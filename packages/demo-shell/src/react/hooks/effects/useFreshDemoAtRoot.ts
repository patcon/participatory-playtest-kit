import { useEffect } from "react";
import { demoPath } from "../../../routes.ts";

/** At the app's root, `base`, replaces the page with a fresh `base/:uuid/demo`, keeping the query string. */
export function useFreshDemoAtRoot(base: string, atRoot: boolean): void {
  useEffect(() => {
    if (atRoot) {
      location.replace(`${demoPath(base, crypto.randomUUID())}${location.search}`);
    }
  }, [base, atRoot]);
}
