import type { PointerEvent } from "react";
import { useDrawing } from "./hooks/effects/useDrawing.ts";
import type { Replay } from "./hooks/effects/useDrawing.ts";
import { recorder } from "./recorder.ts";
import { linesOf } from "./take.ts";
import type { Pad } from "./take.ts";

const MOUSE = 0;

/** Where an event is on the pad, or null for off it. */
function placeOf({ clientX, clientY }: { clientX: number; clientY: number }, box: DOMRect) {
  const [x, y] = [(clientX - box.left) / box.width, (clientY - box.top) / box.height];
  return Math.min(x, y) >= 0 && Math.max(x, y) <= 1 ? { x, y } : null;
}

/** The pad: the fingers on it now, from the pointer here or a phone, or a take shown again over its whole way. */
export function TouchPad({
  pad,
  phone,
  hover,
  replay,
  onTouch,
  onOver,
}: {
  pad: Pad;
  /** Whether a phone's fingers are shown, rather than taking the pointer's. */
  phone: boolean;
  /** Whether the pointer touches without being pressed. */
  hover: boolean;
  replay: Replay | null;
  /** For the pointer about to be pressed on it, by the page's clock in ms. */
  onTouch: (when: number) => void;
  onOver: () => void;
}) {
  const { trail, dots } = useDrawing(pad, replay, !phone, onOver);

  const move = (event: PointerEvent<SVGSVGElement>) => {
    if (phone || !(hover || event.buttons > 0)) {
      return;
    }
    const box = event.currentTarget.getBoundingClientRect();
    const all = event.nativeEvent.getCoalescedEvents();
    for (const each of all.length > 0 ? all : [event.nativeEvent]) {
      recorder.touch(MOUSE, placeOf(each, box), each.timeStamp);
    }
  };
  const lift = ({ timeStamp }: PointerEvent) => {
    if (!phone) {
      recorder.touch(MOUSE, null, timeStamp);
    }
  };

  return (
    <svg
      aria-label="Pad"
      className="h-full max-w-full touch-none rounded-xl border bg-muted fill-none text-amber-500 stroke-current select-none"
      onPointerCancel={lift}
      onPointerDown={(event) => {
        // So that it's still followed for what little it's off the pad.
        event.currentTarget.setPointerCapture(event.pointerId);
        if (!phone) {
          onTouch(event.timeStamp);
        }
        move(event);
      }}
      onPointerLeave={lift}
      onPointerMove={move}
      onPointerUp={(event) => {
        if (!hover) {
          lift(event);
        }
      }}
      role="application"
      strokeLinecap="round"
      strokeLinejoin="round"
      viewBox={`0 0 ${pad.width} ${pad.height}`}
    >
      {replay && (
        <path
          className="text-muted-foreground/40"
          d={linesOf(replay.take.touches, pad)}
          strokeWidth={3}
        />
      )}
      <path ref={trail} opacity={0.5} strokeWidth={8} />
      <path ref={dots} strokeWidth={36} />
    </svg>
  );
}
