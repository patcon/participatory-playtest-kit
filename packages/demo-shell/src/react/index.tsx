import { useEffect } from "react";
import { COPY } from "./placeholders.tsx";
import { DemoShell } from "./shell.tsx";
import type { DemoManifest } from "./types.ts";

export type { DemoManifest, DemoRole, DemoView } from "./types.ts";

type Route =
  | { kind: "root" }
  | { kind: "demo"; uuid: string }
  | { kind: "view"; uuid: string; role: "front" | "participate" | "emcee" }
  | { kind: "notFound" };

function route(pathname: string): Route {
  const [uuid, page, ...rest] = pathname.split("/").filter(Boolean);
  if (uuid === undefined) {
    return { kind: "root" };
  }
  if (rest.length > 0) {
    return { kind: "notFound" };
  }
  if (page === "demo") {
    return { kind: "demo", uuid };
  }
  if (page === "front" || page === "participate" || page === "emcee") {
    return { kind: "view", uuid, role: page };
  }
  return { kind: "notFound" };
}

/**
 * The whole app: `/` opens a fresh `/:uuid/demo`, which is the demo shell, and
 * `/:uuid/{front,participate,emcee}` are the app's plain views with no demo chrome.
 */
export function DemoApp({ manifest }: { manifest: DemoManifest }) {
  const current = route(location.pathname);
  useEffect(() => {
    if (current.kind === "root") {
      location.replace(`/${crypto.randomUUID()}/demo${location.search}`);
    }
  }, [current.kind]);
  // No pull-to-refresh and no swipe back or forward on any page here: each drops
  // the page's sockets, and a demo is swiped often, to scroll a list or a drawer.
  useEffect(() => {
    document.documentElement.style.overscrollBehavior = "none";
  }, []);

  switch (current.kind) {
    case "root":
      return null;
    case "demo":
      return <DemoShell manifest={manifest} uuid={current.uuid} />;
    case "view": {
      const View = manifest[current.role]?.view;
      return View ? (
        <main className="grid min-h-svh place-items-center">
          <View uuid={current.uuid} />
        </main>
      ) : (
        <NotFound />
      );
    }
    case "notFound":
      return <NotFound />;
  }
}

function NotFound() {
  return (
    <main className="grid min-h-svh place-items-center text-sm text-muted-foreground">
      {COPY.notFound}
    </main>
  );
}
