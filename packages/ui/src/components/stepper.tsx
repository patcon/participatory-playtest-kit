import { CheckIcon, ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { Button } from "@workspace/ui/components/shadcn/button";

/** One step: `disabled` while it can't be gone to. */
export interface StepperStep<T extends string> {
  value: T;
  label: string;
  disabled?: boolean;
}

type StepState = "done" | "current" | "upcoming";

const DOT: Record<StepState, string> = {
  current: "bg-primary text-primary-foreground",
  done: "bg-background text-primary ring-1 ring-primary",
  upcoming: "bg-muted text-muted-foreground ring-1 ring-border",
};

function stateOf(i: number, current: number): StepState {
  if (i === current) {
    return "current";
  }
  return i < current ? "done" : "upcoming";
}

function Step<T extends string>({
  step: { value, label, disabled },
  i,
  current,
  onGo,
}: {
  step: StepperStep<T>;
  i: number;
  current: number;
  onGo: (step: T) => void;
}) {
  const state = stateOf(i, current);
  return (
    <button
      aria-current={state === "current" ? "step" : undefined}
      className="flex w-16 shrink-0 cursor-pointer flex-col items-center gap-1 rounded-md py-1 outline-none focus-visible:ring-3 focus-visible:ring-ring/30 disabled:cursor-not-allowed disabled:opacity-50"
      disabled={disabled}
      onClick={() => onGo(value)}
      type="button"
    >
      <span
        className={`grid size-7 place-items-center rounded-full text-sm font-semibold tabular-nums ${DOT[state]}`}
      >
        {state === "done" ? <CheckIcon aria-hidden className="size-4" strokeWidth={3} /> : i + 1}
      </span>
      <span
        className={`text-xs ${state === "current" ? "font-semibold text-foreground" : "text-muted-foreground"}`}
      >
        {label}
      </span>
    </button>
  );
}

/**
 * The steps an emcee takes the room through, in order: a dot for each, those before the current one
 * ticked, with buttons either side to go back or on. Any step can be gone to by its dot, but for a
 * disabled one, which the buttons don't go to either.
 */
export function Stepper<T extends string>({
  steps,
  value,
  onGo,
}: {
  steps: ReadonlyArray<StepperStep<T>>;
  value: T;
  onGo: (step: T) => void;
}) {
  const current = steps.findIndex((step) => step.value === value);
  const previous = steps[current - 1];
  const next = steps[current + 1];
  return (
    <nav aria-label="Steps" className="flex items-center gap-2">
      <Button
        aria-label={previous ? `Back to ${previous.label}` : "Back"}
        disabled={!previous || previous.disabled}
        onClick={() => previous && onGo(previous.value)}
        size="icon"
        variant="outline"
      >
        <ChevronLeftIcon />
      </Button>
      <ol className="flex flex-1 items-start justify-between">
        {steps.map((step, i) => (
          <li className="flex flex-1 items-start last:flex-none" key={step.value}>
            <Step current={current} i={i} onGo={onGo} step={step} />
            {i < steps.length - 1 && (
              <span
                aria-hidden
                className={`mt-4.5 h-0.5 flex-1 ${i < current ? "bg-primary" : "bg-border"}`}
              />
            )}
          </li>
        ))}
      </ol>
      <Button
        aria-label={next ? `Next: ${next.label}` : "Next"}
        disabled={!next || next.disabled}
        onClick={() => next && onGo(next.value)}
        size="icon"
      >
        <ChevronRightIcon />
      </Button>
    </nav>
  );
}
