import { useEffect, useRef } from "react";
import { unlockedAudio } from "@workspace/ui/lib/audio";
import { linkKey } from "../../feature.ts";
import type { Link } from "../../feature.ts";
import { linkListener, linkSound } from "../../sound/link.ts";

/** Plays a soft sound for each link made from now on, while `on`. `links` is undefined until the first view. */
export function useLinkSound(links: ReadonlyArray<Link> | undefined, on: boolean): void {
  const listener = useRef<ReturnType<typeof linkListener>>(undefined);
  useEffect(() => {
    if (!links) {
      return;
    }
    listener.current ??= linkListener();
    // Told even while off, so turning it on doesn't play those missed.
    const waits = listener.current(links.map(linkKey));
    const context = unlockedAudio();
    if (on && context?.state === "running") {
      waits.forEach((afterS) => linkSound(context, context.destination, afterS));
    }
  }, [links, on]);
}
