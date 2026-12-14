import { ACTIVITY_FADE_IN_MS } from "./finale.ts";

/** Stands in for whatever the room gathers for, which this demo doesn't have. Fades in over what's behind it. */
export function ActivityCard() {
  return (
    <div
      className="absolute inset-0 grid animate-fade-in place-items-center bg-background p-6 motion-reduce:animate-none"
      style={{ animationDuration: `${ACTIVITY_FADE_IN_MS}ms` }}
    >
      <div className="flex w-full max-w-sm flex-col items-center gap-3 rounded-lg border border-dashed bg-card p-6 text-center text-card-foreground">
        <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
          Placeholder
        </p>
        <h2 className="text-2xl font-semibold">Activity</h2>
        <p className="text-muted-foreground">
          Everyone&rsquo;s here. This is where the activity the room gathered for would begin.
        </p>
      </div>
    </div>
  );
}
