import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useSessionState } from "@workspace/ui/hooks/use-session-state";
import { createController } from "../../player/controller.ts";
import type { Controller, Wanted } from "../../player/controller.ts";
import type { PlayerReport } from "../../player/report.ts";
import { parseWatched } from "../../player/watched.ts";
import { openPlayer } from "../../player/youtube.ts";

/**
 * A YouTube player in the element given `host`, doing what's `wanted`, for as long as it's mounted.
 * `onReport` gets what it's doing as that changes, as does `report`. How far the video has got is kept
 * for the tab's session under `storageKey`, so a reload carries on from there. `start` is for a click,
 * when it's `blocked`.
 */
export function usePlayer(
  wanted: Wanted,
  storageKey: string,
  onReport: (report: PlayerReport) => void,
) {
  const { videoId, jumped, captions, speed, playing } = wanted;
  const host = useRef<HTMLDivElement>(null);
  const controller = useRef<Controller>(null);
  const [report, setReport] = useState<PlayerReport>({ status: "loading", videoId });
  const [watched, setWatched] = useSessionState(storageKey, parseWatched, null);

  const hear = useEffectEvent((next: PlayerReport) => {
    setReport(next);
    onReport(next);
    if ("seconds" in next) {
      setWatched({ videoId: next.videoId, seconds: next.seconds });
    }
  });
  const open = useEffectEvent((element: HTMLElement) => {
    const opened = createController({
      wanted,
      startAt: watched?.videoId === videoId ? watched.seconds : 0,
      onReport: (next) => hear(next),
    });
    controller.current = opened;
    const close = openPlayer(element, videoId, opened.events);
    return () => {
      controller.current = null;
      opened.dispose();
      close();
    };
  });

  useEffect(() => (host.current ? open(host.current) : undefined), []);

  useEffect(() => {
    controller.current?.follow({ videoId, jumped, captions, speed, playing });
  }, [videoId, jumped, captions, speed, playing]);

  return { host, report, start: () => controller.current?.start() };
}
