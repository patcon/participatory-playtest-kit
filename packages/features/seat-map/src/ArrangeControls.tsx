import {
  ExpandIcon,
  CaretsToAxisDashedVerticalIcon,
  CaretsToAxisDashedHorizontalIcon,
  RotateCwIcon,
} from "lucide-react";
import type { RoomStatus } from "@workspace/room/client";
import { Button } from "@workspace/ui/components/shadcn/button";
import type { ArrangeAction, Corners, Link } from "./feature.ts";
import { canSpread } from "./spread.ts";

/** Each flip's icon shows the line it mirrors across: left and right swap across a vertical one. */
const WAYS_ROUND = [
  {
    label: "Flip horizontally",
    Icon: CaretsToAxisDashedVerticalIcon,
    action: { type: "flip", axis: "horizontal" },
  },
  {
    label: "Flip vertically",
    Icon: CaretsToAxisDashedHorizontalIcon,
    action: { type: "flip", axis: "vertical" },
  },
  { label: "Turn a quarter", Icon: RotateCwIcon, action: { type: "turn" } },
] as const satisfies ReadonlyArray<{ label: string; action: ArrangeAction; Icon: unknown }>;

export interface ArrangeControlsProps {
  /** The room's view, or undefined before the first, when there's nothing to arrange. */
  view: { links: ReadonlyArray<Link>; corners: Corners | undefined } | undefined;
  status: RoomStatus;
  onArrange: (action: ArrangeAction) => void;
  /** Big buttons filling the page's width, "Spread out" written on its own row, as on the emcee's page; else icons for a header. */
  large?: boolean;
}

/**
 * Spreads the map out to its corners, then flips and turns it to match the real room. Spreading
 * needs four people linked together, and the rest a map that's been spread.
 */
export function ArrangeControls({ view, status, onArrange, large = false }: ArrangeControlsProps) {
  const open = status === "open" && view !== undefined;
  const variant = large ? "outline" : "ghost";
  const size = large ? "default" : "icon-sm";
  return (
    <div
      aria-label="Arrange the map"
      className={large ? "grid grid-cols-3 gap-2" : "flex shrink-0 items-center"}
      role="group"
    >
      <Button
        aria-label="Spread out"
        className={large ? "col-span-3 h-14 text-lg" : undefined}
        disabled={!open || !canSpread(view.links)}
        onClick={() => onArrange({ type: "spread" })}
        size={size}
        title="Spread out"
        variant={variant}
      >
        <ExpandIcon className={large ? "size-5" : undefined} />
        {large && "Spread out"}
      </Button>
      {WAYS_ROUND.map(({ label, Icon, action }) => (
        <Button
          aria-label={label}
          className={large ? "h-14" : undefined}
          disabled={!open || !view.corners}
          key={label}
          onClick={() => onArrange(action)}
          size={size}
          title={label}
          variant={variant}
        >
          <Icon className={large ? "size-6" : undefined} />
        </Button>
      ))}
    </div>
  );
}
