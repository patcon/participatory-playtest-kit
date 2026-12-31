import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "@workspace/ui/components/shadcn/dialog";
import { CirclePlayIcon } from "lucide-react";

/** The YouTube playlist every demo's video is in, which the player carries on through. */
const PLAYLIST = "PLMF6WzJQ6_nE";

/** A video of a demo in use, on YouTube. */
export interface DemoVideo {
  id: string;
  /** What it shows, for a demo with more than one. */
  label?: string;
}

/** A button on the card of the demo called `name`, over the card's own link, that plays a video of it in a dialog. */
export function VideoDialog({ name, id, label }: DemoVideo & { name: string }) {
  const title = label ? `${name}: ${label}` : name;
  return (
    <Dialog>
      <DialogTrigger
        aria-label={`Video of ${title}`}
        className="relative z-10 -m-2 flex cursor-pointer items-center gap-1.5 rounded-lg p-2 text-sm text-muted-foreground hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
      >
        <CirclePlayIcon aria-hidden className="size-4" />
        {label ?? "Video"}
      </DialogTrigger>
      {/* As wide as leaves the whole player on screen, under the title. */}
      <DialogContent className="max-w-[min(calc(100%-2rem),64rem,calc((100dvh-7rem)*16/9))]">
        <DialogTitle className="pr-8">{title}</DialogTitle>
        <iframe
          allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
          allowFullScreen
          className="aspect-video w-full rounded-lg bg-black"
          src={`https://www.youtube-nocookie.com/embed/${id}?list=${PLAYLIST}&autoplay=1&playsinline=1&rel=0`}
          title={`Video of ${title}`}
        />
      </DialogContent>
    </Dialog>
  );
}
