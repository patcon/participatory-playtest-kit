import { useRef, useState } from "react";
import { useTracesScene } from "./hooks/effects/useTracesScene.ts";
import { JITTER_RADIUS } from "./scene.ts";
import type { SceneInput } from "./scene.ts";

export type ValenceTracesProps = SceneInput;

/**
 * Each cursor's valence as a chord from the centre and its trail back through the ring, or as a particle, in a canvas
 * that fills its parent. Drag to turn (3d) or pan (2d), wheel or pinch to zoom, click a cursor to focus it, and hold a
 * finger down to hover the cursors round it.
 */
export function ValenceTraces(props: ValenceTracesProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const holdRing = useRef<HTMLDivElement>(null);
  const [orbiting, setOrbiting] = useState(false);
  useTracesScene({ canvas, wrap, holdRing }, props, setOrbiting);
  const ink = props.theme === "light" ? "0 0 0" : "255 255 255";

  return (
    <div
      ref={wrap}
      style={{
        position: "absolute",
        inset: 0,
        touchAction: "none",
        cursor: orbiting ? "grabbing" : "grab",
      }}
    >
      <canvas ref={canvas} style={{ display: "block", width: "100%", height: "100%" }} />
      <div
        ref={holdRing}
        hidden
        style={{
          pointerEvents: "none",
          position: "absolute",
          top: 0,
          left: 0,
          width: JITTER_RADIUS * 2,
          height: JITTER_RADIUS * 2,
          margin: -JITTER_RADIUS,
          borderRadius: "50%",
          border: `1px solid rgb(${ink} / 0.6)`,
          background: `rgb(${ink} / 0.05)`,
        }}
      />
    </div>
  );
}
