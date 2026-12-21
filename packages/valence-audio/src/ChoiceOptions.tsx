import type { AudioChoice } from "./settings.ts";
import { VOICES } from "./voices.ts";

/** The fields for `choice`'s options, from its kind's voice, each change keeping the kind. */
export function ChoiceOptions({
  choice,
  onChange,
}: {
  choice: AudioChoice;
  onChange: (choice: AudioChoice) => void;
}) {
  switch (choice.kind) {
    case "mood-tones": {
      const { Options } = VOICES["mood-tones"];
      return (
        <Options
          onChange={(options) => onChange({ kind: "mood-tones", options })}
          value={choice.options}
        />
      );
    }
    case "ambient": {
      const { Options } = VOICES.ambient;
      return (
        <Options
          onChange={(options) => onChange({ kind: "ambient", options })}
          value={choice.options}
        />
      );
    }
    case "blade-runner": {
      const { Options } = VOICES["blade-runner"];
      return (
        <Options
          onChange={(options) => onChange({ kind: "blade-runner", options })}
          value={choice.options}
        />
      );
    }
  }
}
