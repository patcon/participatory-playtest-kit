import { useEffect } from "react";

/** On `/`, replaces the page with a fresh `/:uuid/demo`, keeping the query string. */
export function useFreshDemoAtRoot(atRoot: boolean): void {
  useEffect(() => {
    if (atRoot) {
      location.replace(`/${crypto.randomUUID()}/demo${location.search}`);
    }
  }, [atRoot]);
}
