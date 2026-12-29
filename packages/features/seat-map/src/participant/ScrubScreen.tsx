import type { ReactNode } from "react";
import { VibrateIcon, Volume2Icon } from "lucide-react";
import { useStream } from "@workspace/room/react";
import type { RoomStatus, StreamStore } from "@workspace/room/client";
import type { ChannelsOf } from "@workspace/room";
import { FROSTED_OUTLINE, PhoneHeader } from "@workspace/ui/components/emcee-layout";
import { Button } from "@workspace/ui/components/shadcn/button";
import { useWakeLock } from "@workspace/ui/hooks/effects/use-wake-lock";
import { unlockAudio } from "@workspace/ui/lib/audio";
import type { ParticipantView, SeatMapTypes } from "../feature.ts";
import { useBuzz } from "../hooks/effects/useBuzz.ts";
import { useSound } from "../hooks/effects/useSound.ts";
import { levelAt } from "../scrub.ts";

/** A phone's whole screen in one colour, with its header over it, and anything else in its middle. */
function Lit({
  colour,
  glideMs = 0,
  level,
  status,
  readOnly = false,
  children,
}: {
  colour: string;
  glideMs?: number;
  level: number;
  status: RoomStatus;
  readOnly?: boolean;
  children?: ReactNode;
}) {
  return (
    <div className="relative flex size-full flex-col">
      <div
        className="absolute inset-0"
        data-level={level.toFixed(2)}
        data-testid="scrub-screen"
        style={{ backgroundColor: colour, transition: `background-color ${glideMs}ms linear` }}
      />
      <PhoneHeader overlaid readOnly={readOnly} status={status} />
      <div className="relative flex flex-1 flex-col items-center justify-end gap-4 p-6 pb-12">
        {children}
      </div>
    </div>
  );
}

/** A phone while the map's scrubbed: black and silent, coming up in colour, sound or buzzing the nearer a circle's centre is to its place. */
export function ScrubScreen({
  scrubbing: { colour, sound, haptics, radius, fade, glideMs, place },
  streams,
  status,
}: {
  scrubbing: NonNullable<ParticipantView["scrubbing"]>;
  streams: StreamStore<ChannelsOf<SeatMapTypes>>;
  status: RoomStatus;
}) {
  const pointers = useStream(streams, "pointer");
  const level = place ? levelAt(place, pointers.values(), { radius, fade }) : 0;
  const audible = useSound(sound, level, glideMs);
  useBuzz(haptics.on, level, sound.on);
  useWakeLock(true);
  return (
    <Lit
      colour={colour.on ? `color-mix(in oklab, ${colour.hex} ${level * 100}%, black)` : "black"}
      glideMs={glideMs}
      level={level}
      status={status}
    >
      {/* A page can vibrate only once it's been tapped, too. */}
      {(sound.on || haptics.on) && !audible && (
        <Button
          className={`h-14 px-6 text-base ${FROSTED_OUTLINE}`}
          onClick={unlockAudio}
          variant="outline"
        >
          {sound.on ? <Volume2Icon className="size-5" /> : <VibrateIcon className="size-5" />}
          {sound.on ? "Tap for sound" : "Tap to feel it"}
        </Button>
      )}
      {!place && <p className="text-sm text-white/60">You&rsquo;re not on the map</p>}
    </Lit>
  );
}

/** What someone only looking on sees meanwhile: they have no seat, so a phone that's never lit. */
export function UnlitScreen({ status }: { status: RoomStatus }) {
  return <Lit colour="black" level={0} readOnly status={status} />;
}
