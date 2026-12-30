import type { ReactNode } from "react";

/** The strip under the front's video, always the same height: how many are touching, the playback control, and at the end, `children`, anything the player needs said. */
export function Strip({
  touching,
  control,
  children,
}: {
  touching: string;
  control: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="@container shrink-0 border-t">
      <div className="grid h-24 grid-cols-2 items-center gap-x-4 px-4 @3xl:h-16 @3xl:grid-cols-[1fr_auto_1fr]">
        <p className="truncate font-medium tabular-nums @3xl:text-xl" data-testid="touching">
          {touching}
        </p>
        <div className="order-last col-span-2 justify-self-center @3xl:order-none @3xl:col-span-1">
          {control}
        </div>
        <div className="min-w-0 justify-self-end text-right text-sm">{children}</div>
      </div>
    </div>
  );
}
