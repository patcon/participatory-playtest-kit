import { useState } from "react";
import { FROSTED } from "@workspace/ui/components/emcee-layout";
import { Button } from "@workspace/ui/components/shadcn/button";
import { GeometryIcon, ViewIcon } from "@workspace/valence-traces/icons";
import type { GeoMode, ViewMode } from "@workspace/valence-traces/settings";
import { GEOMETRIES, VIEWS } from "../display.ts";

/** The option after `value` in `options`, back to the first after the last. */
function following<T extends string>(
  options: ReadonlyArray<{ label: string; value: T }>,
  value: T,
): { label: string; value: T } {
  return options[(options.findIndex((option) => option.value === value) + 1) % options.length];
}

function labelOf<T extends string>(
  options: ReadonlyArray<{ label: string; value: T }>,
  value: T,
): string {
  return options.find((option) => option.value === value)?.label ?? value;
}

/**
 * v4.0's buttons for the visualiser's bottom right: one steps to the next geometry, one to the
 * next view, each showing its current one's icon. The new one's name shows above them for a
 * moment, as v4.0 did, fading by its own animation, so each press starts it over by its key.
 */
export function TraceSwitches({
  view,
  geometry,
  onView,
  onGeometry,
}: {
  view: ViewMode;
  geometry: GeoMode;
  onView: (view: ViewMode) => void;
  onGeometry: (geometry: GeoMode) => void;
}) {
  const [flash, setFlash] = useState<{ text: string; n: number } | null>(null);
  const show = (text: string) => setFlash((last) => ({ text, n: (last?.n ?? 0) + 1 }));
  const nextGeometry = following(GEOMETRIES, geometry);
  const nextView = following(VIEWS, view);
  return (
    <div className="absolute right-3 bottom-3 flex flex-col items-end gap-2">
      {flash && (
        <span
          aria-hidden
          className="pointer-events-none animate-out rounded-md bg-background/80 px-2 py-0.5 text-xs fade-out-0 fill-mode-forwards delay-1200 duration-300"
          key={flash.n}
        >
          {flash.text}
        </span>
      )}
      <div className="flex gap-2">
        <Button
          aria-label={`Geometry: ${labelOf(GEOMETRIES, geometry)}. Switch to ${nextGeometry.label}.`}
          className={FROSTED}
          onClick={() => {
            onGeometry(nextGeometry.value);
            show(nextGeometry.label);
          }}
          size="icon"
          title={`Geometry: ${labelOf(GEOMETRIES, geometry)}`}
          variant="ghost"
        >
          <GeometryIcon className="size-5" geometry={geometry} />
        </Button>
        <Button
          aria-label={`View: ${labelOf(VIEWS, view)}. Switch to ${nextView.label}.`}
          className={FROSTED}
          onClick={() => {
            onView(nextView.value);
            show(nextView.label);
          }}
          size="icon"
          title={`View: ${labelOf(VIEWS, view)}`}
          variant="ghost"
        >
          <ViewIcon className="size-5" view={view} />
        </Button>
      </div>
    </div>
  );
}
