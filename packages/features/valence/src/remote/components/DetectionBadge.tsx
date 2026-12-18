import { RefreshCwIcon } from "lucide-react";
import { Badge } from "@workspace/ui/components/shadcn/badge";
import { nextDetection } from "../lib/valence.ts";
import type { Detection } from "../lib/valence.ts";

interface DetectionBadgeProps {
  value: Detection;
  onChange: (detection: Detection) => void;
}

/** The detection as a small badge; each tap moves on to the next one. */
export function DetectionBadge({ value, onChange }: DetectionBadgeProps) {
  const next = nextDetection(value);
  return (
    <button
      aria-label={`Mode: ${value}. Tap for ${next}.`}
      onClick={() => onChange(next)}
      type="button"
    >
      <Badge variant="secondary">
        <RefreshCwIcon aria-hidden />
        {value}
      </Badge>
    </button>
  );
}
