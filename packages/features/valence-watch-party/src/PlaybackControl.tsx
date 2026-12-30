import type { ReactNode } from "react";
import { HandIcon, PauseIcon, PlayIcon } from "lucide-react";
import { Button } from "@workspace/ui/components/shadcn/button";
import { ButtonGroup } from "@workspace/ui/components/shadcn/button-group";
import type { Override } from "./feature.ts";

const CHOICES: Array<{ label: string; icon: ReactNode; title: string; override: Override }> = [
  { label: "Touch", icon: <HandIcon />, title: "Play while enough touch", override: null },
  { label: "Play", icon: <PlayIcon />, title: "Play whoever’s touching", override: "play" },
  { label: "Pause", icon: <PauseIcon />, title: "Pause whoever’s touching", override: "pause" },
];

/** What decides whether the video plays: touch, or the emcee or the front saying so. */
export function PlaybackControl({
  className,
  override,
  disabled,
  onChange,
}: {
  className?: string;
  override: Override;
  disabled: boolean;
  onChange: (override: Override) => void;
}) {
  return (
    <ButtonGroup aria-label="Playback" className={className}>
      {CHOICES.map((choice) => (
        <Button
          aria-pressed={choice.override === override}
          className="h-10 flex-1 px-4"
          disabled={disabled}
          key={choice.label}
          onClick={() => onChange(choice.override)}
          title={choice.title}
          variant={choice.override === override ? "default" : "outline"}
        >
          {choice.icon}
          {choice.label}
        </Button>
      ))}
    </ButtonGroup>
  );
}
