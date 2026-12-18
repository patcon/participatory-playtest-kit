import type { ReactNode } from "react";
import { cn } from "cn";
import { SegmentedControl, SegmentedControlItem } from "@ui-sdk/react/segmented-control";
import { buttonVariants } from "@workspace/ui/components/shadcn/button";

export interface CycleOption<T extends string> {
  value: T;
  /** The option's name, on the button while it's current. */
  label: string;
  /** Shown beside the label, and in its place when the container (`@container`) is narrow. */
  icon?: ReactNode;
  /** Said of the option while it's current, as a sentence in the button's tooltip; its label by default. */
  title?: string;
}

export interface CycleButtonProps<T extends string> {
  /** The order a press steps through, back to the first after the last. */
  options: ReadonlyArray<CycleOption<T>>;
  value: T;
  onValueChange: (value: T) => void;
  "aria-label": string;
  /** Such as frosting for an overlaid header; it lands on the outline button. */
  className?: string;
}

/**
 * One outline button showing the current option, which a press, Space or Enter steps to the next.
 * Underneath it's a radio group (one tab stop, arrow keys to switch). All items share one spot: the
 * next option sits on top, transparent, so a press lands on it and checks it. Space and Enter step
 * to it too, as they would press a button, and focus follows. The spot is as wide as the longest
 * label, so it doesn't jump.
 */
export function CycleButton<T extends string>({
  options,
  value,
  onValueChange,
  "aria-label": ariaLabel,
  className,
}: CycleButtonProps<T>) {
  const index = options.findIndex((option) => option.value === value);
  const current = options[index];
  const next = options[(index + 1) % options.length].value;
  return (
    <SegmentedControl
      aria-label={ariaLabel}
      className={cn(
        buttonVariants({ size: "sm", variant: "outline" }),
        "grid px-0 has-focus-visible:border-ring has-focus-visible:ring-3 has-focus-visible:ring-ring/30",
        className,
      )}
      onKeyDown={(event) => {
        if (event.key !== " " && event.key !== "Enter") {
          return;
        }
        // Also keeps the key from pressing the focused, already checked item.
        event.preventDefault();
        onValueChange(next);
        event.currentTarget
          .querySelector<HTMLElement>(`[data-cycle-value="${CSS.escape(next)}"]`)
          ?.focus();
      }}
      onValueChange={(picked) => picked && onValueChange(picked)}
      title={`${current.title ?? `${current.label}.`} Press, or Space, to switch.`}
      value={value}
    >
      {options.map((option) => (
        <SegmentedControlItem
          aria-label={option.label}
          className={cn(
            "col-start-1 row-start-1 flex h-full items-center justify-center gap-1 px-3 outline-none data-checked:pointer-events-none data-unchecked:opacity-0 [&_svg]:size-4",
            option.value === next ? "z-10" : "pointer-events-none",
          )}
          data-cycle-value={option.value}
          key={option.value}
          value={option.value}
        >
          {option.icon}
          <span className={option.icon ? "hidden @xs:inline" : undefined}>{option.label}</span>
        </SegmentedControlItem>
      ))}
    </SegmentedControl>
  );
}
