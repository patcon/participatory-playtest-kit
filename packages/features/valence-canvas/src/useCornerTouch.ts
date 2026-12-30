import { useRef, useState } from "react";
import { usePacedTouch } from "@workspace/touch-canvas/react";
import type { Touch } from "@workspace/touch-canvas";
import type { Levels } from "@workspace/valence/feature";
import type { Mine } from "./CornerCanvas.tsx";
import { wordFor } from "./geometry.ts";
import type { Corner } from "./geometry.ts";
import { createReporter } from "./report.ts";
import type { TouchStreams } from "./report.ts";

export interface CornerTouch {
  mine: Mine;
  onTouch: (touch: Touch) => void;
}

/**
 * This phone's finger on a `CornerCanvas`, as its `mine` and `onTouch`: each touch goes to `send` as
 * the channels it changed, its valence at `levels`.
 */
export function useCornerTouch(
  pid: string,
  levels: Levels,
  send: (changes: Partial<TouchStreams>) => void,
): CornerTouch {
  const [report] = useState(createReporter);
  const valence = useRef<number | null>(null);
  const [word, setWord] = useState<Corner | null>(null);
  const onTouch = usePacedTouch((touch) => {
    const changes = report(touch, levels);
    if (changes.valence !== undefined) {
      valence.current = changes.valence;
    }
    setWord(wordFor(touch, valence.current, levels));
    if (Object.keys(changes).length > 0) {
      send(changes);
    }
  });
  return { mine: { pid, valence, word }, onTouch };
}
