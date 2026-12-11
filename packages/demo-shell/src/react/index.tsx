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
 * A random v4 uuid. `crypto.randomUUID` exists only in secure contexts, and a
 * phone or second laptop on the LAN usually opens the dev server over plain http.
 */
function newSessionId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/**
 * The whole app: `/` opens a fresh `/:uuid/demo`, which is the demo shell, and
 * `/:uuid/{front,participate,emcee}` are the app's plain views with no demo chrome.
 */
export function DemoApp({ manifest }: { manifest: DemoManifest }) {
  const current = route(location.pathname);
  useEffect(() => {
    if (current.kind === "root") {
      location.replace(`/${newSessionId()}/demo${location.search}`);
    }
  }, [current.kind]);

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
