import type { ReactNode } from "react";
import { EarIcon, VibrateIcon } from "lucide-react";
import { useHapticLoop } from "../hooks/effects/useHapticLoop.ts";
import type { HapticMode } from "../hooks/effects/useHapticLoop.ts";
import { useLoopingSound } from "../hooks/effects/useLoopingSound.ts";
import type { AvatarCue } from "./avatar/avatarCue.ts";
import { avatarImage } from "./avatar/avatarImage.ts";
import { SPECIES } from "./birdsong/birdsongCue.ts";
import type { BirdsongCue } from "./birdsong/birdsongCue.ts";
import { RECORDINGS } from "./birdsong/recordings.ts";
import type { ColourCue } from "./colour/colourCue.ts";
import type { Cue } from "./cueTypes.ts";
import { RHYTHM_PERIOD_MS, RHYTHMS } from "./haptic/hapticCue.ts";
import type { HapticCue } from "./haptic/hapticCue.ts";

const SCREEN = "absolute inset-0 flex flex-col items-center justify-center p-8 text-center";

/** How bright a `#rrggbb` colour looks, 0 (black) to 255 (white), weighting green most as eyes do. */
function brightness(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
  return (299 * r + 587 * g + 114 * b) / 1000;
}

/** The screen filled with the group's colour, its name large, and `children` below it. */
function ColourCueView({ cue, children }: { cue: ColourCue; children?: ReactNode }) {
  const ink = brightness(cue.hex) > 150 ? "text-black" : "text-white";
  return (
    <div className={`${SCREEN} gap-8 ${ink}`} style={{ backgroundColor: cue.hex }}>
      <p className="text-6xl font-bold">{cue.name}</p>
      {children}
    </div>
  );
}

/** The group's avatar, as large as the screen allows, with `children` below it. */
function AvatarCueView({ cue, children }: { cue: AvatarCue; children?: ReactNode }) {
  return (
    <div className={`${SCREEN} gap-8 bg-background`}>
      <img
        alt="Your group's avatar"
        className="aspect-square w-full max-w-80 rounded-3xl"
        src={avatarImage(cue)}
      />
      {children}
    </div>
  );
}

/**
 * The group's birdsong, playing on a loop. It's sound-only: the point is finding each other by ear,
 * so the species is named only, and small, when the sound can't play on this phone.
 */
function BirdsongCueView({ cue, children }: { cue: BirdsongCue; children?: ReactNode }) {
  const status = useLoopingSound(RECORDINGS[cue.species]);
  return (
    <div className={`${SCREEN} gap-6 bg-background`}>
      <EarIcon aria-hidden className="size-24 text-muted-foreground" />
      <p className="text-4xl font-bold">Listen</p>
      {status === "unavailable" ? (
        <p className="max-w-sm text-sm text-muted-foreground">
          {`The sound can't play on this phone. Your group's bird is the ${SPECIES[cue.species].toLowerCase()}: ask around.`}
        </p>
      ) : (
        <p className="max-w-sm text-muted-foreground">
          {status === "loading"
            ? "Loading the sound…"
            : "Find phones playing the same sound as yours."}
        </p>
      )}
      {children}
    </div>
  );
}

const HAPTIC_INSTRUCTIONS: Record<Exclude<HapticMode, "unavailable">, string> = {
  sound:
    "Your phone can't vibrate, so it's buzzing out loud. Find others with the same vibration pattern.",
  vibrate: "Your phone should be buzzing. Find others with the same vibration pattern.",
};

/**
 * The group's rhythm, buzzing over and over: vibrating, or on a phone that can't (iPhones), the
 * sound of it. People find each other by holding each other's phones, or pressing them together,
 * so the rhythm is named only, and small, when this phone can do neither.
 */
function HapticCueView({ cue, children }: { cue: HapticCue; children?: ReactNode }) {
  const { name, dots, pattern } = RHYTHMS[cue.rhythm];
  const mode = useHapticLoop(pattern, RHYTHM_PERIOD_MS);
  return (
    <div className={`${SCREEN} gap-6 bg-background`}>
      <VibrateIcon aria-hidden className="size-24 text-muted-foreground" />
      <p className="text-4xl font-bold">Feel</p>
      {mode === "unavailable" ? (
        <p className="max-w-sm text-sm text-muted-foreground">
          {`This phone can't vibrate or play sound for this page. Your group's pattern is ${name.toLowerCase()} (${dots}): feel other people's phones, and ask around.`}
        </p>
      ) : (
        <p className="max-w-sm text-muted-foreground">{HAPTIC_INSTRUCTIONS[mode]}</p>
      )}
      {children}
    </div>
  );
}

/** A group's cue, filling the screen, with `children` (what to do about it) over it. One renderer per cue type. */
export function CueView({ cue, children }: { cue: Cue; children?: ReactNode }) {
  switch (cue.type) {
    case "avatar":
      return <AvatarCueView cue={cue}>{children}</AvatarCueView>;
    case "birdsong":
      return <BirdsongCueView cue={cue}>{children}</BirdsongCueView>;
    case "colour":
      return <ColourCueView cue={cue}>{children}</ColourCueView>;
    case "haptic":
      return <HapticCueView cue={cue}>{children}</HapticCueView>;
  }
}
