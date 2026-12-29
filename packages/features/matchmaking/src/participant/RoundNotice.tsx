import { TriangleAlertIcon } from "lucide-react";
import { Alert, AlertAction, AlertDescription } from "@workspace/ui/components/shadcn/alert";
import { Button } from "@workspace/ui/components/shadcn/button";
import { useAudioRunning } from "@workspace/ui/hooks/effects/use-audio-running";
import { unlockAudio } from "@workspace/ui/lib/audio";
import { CAN_VIBRATE } from "../cues/haptic/canVibrate.ts";
import type { CueSense } from "../cues/cueTypes.ts";

/** What every screen before an audio round says, the start screen included. */
const SOUND_NOTICE =
  "Sound is part of this round: turn your volume all the way up, and silent mode off.";

/** Before a haptics round. A phone that can't vibrate (an iPhone) plays the sound of buzzing instead, so it needs sound. */
const HAPTIC_NOTICE = CAN_VIBRATE
  ? "Vibration is part of this round: turn off Do Not Disturb and battery saver, and keep this page open."
  : "Vibration is part of this round, but this phone can't vibrate for a web page, so it will buzz out loud: turn your volume all the way up, and silent mode off.";

/** What every screen before a round of each sense says, the start screen included, or null. */
export function roundWarning(sense: CueSense | null): string | null {
  switch (sense) {
    case "audio":
      return SOUND_NOTICE;
    case "haptic":
      return HAPTIC_NOTICE;
    default:
      return null;
  }
}

/**
 * Shown while waiting for a round that needs sound: the start screen's warning, looking the same.
 * If this browser hasn't let the page play sound (or has stopped it since), it adds a tap to turn it on.
 */
function SoundNotice({ text }: { text: string }) {
  const running = useAudioRunning();
  return (
    <Alert className="max-w-sm">
      <TriangleAlertIcon />
      <AlertDescription>
        {running ? text : `${text} This browser isn't playing sound for this page yet.`}
      </AlertDescription>
      {!running && (
        <AlertAction>
          <Button onClick={unlockAudio} size="xs" variant="outline">
            Turn on sound
          </Button>
        </AlertAction>
      )}
    </Alert>
  );
}

/** Shown while waiting, when the next round needs something of the phone: sound up, or vibration on. */
export function RoundNotice({ sense }: { sense: CueSense | null }) {
  const warning = roundWarning(sense);
  if (warning === null) {
    return null;
  }
  if (sense === "haptic" && CAN_VIBRATE) {
    return (
      <Alert className="max-w-sm">
        <TriangleAlertIcon />
        <AlertDescription>{warning}</AlertDescription>
      </Alert>
    );
  }
  return <SoundNotice text={warning} />;
}
