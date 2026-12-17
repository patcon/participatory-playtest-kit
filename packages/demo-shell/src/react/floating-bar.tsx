import type { ReactNode } from "react";
import { GripVerticalIcon, Maximize2Icon, Minimize2Icon } from "lucide-react";
import { Button } from "@workspace/ui/components/shadcn/button";
import { ButtonGroup, ButtonGroupText } from "@workspace/ui/components/shadcn/button-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@workspace/ui/components/shadcn/tooltip";
import type { useDrag } from "./drag.ts";
import { COPY } from "./placeholders.tsx";

/**
 * Where a floating bar starts on the desktop stage: level with the front's header row
 * (`FrontLayout`: a 1.75rem QR button 0.5rem in, centred in a 3rem row under the stage's 2.25rem label
 * (`RoleLabel`, badge or not) and its 1px border), `inset` from the window's side, which
 * clears that row's QR button on the left and its connection dot on the right. In rem, since it
 * runs before anything is laid out.
 */
export function headerRowStart() {
  const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  const rowMiddle = 2.25 * rem + 1 + 1.5 * rem;
  // an outline icon button's height (`size-8`)
  const bar = 2 * rem;
  return { y: rowMiddle - bar / 2, inset: 3 * rem, rem };
}

/**
 * The button group on top of a floating unit (the phone frame, the tool
 * panes): grip, header text, any other controls, then minimize/restore. The
 * grip and the text drag the unit; arrow keys move it while focus is in here.
 */
export function FloatingBar({
  drag,
  title,
  minimized,
  minimizeLabel,
  restoreLabel,
  onToggle,
  children,
}: {
  drag: ReturnType<typeof useDrag>;
  title: string;
  minimized: boolean;
  minimizeLabel: string;
  restoreLabel: string;
  /** Leave out to show no minimize/restore button. */
  onToggle?: () => void;
  children?: ReactNode;
}) {
  return (
    // Opaque under the buttons, whose dark fill is translucent: the bar floats over any front, such as a canvas.
    <ButtonGroup className="pointer-events-auto rounded-lg bg-background" {...drag.keys}>
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              variant="outline"
              size="icon"
              aria-label={COPY.move}
              aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight"
              {...drag.handle}
            />
          }
        >
          <GripVerticalIcon />
        </TooltipTrigger>
        <TooltipContent>{COPY.move}</TooltipContent>
      </Tooltip>
      <ButtonGroupText {...drag.handle} className={`${drag.handle.className} bg-background`}>
        {title}
      </ButtonGroupText>
      {children}
      {onToggle && (
        <IconButton label={minimized ? restoreLabel : minimizeLabel} onClick={onToggle}>
          {minimized ? <Maximize2Icon /> : <Minimize2Icon />}
        </IconButton>
      )}
    </ButtonGroup>
  );
}

export function IconButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={<Button variant="outline" size="icon" aria-label={label} onClick={onClick} />}
      >
        {children}
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}
