"use client";

import * as React from "react";
import {
  Slider as SliderPrimitive,
  SliderControl,
  SliderIndicator,
  SliderThumb,
  SliderTrack,
} from "@ui-sdk/react/slider";
import { cn } from "cn";

/**
 * Ignores a touch that lands off the thumb, so a swipe across the track scrolls the page rather than
 * grabbing the slider, as a phone's own sliders do. Mouse and pen still jump the thumb to a press.
 */
function touchOnlyOnThumb(event: React.PointerEvent<HTMLElement>) {
  const thumb = event.currentTarget.querySelector("[data-slot=slider-thumb]");
  if (event.pointerType === "touch" && !event.nativeEvent.composedPath().some((t) => t === thumb)) {
    event.stopPropagation();
  }
}

/**
 * One thumb on a track, filled up to it, kept inside the track at either end. The thumb takes the
 * label: `aria-label` or `aria-labelledby`. On touch only the thumb drags, with a finger-sized
 * target around it; anywhere else on the track, a swipe scrolls the page.
 */
function Slider({
  className,
  "aria-label": label,
  "aria-labelledby": labelledBy,
  ...props
}: React.ComponentProps<typeof SliderPrimitive<number>>) {
  return (
    <SliderPrimitive<number>
      data-slot="slider"
      thumbAlignment="edge"
      className={cn("w-full data-disabled:opacity-50", className)}
      {...props}
    >
      <SliderControl
        className="flex h-5 w-full touch-pan-y! items-center select-none"
        onPointerDownCapture={touchOnlyOnThumb}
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
            className="block size-4 touch-none rounded-full border border-ring after:absolute after:-inset-3 after:content-[''] bg-background shadow-sm ring-ring/50 transition-[color,box-shadow] select-none hover:ring-3 has-[:focus-visible]:ring-3"
          />
        </SliderTrack>
      </SliderControl>
    </SliderPrimitive>
  );
}

export { Slider };
