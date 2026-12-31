import { useState } from "react";
import { useAudioRunning } from "@workspace/ui/hooks/effects/use-audio-running";
import { unlockAudio } from "@workspace/ui/lib/audio";

/** Whether this screen's sound is on, and how to switch it from a press, which a browser needs to play any. */
export function useSoundSwitch() {
  const running = useAudioRunning();
  const [muted, setMuted] = useState(false);
  return {
    on: running && !muted,
    onChange: (on: boolean) => {
      if (on) {
        unlockAudio();
      }
      setMuted(!on);
    },
  };
}
