import type { ReactNode } from "react";
import { EyeIcon, HandIcon, XIcon } from "lucide-react";
import { cn } from "cn";
import { Button } from "@workspace/ui/components/button";
import { ButtonGroup } from "@workspace/ui/components/button-group";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerTitle,
  DrawerTrigger,
  IN_BOX,
} from "@workspace/ui/components/drawer";

/** How a preview joins the room: only looking on, unseen and unable to act, or as a participant like any other. */
export type PreviewMode = "observe" | "participate";

const MODES: Record<PreviewMode, { label: string; icon: ReactNode; title: string }> = {
  observe: {
    icon: <EyeIcon />,
    label: "Observe",
    title: "Observing: you only look on, and no one in the room can see you.",
  },
  participate: {
    icon: <HandIcon />,
    label: "Participate",
    title: "Participating: you take part, counted like anyone else.",
  },
};

export interface PreviewSheetProps {
  /** What to preview, such as a participant's view: the view itself, not a page in a frame. It should follow `mode`. */
  children: ReactNode;
  mode: PreviewMode;
  onModeChange: (mode: PreviewMode) => void;
  label?: string;
}

/**
 * A header button sliding another view in from the left over the box it's in, to see it as someone
 * else would (an emcee previewing a participant's phone); swipe left or press close to go back. The
 * button shows only its icon when its container (`@container`) is narrow. The sheet's header switches
 * between observing and participating, which the caller passes on to `children`. Observing, the view
 * mounts as the sheet opens and goes as it closes; participating, it stays mounted once closed, so
 * the previewer stays in the room.
 */
export function PreviewSheet({
  children,
  mode,
  onModeChange,
  label = "Participant preview",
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
            <ButtonGroup aria-label="Join as">
              {(["observe", "participate"] as const).map((each) => (
                <Button
                  aria-label={MODES[each].label}
                  aria-pressed={mode === each}
                  className={cn(
                    mode === each
                      ? "text-foreground dark:bg-input/50"
                      : "bg-transparent text-muted-foreground",
                  )}
                  key={each}
                  onClick={() => onModeChange(each)}
                  size="sm"
                  title={MODES[each].title}
                  variant="outline"
                >
                  {MODES[each].icon}
                  <span className="hidden @xs:inline">{MODES[each].label}</span>
                </Button>
              ))}
            </ButtonGroup>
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
          <div className="grid min-h-0 flex-1 place-items-center-safe overflow-auto bg-background">
            {children}
          </div>
        </DrawerContent>
      </div>
    </Drawer>
  );
}
