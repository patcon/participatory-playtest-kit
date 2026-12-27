import { useState } from "react";
import { FROSTED_OUTLINE } from "@workspace/ui/components/emcee-layout";
import { Button } from "@workspace/ui/components/shadcn/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  createMenuController,
} from "@workspace/ui/components/shadcn/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@workspace/ui/components/shadcn/tooltip";
import { useHold } from "@workspace/ui/hooks/effects/use-hold";
import type { AudioChoice } from "@workspace/valence-audio/settings";
import { SettingsIcon, Volume2Icon, VolumeXIcon } from "lucide-react";
import type { AudioSettings } from "../audio.ts";
import { SOUNDS, useSoundChoice } from "../hooks/useSoundChoice.ts";
import { SoundOptions } from "../SoundOptions.tsx";

/**
 * The front's sound button, beside the view and geometry buttons. A press starts or stops the
 * emcee's sound wherever it plays, as the Audio tool's Start and Stop do. Holding it, or a right
 * click, opens the sounds to pick from above it, and the current one's options in a dialog inside
 * `frame`; a tooltip says so. Its name shows beside its icon, and only the icon when the container (`@container`) is
 * narrow, as a `CycleButton`'s does.
 */
export function SoundToggle({
  audio: { playing, choice },
  onToggle,
  onChoice,
  frame,
}: {
  audio: AudioSettings;
  onToggle: () => void;
  onChoice: (choice: AudioChoice) => void;
  frame: HTMLElement | null;
}) {
  const [button, setButton] = useState<HTMLElement | null>(null);
  const [menu] = useState(() => createMenuController());
  const [menuOpen, setMenuOpen] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const { choose, pick } = useSoundChoice(choice, onChoice);
  const openMenu = () => void menu.open({ anchor: button ?? undefined, focus: "popup" });
  useHold(button, openMenu);
  return (
    <>
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              aria-label="Sound"
              aria-pressed={playing}
              className={FROSTED_OUTLINE}
              data-testid="front-sound"
              onClick={onToggle}
              onContextMenu={(event) => {
                event.preventDefault();
                openMenu();
              }}
              ref={setButton}
              size="sm"
              variant="outline"
            />
          }
        >
          {playing ? <Volume2Icon /> : <VolumeXIcon />}
          <span className="hidden @xs:inline">{playing ? "Sound on" : "Sound off"}</span>
        </TooltipTrigger>
        {!menuOpen && <TooltipContent>Hold for options</TooltipContent>}
      </Tooltip>
      <DropdownMenu controller={menu} onOpenChange={setMenuOpen}>
        <DropdownMenuContent
          align="end"
          aria-label="Sound"
          className="w-auto min-w-40"
          finalFocus={() => button}
          side="top"
        >
          <DropdownMenuRadioGroup
            onValueChange={(value) => {
              const sound = SOUNDS.find((item) => item.value === value);
              if (sound) {
                pick(sound.value);
              }
            }}
            value={choice.kind}
          >
            <DropdownMenuLabel>Sound</DropdownMenuLabel>
            {SOUNDS.map(({ label, value }) => (
              <DropdownMenuRadioItem closeOnSelect key={value} value={value}>
                {label}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => setOptionsOpen(true)}>
            <SettingsIcon />
            Sound options…
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <SoundOptions
        choice={choice}
        finalFocus={() => button}
        frame={frame}
        onChange={choose}
        onOpenChange={setOptionsOpen}
        open={optionsOpen}
      />
    </>
  );
}
