import { useState } from "react";
import type { ReactNode } from "react";
import { ArrowDownUpIcon, MinusIcon, PlusIcon } from "lucide-react";
import { Button } from "@workspace/ui/components/button";
import { FITS } from "../matching/match.ts";
import type { Fit, Grouping } from "../matching/match.ts";
import { groupConcerns, groupSizes, MIN_GROUP_SIZE, startBlocker } from "../matching/split.ts";
import { canStep, nextGrouping } from "./nextGrouping.ts";
import type { WizardAction } from "./nextGrouping.ts";

const FIT_LABELS: Record<Fit, string> = { max: "Max", min: "Min", smart: "Smart" };
const MODE_LABELS = ["Groups", "People per group"];

/** Above this many groups, segments are too narrow to label with their size. */
const MAX_LABELLED_GROUPS = 12;

/**
 * A one-option window styled like segmented tabs. The pill stays put and the labels slide up or
 * down through it, so cycling reads as rolling to the next option.
 */
function CycleTrack({
  labels,
  at,
  row,
  className = "",
  icon,
}: {
  labels: ReadonlyArray<string>;
  at: number;
  row: number;
  className?: string;
  icon?: ReactNode;
}) {
  return (
    <span className={`block rounded-lg bg-muted p-0.5 ${className}`}>
      <span
        className="relative flex overflow-hidden rounded-md bg-background shadow-sm ring ring-border"
        style={{ height: row }}
      >
        {icon && (
          <span className="pointer-events-none absolute inset-y-0 left-2 z-1 flex items-center text-muted-foreground">
            {icon}
          </span>
        )}
        <span
          className="flex w-full flex-col transition-transform duration-200 ease-out motion-reduce:transition-none"
          style={{ transform: `translateY(-${at * row}px)` }}
        >
          {labels.map((label) => (
            <span
              className={`flex shrink-0 items-center font-medium whitespace-nowrap ${icon ? "pl-7" : "justify-center"}`}
              key={label}
              style={{ height: row }}
            >
              {label}
            </span>
          ))}
        </span>
      </span>
    </span>
  );
}

/** The number, with the fit above it; clicking it cycles Smart → Min → Max. With groups set, the fit is hidden but keeps its space. */
function NumberWithFit({ grouping, onCycle }: { grouping: Grouping; onCycle: () => void }) {
  const fitClass = "absolute bottom-full left-1/2 mb-1 w-16 -translate-x-1/2 text-[0.6875rem]";
  if (grouping.by === "groupCount") {
    return (
      <span className="relative block">
        {grouping.groupCount}
        <CycleTrack at={0} className={`invisible ${fitClass}`} labels={["Smart"]} row={18} />
      </span>
    );
  }
  const at = FITS.indexOf(grouping.fit);
  const next = FITS[(at + 1) % FITS.length] ?? "smart";
  return (
    <button
      aria-label={`${grouping.groupSize} per group, ${FIT_LABELS[grouping.fit]}. Switch to ${FIT_LABELS[next]}`}
      className="w-full cursor-pointer rounded-md hover:bg-muted"
      onClick={onCycle}
      type="button"
    >
      <span className="relative block">
        {grouping.groupSize}
        <CycleTrack
          at={at}
          className={fitClass}
          labels={FITS.map((fit) => FIT_LABELS[fit])}
          row={18}
        />
      </span>
    </button>
  );
}

/** Groups or people per group, in a segmented-style window; clicking rolls to the other. */
function ModeToggle({ grouping, onSwitch }: { grouping: Grouping; onSwitch: () => void }) {
  const at = grouping.by === "groupCount" ? 0 : 1;
  const current = (MODE_LABELS[at] ?? "").toLowerCase();
  const next = (MODE_LABELS[1 - at] ?? "").toLowerCase();
  return (
    <button
      aria-label={`Setting ${current}. Switch to ${next}`}
      className="cursor-pointer rounded-lg text-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
      onClick={onSwitch}
      type="button"
    >
      <CycleTrack
        at={at}
        className="w-37"
        icon={<ArrowDownUpIcon className="size-3.5" />}
        labels={MODE_LABELS}
        row={32}
      />
    </button>
  );
}

