import { RotateCcwIcon, RotateCwIcon } from "lucide-react";
import { Button } from "@workspace/ui/components/shadcn/button";
import { useHold } from "../hooks/effects/useHold.ts";
import { holdStep } from "./hold.ts";

const TAP_S = holdStep(0);

/** Jumps the video back (-1) or forward (1): 10 seconds a tap, and on and on, faster and faster, while it's held. */
export function JumpButton({
  direction,
  disabled,
  onJump,
}: {
  direction: -1 | 1;
  disabled: boolean;
  onJump: (seconds: number) => void;
}) {
  const hold = useHold((seconds) => onJump(direction * seconds), disabled);
  const back = direction === -1;
  return (
    <Button
      {...hold}
      aria-label={`${back ? "Back" : "Forward"} ${TAP_S} seconds`}
      className="h-10 flex-1 touch-manipulation tabular-nums select-none [-webkit-touch-callout:none]"
      disabled={disabled}
      title="Hold to go further"
      variant="outline"
    >
      {back ? <RotateCcwIcon /> : <RotateCwIcon />}
      {back ? "−" : "+"}
      {TAP_S}s
    </Button>
  );
}
