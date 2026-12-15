import { BirdIcon, VibrateIcon } from "lucide-react";
import { avatarImage } from "./avatar/avatarImage.ts";
import { SPECIES } from "./birdsong/birdsongCue.ts";
import type { Cue } from "./cueTypes.ts";
import { RHYTHMS } from "./haptic/hapticCue.ts";

const LABELLED = "inline-flex items-center gap-1.5 text-sm";

/** A group's cue, small enough for a card. Cards don't play sound or vibrate. */
export function CueChip({ cue }: { cue: Cue }) {
  switch (cue.type) {
    case "avatar":
      return <img alt="Group avatar" className="size-8 rounded-md" src={avatarImage(cue)} />;
    case "birdsong":
      return (
        <span className={LABELLED}>
          <BirdIcon aria-hidden className="size-4" />
          {SPECIES[cue.species]}
        </span>
      );
    case "colour":
      return (
        <span className={LABELLED}>
          <span
            aria-hidden
            className="size-3.5 rounded-full border"
            style={{ backgroundColor: cue.hex }}
          />
          {cue.name}
        </span>
      );
    case "haptic":
      return (
        <span className={LABELLED}>
          <VibrateIcon aria-hidden className="size-4" />
          {RHYTHMS[cue.rhythm].name}
        </span>
      );
  }
}
