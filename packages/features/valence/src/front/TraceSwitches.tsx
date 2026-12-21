import type { ReactNode } from "react";
import { CycleButton } from "@workspace/ui/components/cycle-button";
import type { CycleOption } from "@workspace/ui/components/cycle-button";
import { FROSTED_OUTLINE } from "@workspace/ui/components/emcee-layout";
import { GeometryIcon, ViewIcon } from "@workspace/valence-traces/icons";
import type { GeoMode, ViewMode } from "@workspace/valence-traces/settings";
import { GEOMETRIES, VIEWS } from "../display.ts";

const GEOMETRY_OPTIONS: ReadonlyArray<CycleOption<GeoMode>> = GEOMETRIES.map(
  ({ label, value }) => ({
    value,
    label,
    icon: <GeometryIcon geometry={value} />,
    title: `Geometry: ${label}.`,
  }),
);

const VIEW_OPTIONS: ReadonlyArray<CycleOption<ViewMode>> = VIEWS.map(({ label, value }) => ({
  value,
  label,
  icon: <ViewIcon view={value} />,
  title: `View: ${label}.`,
}));

/**
 * v4.0's two buttons for the visualiser's bottom right, with its icons: a press steps to the next
 * geometry or view. Each shows its name beside its icon, and only its icon when the container
 * (`@container`) is narrow, as a `CycleButton` does. `before` goes ahead of them, such as the front's
 * sound toggle.
 */
export function TraceSwitches({
  view,
  geometry,
  onView,
  onGeometry,
  before,
}: {
  view: ViewMode;
  geometry: GeoMode;
  onView: (view: ViewMode) => void;
  onGeometry: (geometry: GeoMode) => void;
  before?: ReactNode;
}) {
  return (
    <div className="absolute right-8 bottom-8 flex gap-2">
      {before}
      <CycleButton
        aria-label="Geometry"
        className={FROSTED_OUTLINE}
        onValueChange={onGeometry}
        options={GEOMETRY_OPTIONS}
        value={geometry}
      />
      <CycleButton
        aria-label="View"
        className={FROSTED_OUTLINE}
        onValueChange={onView}
        options={VIEW_OPTIONS}
        value={view}
      />
    </div>
  );
}
