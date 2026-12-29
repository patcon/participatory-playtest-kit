"use client";

import * as React from "react";
import { flushSync } from "react-dom";
import {
  Slider as SliderPrimitive,
  SliderControl,
  SliderIndicator,
  SliderThumb,
  SliderTrack,
} from "@ui-sdk/react/slider";
import { cn } from "cn";

function onThumb({ currentTarget, nativeEvent }: React.PointerEvent<HTMLElement>) {
  const thumb = currentTarget.querySelector("[data-slot=slider-thumb]");
  return nativeEvent.composedPath().some((target) => target === thumb);
}

/**
 * A press and its release where `click` was, as a mouse's, which the slider takes anywhere on its track.
 * The press is rendered before the release, which commits only a value that has changed by then.
 */
function pressAt({ currentTarget, clientX, clientY }: React.MouseEvent<HTMLElement>) {
  const at = { bubbles: true, cancelable: true, pointerType: "mouse", clientX, clientY };
  flushSync(() => {
    currentTarget.dispatchEvent(new PointerEvent("pointerdown", { ...at, buttons: 1 }));
  });
  currentTarget.dispatchEvent(new PointerEvent("pointerup", at));
}

/**
 * Holds back a touch that lands off the thumb, so a swipe across the track scrolls the page rather than
 * grabbing the slider, and lets it through once it turns out to be a tap: the browser sends a click
 * only for a touch that stayed put. Mouse and pen still jump the thumb to a press.
 */
function useTouchByTap() {
  const held = React.useRef(false);
  return {
    onPointerDownCapture: (event: React.PointerEvent<HTMLElement>) => {
      held.current = event.pointerType === "touch" && !onThumb(event);
      if (held.current) {
        event.stopPropagation();
      }
    },
    onClick: (event: React.MouseEvent<HTMLElement>) => {
      if (held.current) {
        held.current = false;
        pressAt(event);
      }
    },
  };
}

/**
 * One thumb on a track, filled up to it, kept inside the track at either end. The thumb takes the
 * label: `aria-label` or `aria-labelledby`. On touch only the thumb drags, sideways, with a finger-sized
 * target around it, and a tap on the track jumps it there; an up or down swipe scrolls the page wherever
 * it starts.
 */
function Slider({
  className,
  "aria-label": label,
  "aria-labelledby": labelledBy,
  ...props
}: React.ComponentProps<typeof SliderPrimitive<number>>) {
  const touchByTap = useTouchByTap();
  return (
    <SliderPrimitive<number>
      data-slot="slider"
      thumbAlignment="edge"
      className={cn("w-full data-disabled:opacity-50", className)}
      {...props}
    >
      <SliderControl
        className="flex h-5 w-full touch-pan-y! items-center select-none"
        {...touchByTap}
      >
        <SliderTrack
          data-slot="slider-track"
          className="relative h-1 w-full rounded-full bg-muted select-none"
        >
          <SliderIndicator data-slot="slider-range" className="h-full rounded-full bg-primary" />
          <SliderThumb
            aria-label={label}
            aria-labelledby={labelledBy}
            data-slot="slider-thumb"
            className="block size-4 touch-pan-y rounded-full border border-ring after:absolute after:-inset-3 after:content-[''] bg-background shadow-sm ring-ring/50 transition-[color,box-shadow] select-none hover:ring-3 has-[:focus-visible]:ring-3"
          />
        </SliderTrack>
      </SliderControl>
    </SliderPrimitive>
  );
}

export { Slider };
