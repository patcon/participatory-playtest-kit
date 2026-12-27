import { Suspense, lazy } from "react";
import type { ComponentType } from "react";
import type { DemoManifest } from "@workspace/demo-shell/react";

/** A view fetched when it's first shown: tldraw is about 600 KB, too much for a page that only might show it. */
function onDemand<Props extends object>(
  load: () => Promise<ComponentType<Props>>,
): ComponentType<Props> {
  const View = lazy(async () => ({ default: await load() }));
  return function OnDemand(props: Props) {
    return (
      <Suspense fallback={null}>
        <View {...props} />
      </Suspense>
    );
  };
}

const screens = () => import("@workspace/tldraw/screens");

/** The shared canvas in the demo shell: which screen plays each role, and the tool panes. */
export const demo: DemoManifest = {
  name: "Tldraw",
  front: { view: onDemand(async () => (await screens()).Front) },
  participate: { view: onDemand(async () => (await screens()).Participate) },
  emcee: { view: onDemand(async () => (await screens()).Emcee) },
  toolPanes: [
    {
      id: "sim",
      label: "Simulator",
      view: onDemand(async () => (await import("@workspace/tldraw/tools")).Simulator),
    },
  ],
};