/**
 * How the people ready now split: a bar cut into one segment per group, read out as one line to
 * screen readers. Shown even before anyone's ready, so the setting is visible up front.
 */
function SplitBar({
  ready,
  sizes,
  concerns,
}: {
  ready: number;
  sizes: ReadonlyArray<number>;
  concerns: ReadonlyArray<boolean>;
}) {
  const summary = `${ready} ready, ${sizes.length} ${sizes.length === 1 ? "group" : "groups"} of ${sizes.join(", ")}`;
  return (
    <div
      aria-label={summary}
      className="flex h-7 w-full gap-0.5 overflow-hidden rounded-md bg-muted"
      role="img"
    >
      {sizes.map((size, i) => (
        <div
          className={`grid min-w-0 place-items-center text-xs font-semibold text-white tabular-nums ${concerns[i] ? "bg-orange-500" : "bg-neutral-500 odd:bg-neutral-500/80"}`}
          key={i}
          style={{ flexGrow: Math.max(size, 0.4) * 10 }}
        >
          {sizes.length <= MAX_LABELLED_GROUPS ? size : null}
        </div>
      ))}
    </div>
  );
}

interface GroupSegmentWizardProps {
  /** The room's grouping: which number the emcee sets is `grouping.by`. */
  grouping: Grouping;
  /** How many the next round would match. */
  ready: number;
  /** How many groups the cue can tell apart. */
  maxDistinct: number;
  onChange: (grouping: Grouping) => void;
}

/**
 * The emcee's control for dividing the room: one −/+ row, set as groups or as people per group (the
 * chip switches), with a fit when people per group is set, and a bar showing how the people ready
 * split. What it shows is what Start makes; its setting is the room's, so it's shared and kept.
 */
export function GroupSegmentWizard({
  grouping,
  ready,
  maxDistinct,
  onChange,
}: GroupSegmentWizardProps) {
  const [lastFit, setLastFit] = useState<Fit>(grouping.by === "groupSize" ? grouping.fit : "smart");
  const act = (action: WizardAction) => {
    const fit = grouping.by === "groupSize" ? grouping.fit : lastFit;
    const next = nextGrouping(grouping, action, ready, fit);
    if (next.by === "groupSize") {
      setLastFit(next.fit);
    }
    onChange(next);
  };
  const sizes = groupSizes(ready, grouping);
  const warn = ready >= MIN_GROUP_SIZE && startBlocker(ready, grouping, maxDistinct) !== null;
  const noun = grouping.by === "groupCount" ? "groups" : "people per group";
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3 pt-4">
        <div className="min-w-0 flex-1 text-sm">
          <ModeToggle grouping={grouping} onSwitch={() => act("switch")} />
        </div>
        <Button
          aria-label={`Fewer ${noun}`}
          className="rounded-full"
          disabled={!canStep(grouping, -1)}
          onClick={() => act("fewer")}
          size="icon"
          variant="secondary"
        >
          <MinusIcon />
        </Button>
        <span
          className={`w-10 text-center text-2xl font-semibold tabular-nums ${warn ? "text-orange-500" : ""}`}
          data-testid="grouping-number"
        >
          <NumberWithFit grouping={grouping} onCycle={() => act("cycleFit")} />
        </span>
        <Button
          aria-label={`More ${noun}`}
          className="rounded-full"
          disabled={!canStep(grouping, 1)}
          onClick={() => act("more")}
          size="icon"
          variant="secondary"
        >
          <PlusIcon />
        </Button>
      </div>
      <SplitBar
        concerns={groupConcerns(sizes, grouping, maxDistinct)}
        ready={ready}
        sizes={sizes}
      />
    </div>
  );
}
