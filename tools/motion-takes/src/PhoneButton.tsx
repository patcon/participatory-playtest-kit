import { useState } from "react";
import { SmartphoneIcon } from "lucide-react";
import { Qr } from "@workspace/ui/components/qr";
import { Button } from "@workspace/ui/components/shadcn/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@workspace/ui/components/shadcn/dialog";

/** Shows the code that makes a phone the pad, until one is. */
export function PhoneButton({
  linked,
  onFailed,
}: {
  linked: boolean;
  onFailed: (why: string) => void;
}) {
  const [address, setAddress] = useState<string>();
  const show = async () => {
    const response = await fetch("/api/phone", { method: "POST" });
    const said = await response.text();
    if (response.ok) {
      setAddress(said);
    } else {
      onFailed(said);
    }
  };
  return (
    <>
      <Button onClick={() => void show()} type="button" variant="outline">
        <SmartphoneIcon /> {linked ? "Phone connected" : "Use phone"}
      </Button>
      <Dialog
        onOpenChange={(open) => {
          if (!open) {
            setAddress(undefined);
          }
        }}
        open={address !== undefined && !linked}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Use your phone</DialogTitle>
            <DialogDescription>Scan this on the same Wi-Fi.</DialogDescription>
          </DialogHeader>
          {address && <Qr className="mx-auto size-64 rounded-lg" url={address} />}
        </DialogContent>
      </Dialog>
    </>
  );
}
