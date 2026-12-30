import type { ComponentProps } from "react";
import { Button } from "@workspace/ui/components/shadcn/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@workspace/ui/components/shadcn/tooltip";

/** A button with only an icon, whose tooltip says what it does. */
export function IconButton({ label, ...props }: { label: string } & ComponentProps<typeof Button>) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button aria-label={label} size="icon-sm" type="button" variant="ghost" {...props} />
        }
      />
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}
