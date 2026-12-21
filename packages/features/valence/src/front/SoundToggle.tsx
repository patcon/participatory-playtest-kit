import { FROSTED_OUTLINE } from "@workspace/ui/components/emcee-layout";
import { Button } from "@workspace/ui/components/shadcn/button";
import { Volume2Icon, VolumeXIcon } from "lucide-react";

/**
 * The front's sound on/off, beside the view and geometry buttons: it starts or stops the emcee's
 * sound wherever it plays, as the Audio tool's Start and Stop do. Its name shows beside its icon,
 * and only the icon when the container (`@container`) is narrow, as a `CycleButton`'s does.
 */
export function SoundToggle({ playing, onToggle }: { playing: boolean; onToggle: () => void }) {
  return (
    <Button
      aria-label="Sound"
      aria-pressed={playing}
      className={FROSTED_OUTLINE}
      data-testid="front-sound"
      onClick={onToggle}
      size="sm"
      title={playing ? "Sound on. Press to stop it." : "Sound off. Press to start it."}
      variant="outline"
    >
      {playing ? <Volume2Icon /> : <VolumeXIcon />}
      <span className="hidden @xs:inline">{playing ? "Sound on" : "Sound off"}</span>
    </Button>
  );
}
