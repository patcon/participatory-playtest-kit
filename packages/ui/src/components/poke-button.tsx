import { useState } from "react";
import type { ReactNode } from "react";
import { cn } from "cn";
import { Button } from "@workspace/ui/components/shadcn/button";
import { usePoke } from "@workspace/ui/hooks/effects/use-poke";

/**
 * Lights up this participant's point on the screens that show everyone, only while it's pressed, so
 * they can hold it, or tap a pattern to recognise. Send what `onPoke` says on the room's `poke` stream (`pokeStream`). It turns
 * amber while lit, the colour to give the point. Without `onPoke` it's disabled.
 */
export function PokeButton({
  onPoke,
  className,
  children,
}: {
  onPoke?: (poking: boolean) => void;
  className?: string;
  children: ReactNode;
}) {
  const [el, setEl] = useState<HTMLElement | null>(null);
  const poking = usePoke(el, (next) => onPoke?.(next));
  return (
    <Button
      aria-pressed={poking}
      className={cn(
        "touch-none select-none",
        poking &&
          "border-amber-400 bg-amber-400/15 hover:bg-amber-400/15 dark:border-amber-400 dark:bg-amber-400/15 dark:hover:bg-amber-400/15",
        className,
      )}
      disabled={!onPoke}
      ref={setEl}
      variant="outline"
    >
      {children}
    </Button>
  );
}
