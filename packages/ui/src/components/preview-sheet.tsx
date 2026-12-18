import type { ReactNode } from "react";
import { EyeIcon, HandIcon, PresentationIcon, XIcon } from "lucide-react";
import { CycleButton } from "@workspace/ui/components/cycle-button";
import type { CycleOption } from "@workspace/ui/components/cycle-button";
import { Button } from "@workspace/ui/components/shadcn/button";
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
const OPTIONS: ReadonlyArray<CycleOption<PreviewMode>> = (
  ["observe", "participate", "front"] as const
).map((value) => ({ value, ...MODES[value] }));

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
            <CycleButton
              aria-label="Preview as"
              onValueChange={onModeChange}
              options={OPTIONS}
              value={mode}
            />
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
