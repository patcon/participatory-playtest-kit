import { CheckIcon, ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { Button } from "@workspace/ui/components/button";
import { PhaseSchema } from "../../shared/arrivals.ts";
import type { Phase } from "../../shared/arrivals.ts";

const PHASES = PhaseSchema.options;

const LABELS: Record<Phase, string> = { activity: "Activity", arriving: "Arriving" };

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

function Step({
  phase,
  i,
  current,
  onGo,
}: {
  phase: Phase;
  i: number;
  current: number;
  onGo: (phase: Phase) => void;
}) {
  const state = stateOf(i, current);
  return (
    <button
      aria-current={state === "current" ? "step" : undefined}
      className="flex w-16 shrink-0 cursor-pointer flex-col items-center gap-1 rounded-md py-1 outline-none focus-visible:ring-3 focus-visible:ring-ring/30"
      onClick={() => onGo(phase)}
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
        {LABELS[phase]}
      </span>
    </button>
  );
}

/**
 * Where the room is, and the way between: Back and Next either side of the steps, done ones ticked
 * and the current one filled. Tapping a step goes straight to it.
 */
export function PhaseStepper({ phase, onGo }: { phase: Phase; onGo: (phase: Phase) => void }) {
  const current = PHASES.indexOf(phase);
  const previous = PHASES[current - 1];
  const next = PHASES[current + 1];
  return (
    <nav aria-label="Steps" className="flex items-center gap-2">
      <Button
        aria-label={previous ? `Back to ${LABELS[previous]}` : "Back"}
        disabled={!previous}
        onClick={() => previous && onGo(previous)}
        size="icon"
        variant="outline"
      >
        <ChevronLeftIcon />
      </Button>
      <ol className="flex flex-1 items-start justify-between">
        {PHASES.map((step, i) => (
          <li className="flex flex-1 items-start last:flex-none" key={step}>
            <Step current={current} i={i} onGo={onGo} phase={step} />
            {/* The line on to the next step: filled once the room is past it. Level with the dots' centres. */}
            {i < PHASES.length - 1 && (
              <span
                aria-hidden
                className={`mt-4.5 h-0.5 flex-1 ${i < current ? "bg-primary" : "bg-border"}`}
              />
            )}
          </li>
        ))}
      </ol>
      <Button
        aria-label={next ? `Next: ${LABELS[next]}` : "Next"}
        disabled={!next}
        onClick={() => next && onGo(next)}
        size="icon"
      >
        <ChevronRightIcon />
      </Button>
    </nav>
  );
}
