import { useState } from "react";
import { ArrowDownUpIcon, MinusIcon, PlusIcon } from "lucide-react";
import { Button } from "@workspace/ui/components/shadcn/button";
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
 * The current label in a window one row high, the others rolling through it, so cycling reads as
 * rolling to the next option. All labels stack in one column, so the window is as wide as the
 * widest and never jumps.
 */
function Roll({ labels, at, row }: { labels: ReadonlyArray<string>; at: number; row: number }) {
  return (
    <span className="relative block overflow-hidden" style={{ height: row }}>
      <span
        className="flex flex-col transition-transform duration-200 ease-out motion-reduce:transition-none"
        style={{ transform: `translateY(-${at * row}px)` }}
      >
        {labels.map((label) => (
          <span
            aria-hidden={label !== labels[at]}
            className="flex shrink-0 items-center justify-center whitespace-nowrap"
            key={label}
            style={{ height: row }}
          >
            {label}
          </span>
        ))}
      </span>
    </span>
  );
}

const FIT_PILL =
  "absolute bottom-full left-1/2 mb-1 -translate-x-1/2 rounded-full border bg-background px-2 text-[0.6875rem] font-medium shadow-xs";

/** The number, with the fit above it; clicking it cycles Smart → Min → Max. With groups set, the fit is hidden but keeps its space. */
function NumberWithFit({ grouping, onCycle }: { grouping: Grouping; onCycle: () => void }) {
  if (grouping.by === "groupCount") {
    return (
      <span className="relative block">
        {grouping.groupCount}
        <span className={`invisible ${FIT_PILL}`}>
          <Roll at={0} labels={["Smart"]} row={18} />
        </span>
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
        <span className={FIT_PILL}>
          <Roll at={at} labels={FITS.map((fit) => FIT_LABELS[fit])} row={18} />
        </span>
      </span>
    </button>
  );
}

/** Groups or people per group; clicking rolls to the other. */
function ModeToggle({ grouping, onSwitch }: { grouping: Grouping; onSwitch: () => void }) {
  const at = grouping.by === "groupCount" ? 0 : 1;
  const current = (MODE_LABELS[at] ?? "").toLowerCase();
  const next = (MODE_LABELS[1 - at] ?? "").toLowerCase();
  return (
    <Button
      aria-label={`Setting ${current}. Switch to ${next}`}
      onClick={onSwitch}
      variant="outline"
    >
      <ArrowDownUpIcon />
      <Roll at={at} labels={MODE_LABELS} row={20} />
    </Button>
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
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-7 pt-4">
        <ModeToggle grouping={grouping} onSwitch={() => act("switch")} />
        <div className="ml-auto flex items-center gap-3">
          <Button
            aria-label={`Fewer ${noun}`}
            disabled={!canStep(grouping, -1)}
            onClick={() => act("fewer")}
            size="icon"
            variant="outline"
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
            disabled={!canStep(grouping, 1)}
            onClick={() => act("more")}
            size="icon"
            variant="outline"
          >
            <PlusIcon />
          </Button>
        </div>
      </div>
      <SplitBar
        concerns={groupConcerns(sizes, grouping, maxDistinct)}
        ready={ready}
        sizes={sizes}
      />
    </div>
  );
}
