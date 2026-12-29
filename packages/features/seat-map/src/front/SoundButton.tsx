import { Volume2Icon, VolumeOffIcon } from "lucide-react";
import { Button } from "@workspace/ui/components/shadcn/button";

/** Turns the front's sound on, which a browser allows only from a press, and off again. */
export function SoundButton({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }) {
  const label = on ? "Turn sound off" : "Turn sound on";
  return (
    <Button
      aria-label={label}
      onClick={() => onChange(!on)}
      size="icon-sm"
      title={label}
      variant="ghost"
    >
      {on ? <Volume2Icon /> : <VolumeOffIcon />}
    </Button>
  );
}
