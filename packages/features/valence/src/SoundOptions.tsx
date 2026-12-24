import type { ComponentProps, ReactNode } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@workspace/ui/components/shadcn/dialog";
import { ChoiceOptions, KINDS } from "@workspace/valence-audio";
import type { AudioChoice } from "@workspace/valence-audio";

/**
 * The sound's options in a dialog, kept inside `frame` (a `DIALOG_BOX`) if there is one. Opened by
 * the `DialogTrigger` in `children`, or by `open`. `finalFocus` is where focus goes as it closes, if
 * not to the trigger.
 */
export function SoundOptions({
  choice,
  onChange,
  frame,
  finalFocus,
  children,
  ...dialog
}: {
  choice: AudioChoice;
  onChange: (choice: AudioChoice) => void;
  frame: HTMLElement | null;
  finalFocus?: ComponentProps<typeof DialogContent>["finalFocus"];
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  children?: ReactNode;
}) {
  return (
    <Dialog container={frame ?? undefined} modal="trap-focus" {...dialog}>
      {children}
      <DialogContent
        className="grid-rows-[auto_1fr]"
        contained={frame !== null}
        finalFocus={finalFocus}
      >
        <DialogHeader>
          <DialogTitle>{KINDS[choice.kind].label}</DialogTitle>
          <DialogDescription>How the room&rsquo;s mood sounds.</DialogDescription>
        </DialogHeader>
        <div className="flex min-h-0 flex-col gap-3 overflow-auto text-sm">
          <ChoiceOptions choice={choice} onChange={onChange} />
        </div>
      </DialogContent>
    </Dialog>
  );
}
