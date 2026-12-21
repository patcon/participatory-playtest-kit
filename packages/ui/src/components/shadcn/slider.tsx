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

/** One thumb on a track, filled up to it, kept inside the track at either end. The thumb takes the label: `aria-label` or `aria-labelledby`. */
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
      <SliderControl className="flex h-5 w-full touch-none items-center select-none">
        <SliderTrack
          data-slot="slider-track"
          className="relative h-1 w-full rounded-full bg-muted select-none"
        >
          <SliderIndicator data-slot="slider-range" className="h-full rounded-full bg-primary" />
          <SliderThumb
            aria-label={label}
            aria-labelledby={labelledBy}
            data-slot="slider-thumb"
            className="block size-4 rounded-full border border-ring bg-background shadow-sm ring-ring/50 transition-[color,box-shadow] select-none hover:ring-3 has-[:focus-visible]:ring-3"
          />
        </SliderTrack>
      </SliderControl>
    </SliderPrimitive>
  );
}

export { Slider };
