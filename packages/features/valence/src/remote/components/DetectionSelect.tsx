import { FROSTED } from "@workspace/ui/components/emcee-layout";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/shadcn/select";
import { DETECTION_LABELS } from "../lib/instructions.ts";
import { DETECTIONS } from "../lib/valence.ts";
import type { Detection } from "../lib/valence.ts";

const ITEMS = DETECTIONS.map((value) => ({ label: DETECTION_LABELS[value], value }));

interface DetectionSelectProps {
  value: Detection;
  onChange: (detection: Detection) => void;
}

/**
 * How the phone reads, picked from a list, on a frosted tile like the phone header's others. The
 * tile shows just the detection's name, so it fits a narrow phone; the list says what each does.
 * The list takes pointers though the overlaid header doesn't, and it's modal, so the press that
 * closes it doesn't also reach the touch screen behind.
 */
export function DetectionSelect({ value, onChange }: DetectionSelectProps) {
  return (
    <Select<Detection>
      items={ITEMS}
      modal
      onValueChange={(next) => next !== null && onChange(next)}
      value={value}
    >
      <SelectTrigger
        aria-label="Detection"
        className={`${FROSTED} border-transparent hover:bg-background/90 dark:bg-background/70 dark:hover:bg-background/90`}
        size="sm"
      >
        <SelectValue className="capitalize">{() => value}</SelectValue>
      </SelectTrigger>
      <SelectContent
        align="end"
        alignItemWithTrigger={false}
        className="pointer-events-auto w-max min-w-(--anchor-width)"
      >
        {ITEMS.map((item) => (
          <SelectItem key={item.value} value={item.value}>
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
