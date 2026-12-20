import { useEffect, useRef } from "react";
import type { RefObject } from "react";
import { startScene } from "../../scene.ts";
import type { SceneInput } from "../../scene.ts";

/**
 * Runs the visualiser on the canvas for as long as the component is mounted, the scene reading the latest `input`
 * every frame rather than starting over when it changes.
 */
export function useTracesScene(
  refs: {
    canvas: RefObject<HTMLCanvasElement | null>;
    wrap: RefObject<HTMLDivElement | null>;
    holdRing: RefObject<HTMLDivElement | null>;
  },
  input: SceneInput,
  onOrbiting: (orbiting: boolean) => void,
): void {
  const live = useRef(input);
  useEffect(() => {
    live.current = input;
  }, [input]);
  useEffect(
    () =>
      startScene(
        {
          canvas: refs.canvas.current!,
          wrap: refs.wrap.current!,
          holdRing: refs.holdRing.current!,
          onOrbiting,
        },
        live,
      ),
    [refs.canvas, refs.wrap, refs.holdRing, onOrbiting],
  );
}
