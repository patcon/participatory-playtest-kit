import { ArrowLeftIcon, ArrowRightIcon } from "lucide-react";
import { Button } from "@workspace/ui/components/shadcn/button";
import { useHold } from "../hooks/effects/useHold.ts";
import { holdStep } from "./hold.ts";

const TAP_S = holdStep(0);

/** Jumps the video back (-1) or forward (1): 10 seconds a tap, and on and on, faster and faster, while it's held. */
export function JumpButton({
  direction,
  disabled,
  onJump,
  size = "default",
}: {
  direction: -1 | 1;
  disabled: boolean;
  onJump: (seconds: number) => void;
  /** The default is a large arrow, for quick tapping. The small one says how far it goes. */
  size?: "default" | "sm";
}) {
  const hold = useHold((seconds) => onJump(direction * seconds), disabled);
  const back = direction === -1;
  return (
    <Button
      {...hold}
      aria-label={`${back ? "Back" : "Forward"} ${TAP_S} seconds`}
      className={`touch-manipulation tabular-nums select-none [-webkit-touch-callout:none] ${size === "default" ? "h-10 w-16" : ""}`}
      size={size}
      disabled={disabled}
      title="Hold to go further"
      variant="outline"
    >
      {back ? <ArrowLeftIcon /> : <ArrowRightIcon />}
      {size === "sm" && `${back ? "−" : "+"}${TAP_S}s`}
    </Button>
  );
}
