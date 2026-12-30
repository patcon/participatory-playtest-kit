import type { ReactNode } from "react";

/**
 * The front's video with the canvas beside it, or under it when the front is taller than it's wide,
 * and a strip of a fixed height under both. Nothing goes over the video, as YouTube forbids it.
 * Taking the canvas off gives the video its room, and never moves the video in the page, as that
 * would load it again.
 */
export function Stage({
  video,
  canvas,
  canvasShown,
  strip,
}: {
  video: ReactNode;
  canvas: ReactNode;
  canvasShown: boolean;
  strip: ReactNode;
}) {
  return (
    <div className="absolute inset-0 flex flex-col">
      <div className="@container-size min-h-0 flex-1">
        <div className="flex size-full [@container_(orientation:portrait)]:flex-col">
          <div className="relative min-h-[200px] min-w-[200px] flex-1 bg-black" data-testid="video">
            {video}
          </div>
          <div
            className={`min-h-0 min-w-0 overflow-hidden transition-[flex-basis,visibility] duration-500 ease-out motion-reduce:transition-none ${canvasShown ? "basis-1/3" : "invisible basis-0"}`}
            data-testid="canvas-side"
          >
            {canvas}
          </div>
        </div>
      </div>
      {strip}
    </div>
  );
}
