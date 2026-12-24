import { useSessionState } from "@workspace/ui/hooks/use-session-state";
import { AudioChoiceSchema, defaultChoice, KINDS } from "@workspace/valence-audio/settings";
import type { AudioChoice, AudioKind } from "@workspace/valence-audio/settings";
import { z } from "zod";

/** The sounds to pick from, in the order every screen lists them. */
export const SOUNDS: ReadonlyArray<{ label: string; value: AudioKind }> = [
  { label: KINDS["mood-tones"].label, value: "mood-tones" },
  { label: KINDS.ambient.label, value: "ambient" },
  { label: KINDS["blade-runner"].label, value: "blade-runner" },
];

const ChoicesSchema = z.array(AudioChoiceSchema);

/** Stored choices, one a kind at most, and nothing else. */
function parseChoices(value: unknown): Array<AudioChoice> | null {
  const parsed = ChoicesSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

/**
 * Changes the room's sound: `choose` sets its options, and `pick` switches to another kind, bringing
 * back the options that kind last had in this tab, whichever screen set them.
 */
export function useSoundChoice(choice: AudioChoice, onChange: (choice: AudioChoice) => void) {
  const [last, setLast] = useSessionState("valence:audio:choices", parseChoices, []);
  const remember = (used: AudioChoice) =>
    setLast([...last.filter((c) => c.kind !== used.kind), used]);
  return {
    choose: (next: AudioChoice) => {
      remember(next);
      onChange(next);
    },
    pick: (kind: AudioKind) => {
      if (kind === choice.kind) {
        return;
      }
      // The options being left may have been set on another screen, so this tab may not have them yet.
      remember(choice);
      onChange(last.find((c) => c.kind === kind) ?? defaultChoice(kind));
    },
  };
}
