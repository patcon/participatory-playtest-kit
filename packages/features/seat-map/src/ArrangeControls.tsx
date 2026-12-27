import { ExpandIcon, FlipHorizontal2Icon, FlipVertical2Icon, RotateCwIcon } from "lucide-react";
import type { RoomStatus } from "@workspace/room/client";
import { Button } from "@workspace/ui/components/shadcn/button";
import type { ArrangeAction, Corners, Link } from "./feature.ts";
import { canSpread } from "./spread.ts";

const WAYS_ROUND = [
  {
    label: "Flip horizontally",
    Icon: FlipHorizontal2Icon,
    action: { type: "flip", axis: "horizontal" },
  },
  {
    label: "Flip vertically",
    Icon: FlipVertical2Icon,
    action: { type: "flip", axis: "vertical" },
  },
  { label: "Turn a quarter", Icon: RotateCwIcon, action: { type: "turn" } },
] as const satisfies ReadonlyArray<{ label: string; action: ArrangeAction; Icon: unknown }>;

export interface ArrangeControlsProps {
  /** The room's view, or undefined before the first, when there's nothing to arrange. */
  view: { links: ReadonlyArray<Link>; corners: Corners | undefined } | undefined;
  status: RoomStatus;
  onArrange: (action: ArrangeAction) => void;
  /** Whether "Spread out" is written on its button, as on the emcee's page, or only an icon in a header. */
  labelled?: boolean;
}

/**
 * Spreads the map out to its corners, then flips and turns it to match the real room. Spreading
 * needs four people linked together, and the rest a map that's been spread.
 */
export function ArrangeControls({
  view,
  status,
  onArrange,
  labelled = false,
}: ArrangeControlsProps) {
  const open = status === "open" && view !== undefined;
  const variant = labelled ? "outline" : "ghost";
  const size = labelled ? "icon" : "icon-sm";
  return (
    <div
      aria-label="Arrange the map"
      className={labelled ? "flex flex-wrap items-center gap-2" : "flex shrink-0 items-center"}
      role="group"
    >
      <Button
        aria-label="Spread out"
        disabled={!open || !canSpread(view.links)}
        onClick={() => onArrange({ type: "spread" })}
        size={labelled ? "default" : size}
        title="Spread out"
        variant={variant}
      >
        <ExpandIcon data-icon={labelled ? "inline-start" : undefined} />
        {labelled && "Spread out"}
      </Button>
      {WAYS_ROUND.map(({ label, Icon, action }) => (
        <Button
          aria-label={label}
          disabled={!open || !view.corners}
          key={label}
          onClick={() => onArrange(action)}
          size={size}
          title={label}
          variant={variant}
        >
          <Icon />
        </Button>
      ))}
    </div>
  );
}
