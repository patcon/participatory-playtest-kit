import { RotateCcwIcon } from "lucide-react";
import { Button } from "@workspace/ui/components/shadcn/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@workspace/ui/components/shadcn/tooltip";

/**
 * A demo's reset, as an icon: `description` says what it puts back, in its tooltip. Every demo's
 * reset looks like this, wherever its shell places it.
 */
export function ResetDemoButton({
  description,
  disabled,
  onReset,
}: {
  description: string;
  disabled: boolean;
  onReset: () => void;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            aria-label="Reset demo"
            disabled={disabled}
            onClick={onReset}
            size="icon"
            variant="destructive"
          />
        }
      >
        <RotateCcwIcon />
      </TooltipTrigger>
      <TooltipContent>Reset demo: {description}</TooltipContent>
    </Tooltip>
  );
}
