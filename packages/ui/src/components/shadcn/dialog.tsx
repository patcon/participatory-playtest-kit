import * as React from "react";
import * as DialogPrimitive from "@ui-sdk/react/dialog";
import { cn } from "cn";

import { Button } from "@workspace/ui/components/shadcn/button";
import { XIcon } from "lucide-react";

function Dialog({ ...props }: React.ComponentProps<typeof DialogPrimitive.Dialog>) {
  return <DialogPrimitive.Dialog {...props} />;
}

function DialogTrigger({ ...props }: React.ComponentProps<typeof DialogPrimitive.DialogTrigger>) {
  return <DialogPrimitive.DialogTrigger {...props} />;
}

function DialogClose({ ...props }: React.ComponentProps<typeof DialogPrimitive.DialogClose>) {
  return <DialogPrimitive.DialogClose {...props} />;
}

function DialogOverlay({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.DialogBackdrop>) {
  return (
    <DialogPrimitive.DialogBackdrop
      className={cn(
        "fixed inset-0 bg-black/10 duration-100 supports-backdrop-filter:backdrop-blur-xs data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0 data-closed:fill-mode-forwards",
        className,
      )}
      {...props}
    />
  );
}

/**
 * Marks the box a `contained` dialog fills, such as a phone frame's screen: add it to that box's
 * classes. A contained dialog goes into the top layer, above any drawer there, and anchor
 * positioning pins it and its dim to this box. Without anchor positioning they cover the window.
 */
export const DIALOG_BOX = "[anchor-name:--dialog-box] [anchor-scope:--dialog-box]";

const PINNED = "fixed [position-anchor:--dialog-box]";

/**
 * `inline` keeps the dialog and its dim in the nearest positioned box around them rather than over
 * the whole page. The Dialog's `container` moves only the dim: the dialog stays where it is, drawn
 * above the dim, a z-index over it, as long as no box between them starts a stacking context. `contained` is for a
 * Dialog whose `container` is inside a `DIALOG_BOX`: the dialog and its dim fill that box rather than the window.
 */
function DialogContent({
  className,
  children,
  inline = false,
  contained = false,
  showCloseButton = true,
  ...props
}: Omit<React.ComponentProps<typeof DialogPrimitive.DialogContent>, "children"> & {
  children?: React.ReactNode;
  contained?: boolean;
  showCloseButton?: boolean;
}) {
  return (
    <>
      <DialogOverlay
        className={cn(
          inline && "absolute z-10",
          contained && `${PINNED} inset-[anchor(top)_anchor(right)_anchor(bottom)_anchor(left)]`,
        )}
      />
      <DialogPrimitive.DialogContent
        inline={inline}
        className={cn(
          // Capped by width, not by breakpoint: inline, the box it sits in can be narrower than the window.
          // Above its dim, which the Dialog's `container` may put after it in the same stacking context.
          inline ? "absolute z-20" : "fixed",
          "top-1/2 left-1/2 grid w-full max-w-[min(calc(100%-2rem),28rem)] -translate-x-1/2 -translate-y-1/2 gap-4 rounded-xl bg-popover p-4 text-sm text-popover-foreground ring-1 ring-foreground/10 duration-100 outline-none data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:fill-mode-forwards data-closed:zoom-out-95",
          contained &&
            `${PINNED} top-[anchor(center)] left-[anchor(center)] max-w-[min(calc(anchor-size(width)-2rem),28rem)] max-h-[calc(anchor-size(height)-2rem)]`,
          className,
        )}
        {...props}
      >
        {children}
        {showCloseButton && (
          <DialogPrimitive.DialogClose
            render={<Button variant="ghost" className="absolute top-2 right-2" size="icon-sm" />}
          >
            <XIcon />
            <span className="sr-only">Close</span>
          </DialogPrimitive.DialogClose>
        )}
      </DialogPrimitive.DialogContent>
    </>
  );
}

function DialogHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div data-slot="dialog-header" className={cn("flex flex-col gap-2", className)} {...props} />
  );
}

function DialogFooter({
  className,
  showCloseButton = false,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  showCloseButton?: boolean;
}) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn(
        "-mx-4 -mb-4 flex flex-col-reverse gap-2 rounded-b-xl border-t bg-muted/50 p-4 sm:flex-row sm:justify-end",
        className,
      )}
      {...props}
    >
      {children}
      {showCloseButton && (
        <DialogPrimitive.DialogClose render={<Button variant="outline" />}>
          Close
        </DialogPrimitive.DialogClose>
      )}
    </div>
  );
}

function DialogTitle({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.DialogTitle>) {
  return (
    <DialogPrimitive.DialogTitle
      className={cn("font-heading text-base leading-none font-medium", className)}
      {...props}
    />
  );
}

function DialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.DialogDescription>) {
  return (
    <DialogPrimitive.DialogDescription
      className={cn(
        "text-sm text-muted-foreground *:[a]:underline *:[a]:underline-offset-3 *:[a]:hover:text-foreground",
        className,
      )}
      {...props}
    />
  );
}

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogTitle,
  DialogTrigger,
};
