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

/** A large red button that asks first: `label` names it and what the dialog confirms, `description` says what that does. */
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
  return (
    <Dialog modal="trap-focus">
      <DialogTrigger
        disabled={disabled}
        render={<Button className="h-14 text-base" variant="destructive" />}
      >
        {label}
      </DialogTrigger>
      <DialogContent inline showCloseButton={false}>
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
