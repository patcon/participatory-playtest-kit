import { useEffect, useEffectEvent, useRef } from "react";
import { video } from "../../video.ts";
import type { Trouble } from "../../video.ts";

/** Opens YouTube's video `videoId` in the element that has the ref it gives. */
export function useVideo(videoId: string, onTrouble: (trouble: Trouble | null) => void) {
  const host = useRef<HTMLDivElement>(null);
  const tell = useEffectEvent(onTrouble);
  useEffect(() => video.open(host.current!, videoId, (trouble) => tell(trouble)), [videoId]);
  return host;
}
