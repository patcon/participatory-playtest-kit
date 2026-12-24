import { route } from "../routes.ts";
import { useFreshDemoAtRoot } from "./hooks/effects/useFreshDemoAtRoot.ts";
import { useNoOverscroll } from "./hooks/effects/useNoOverscroll.ts";
import { COPY } from "./placeholders.tsx";
import { DemoShell } from "./shell.tsx";
import type { DemoManifest } from "./types.ts";

export type { DemoManifest, DemoRole, DemoRoleView, DemoView } from "./types.ts";

/**
 * The whole app, at `base` ("" for the site's root, or a path such as "/counter"): `base` opens a
 * fresh `base/:uuid/demo`, which is the demo shell with the manifest's overlay, and
 * `base/:uuid/{front,participate,emcee}` are the app's plain views with no demo chrome.
 */
export function DemoApp({ manifest, base = "" }: { manifest: DemoManifest; base?: string }) {
  const current = route(location.pathname, base);
  useFreshDemoAtRoot(base, current.kind === "root");
  useNoOverscroll();

  switch (current.kind) {
    case "root":
      return null;
    case "demo": {
      const Overlay = manifest.overlay;
      return (
        <>
          <DemoShell base={base} manifest={manifest} uuid={current.uuid} />
          {Overlay && <Overlay uuid={current.uuid} />}
        </>
      );
    }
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
