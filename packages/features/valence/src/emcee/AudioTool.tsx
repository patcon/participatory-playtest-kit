import { useId } from "react";
import { useEmceeFrame } from "@workspace/ui/components/emcee-layout";
import { SelectField } from "@workspace/ui/components/select-field";
import { SliderField } from "@workspace/ui/components/slider-field";
import { Button } from "@workspace/ui/components/shadcn/button";
import { DialogTrigger } from "@workspace/ui/components/shadcn/dialog";
import { Field, FieldDescription, FieldLabel } from "@workspace/ui/components/shadcn/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/shadcn/select";
import type { AudioKind, ValenceAudio } from "@workspace/valence-audio";
import { PlayIcon, SettingsIcon, SquareIcon, Volume2Icon } from "lucide-react";
import type { AudioScreen, AudioSettings } from "../audio.ts";
import { SOUNDS, useSoundChoice } from "../hooks/useSoundChoice.ts";
import { SoundOptions } from "../SoundOptions.tsx";

const SCREENS: ReadonlyArray<{ label: string; value: AudioScreen }> = [
  { label: "The front", value: "front" },
  { label: "This phone", value: "emcee" },
];

const percent = (volume: number) => `${Math.round(volume * 100)}%`;

/** Where the sound plays now, or why it doesn't yet. */
function Status({ audio, sound }: { audio: AudioSettings; sound: ValenceAudio }) {
  if (!audio.playing) {
    return null;
  }
  if (audio.on === "front") {
    return (
      <FieldDescription>
        Playing on the front. If it stays quiet, tap its sound button: a browser plays only after a
        tap.
      </FieldDescription>
    );
  }
  return sound.running ? (
    <FieldDescription>Playing on this phone, the drawer open or closed.</FieldDescription>
  ) : (
    <Button className="self-start" onClick={sound.unlock} variant="outline">
      <Volume2Icon />
      Turn sound on here
    </Button>
  );
}

/**
 * The emcee's Audio tool: start and stop, the screen that plays, the volume, and the sound, with its
 * options behind the gear. The sound plays from the emcee's page, not this tab, so it keeps playing
 * with the drawer closed. Switching back to a sound brings back the options last used in this tab.
 */
export function AudioTool({
  audio,
  onChange,
  sound,
}: {
  audio: AudioSettings;
  onChange: (audio: AudioSettings) => void;
  /** This phone's audio, to start it from a tap. */
  sound: ValenceAudio;
}) {
  const { choose, pick } = useSoundChoice(audio.choice, (choice) => onChange({ ...audio, choice }));
  const frame = useEmceeFrame();
  const set = (next: AudioSettings) => {
    // A tap, so this phone's audio can start, if it's the one that plays.
    if (next.playing && next.on === "emcee") {
      sound.unlock();
    }
    onChange(next);
  };
  const id = useId();
  return (
    <div className="flex flex-col gap-3 text-sm">
      <Button
        className="self-start"
        onClick={() => set({ ...audio, playing: !audio.playing })}
        variant={audio.playing ? "outline" : "default"}
      >
        {audio.playing ? <SquareIcon /> : <PlayIcon />}
        {audio.playing ? "Stop" : "Start"}
      </Button>
      <Status audio={audio} sound={sound} />
      <SelectField
        items={SCREENS}
        label="Play on"
        onChange={(on) => set({ ...audio, on })}
        value={audio.on}
      />
      <SliderField
        format={percent}
        label="Volume"
        onChange={(volume) => onChange({ ...audio, volume })}
        value={audio.volume}
      />
      <Field>
        <FieldLabel htmlFor={id}>Sound</FieldLabel>
        <div className="flex items-center gap-2">
          <SoundOptions choice={audio.choice} frame={frame} onChange={choose}>
            <DialogTrigger
              render={
                <Button
                  aria-label="Sound options"
                  size="icon"
                  title="Sound options"
                  variant="outline"
                />
              }
            >
              <SettingsIcon />
            </DialogTrigger>
          </SoundOptions>
          <Select<AudioKind>
            items={[...SOUNDS]}
            onValueChange={(kind) => kind !== null && pick(kind)}
            value={audio.choice.kind}
          >
            <SelectTrigger className="w-full" data-testid="audio-sound" id={id}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SOUNDS.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </Field>
    </div>
  );
}
