import type { ReactNode } from "react";

/**
 * The front's video with its playhead under it, and the canvas beside them, or under them when the
 * front is taller than it's wide. The touch meter is between the two. Nothing goes over the video, as
 * YouTube forbids it. Taking the canvas off gives the video its room, and never moves the video in
 * the page, as that would load it again.
 */
export function Stage({
  video,
  playhead,
  meter,
  canvas,
  canvasShown,
}: {
  video: ReactNode;
  playhead: ReactNode;
  meter: ReactNode;
  canvas: ReactNode;
  canvasShown: boolean;
}) {
  return (
    <div className="@container-size absolute inset-0">
      <div className="flex size-full [@container_(orientation:portrait)]:flex-col">
        <div className="flex min-h-0 min-w-[200px] flex-1 flex-col">
          <div className="relative min-h-[200px] flex-1 bg-black" data-testid="video">
            {video}
          </div>
          {playhead}
        </div>
        {meter}
        <div
          className={`min-h-0 min-w-0 overflow-hidden transition-[flex-basis,visibility] duration-500 ease-out motion-reduce:transition-none ${canvasShown ? "basis-1/3" : "invisible basis-0"}`}
          data-testid="canvas-side"
        >
          {canvas}
        </div>
      </div>
    </div>
  );
}
