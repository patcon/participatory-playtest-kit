import type { ReactNode } from "react";
import { EyeIcon, HandIcon, PresentationIcon, XIcon } from "lucide-react";
import { cn } from "cn";
import { SegmentedControl, SegmentedControlItem } from "@ui-sdk/react/segmented-control";
import { Button, buttonVariants } from "@workspace/ui/components/shadcn/button";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerTitle,
  DrawerTrigger,
  IN_BOX,
} from "@workspace/ui/components/shadcn/drawer";

/**
 * What a preview shows: a participant's screen only looking on, unseen and unable to act; a
 * participant's screen as a participant like any other; or the front screen the room watches.
 */
export type PreviewMode = "observe" | "participate" | "front";

const MODES: Record<PreviewMode, { label: string; icon: ReactNode; title: string }> = {
  observe: {
    icon: <EyeIcon />,
    label: "Observer",
    title: "Observing: you only look on, and no one in the room can see you.",
  },
  participate: {
    icon: <HandIcon />,
    label: "Participant",
    title: "Participating: you take part, counted like anyone else.",
  },
  front: {
    icon: <PresentationIcon />,
    label: "Front",
    title: "Front: the screen the whole room watches.",
  },
};

/** The order the mode button steps through, back to the first after the last. */
const CYCLE: ReadonlyArray<PreviewMode> = ["observe", "participate", "front"];

/**
 * The modes as a radio group (one tab stop, arrow keys to switch) drawn as one button showing the
 * current mode. All items share one spot: the next mode in `CYCLE` sits on top, transparent, so a
 * press lands on it and checks it. Space and Enter step to it too, as they would press a button,
 * and focus follows. The spot is as wide as the longest label, so it doesn't jump.
 */
function ModeSwitch({ mode, onModeChange }: Pick<PreviewSheetProps, "mode" | "onModeChange">) {
  const next = CYCLE[(CYCLE.indexOf(mode) + 1) % CYCLE.length];
  return (
    <SegmentedControl
      aria-label="Preview as"
      className={cn(
        buttonVariants({ size: "sm", variant: "outline" }),
        "grid px-0 has-focus-visible:border-ring has-focus-visible:ring-3 has-focus-visible:ring-ring/30",
      )}
      onKeyDown={(event) => {
        if (event.key !== " " && event.key !== "Enter") {
          return;
        }
        // Also keeps the key from pressing the focused, already checked item.
        event.preventDefault();
        onModeChange(next);
        event.currentTarget
          .querySelector<HTMLElement>(`[aria-label="${MODES[next].label}"]`)
          ?.focus();
      }}
      onValueChange={(next) => next && onModeChange(next)}
      title={`${MODES[mode].title} Press, or Space, to switch.`}
      value={mode}
    >
      {CYCLE.map((each) => (
        <SegmentedControlItem
          aria-label={MODES[each].label}
          className={cn(
            "col-start-1 row-start-1 flex h-full items-center justify-center gap-1 px-3 outline-none data-checked:pointer-events-none data-unchecked:opacity-0 [&_svg]:size-4",
            each === next ? "z-10" : "pointer-events-none",
          )}
          key={each}
          value={each}
        >
          {MODES[each].icon}
          <span className="hidden @xs:inline">{MODES[each].label}</span>
        </SegmentedControlItem>
      ))}
    </SegmentedControl>
  );
}

export interface PreviewSheetProps {
  /** What to preview, such as a participant's view: the view itself, not a page in a frame. It should follow `mode`. */
  children: ReactNode;
  mode: PreviewMode;
  onModeChange: (mode: PreviewMode) => void;
  label?: string;
}

/**
 * A header button sliding another view in from the left over the box it's in, to see it as someone
 * else would (an emcee previewing a participant's phone); swipe its header left or press close to go
 * back. The view below the header keeps its own drags, so using it never closes the sheet. The
 * button shows only its icon when its container (`@container`) is narrow. The sheet's header steps
 * through observing, participating and the front screen, which the caller passes on to `children`.
 * Participating, the view stays mounted once closed, so the previewer stays in the room; otherwise
 * it mounts as the sheet opens and goes as it closes.
 */
export function PreviewSheet({
  children,
  mode,
  onModeChange,
  label = "Preview",
}: PreviewSheetProps) {
  return (
    <Drawer driver="pointer" modal={false} swipeDirection="left">
      <DrawerTrigger
        render={
          <Button
            aria-label={label}
            size="sm"
            title={`${label}: ${MODES[mode].title}`}
            variant="outline"
          />
        }
      >
        {MODES[mode].icon}
        <span className="hidden @xs:inline">Preview</span>
      </DrawerTrigger>
      <div className={IN_BOX}>
        <DrawerContent
          className="@container rounded-none border-0 data-[swipe-axis=x]:w-full data-[swipe-axis=x]:sm:max-w-none"
          keepMounted={mode === "participate"}
        >
          <div className="flex h-12 shrink-0 items-center gap-1 border-b bg-muted px-2">
            <DrawerTitle className="flex-1 truncate px-2 text-xs font-normal text-muted-foreground">
              {label}
            </DrawerTitle>
            <ModeSwitch mode={mode} onModeChange={onModeChange} />
            <DrawerClose
              render={
                <Button
                  aria-label={`Close ${label.toLowerCase()}`}
                  size="icon-sm"
                  variant="ghost"
                />
              }
            >
              <XIcon />
            </DrawerClose>
          </div>
          <div
            className="grid min-h-0 flex-1 place-items-center-safe overflow-auto bg-background"
            data-drawer-no-drag
          >
            {children}
          </div>
        </DrawerContent>
      </div>
    </Drawer>
  );
}
