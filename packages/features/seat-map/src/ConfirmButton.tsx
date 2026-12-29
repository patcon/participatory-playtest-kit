import { useEmceeFrame } from "@workspace/ui/components/emcee-layout";
import { Button } from "@workspace/ui/components/shadcn/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@workspace/ui/components/shadcn/dialog";

/**
 * A large red button that asks first: `label` names it and what the dialog confirms, `description` says
 * what that does. In the emcee's tools drawer, the dialog fills the whole page, over the drawer.
 */
export function ConfirmButton({
  label,
  description,
  disabled,
  onConfirm,
}: {
  label: string;
  description: string;
  disabled: boolean;
  onConfirm: () => void;
}) {
  const frame = useEmceeFrame();
  return (
    <Dialog container={frame ?? undefined} modal="trap-focus">
      <DialogTrigger
        disabled={disabled}
        render={<Button className="h-14 text-base" variant="destructive" />}
      >
        {label}
      </DialogTrigger>
      <DialogContent contained={frame !== null} inline={frame === null} showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>{label}?</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-2">
          <DialogClose render={<Button className="h-12 text-base" variant="outline" />}>
            Cancel
          </DialogClose>
          <DialogClose
            onClick={onConfirm}
            render={<Button className="h-12 text-base" variant="destructive" />}
          >
            Reset
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}
