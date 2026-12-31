import { useRoomSounds } from "@workspace/room-sounds";
import type { SoundChoices } from "@workspace/room-sounds/settings";
import { fadesOut, useForceLayout } from "@workspace/ui/hooks/effects/use-force-layout";
import { useElementSize } from "@workspace/ui/hooks/use-element-size";
import { linkDistance, nodeRadius } from "@workspace/ui/lib/force-layout";
import type { ParticipantSummary } from "../feature.ts";
import { foundLinks, joinings } from "./foundLinks.ts";

const FADE_MS = 500;
/** Two this many times as far apart as linked people rest look as if they've met. */
const MET = 1.5;

/** A person's dot: whether they've found their group, and their data colour, if any. */
interface Dot {
  id: string;
  found: boolean;
  fill: string | undefined;
}

/** Fades in a dot that appears at its home rather than flying in. */
function fadeIn(circle: SVGCircleElement | null) {
  circle?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: FADE_MS });
}

/** A dot's look: lit once found; with data colours, its own fill, faded until found. */
function dotStyle({ found, fill }: Dot) {
  if (fill === undefined) {
    return {
      className: found
        ? "fill-primary transition-colors"
        : "fill-muted-foreground/50 transition-colors",
    };
  }
  return {
    className: `transition-[fill,opacity] ${found ? "opacity-100" : "opacity-40"}`,
    style: { fill },
  };
}

/**
 * A dot per person here: flying in to a spot of their own as they join, drawn together with the
 * others in their group who have found each other, lit once they have, and flying off as they leave,
 * looking as they last did. Given `fills`, each dot takes its person's colour, and found shows as
 * full rather than faded. While `audible`, `sounds` play as each is seen to happen. It fills what holds it.
 */
export function FoundField({
  participants,
  fills,
  sounds,
  audible,
}: {
  participants: ReadonlyArray<ParticipantSummary>;
  fills?: ReadonlyMap<string, string>;
  sounds: SoundChoices;
  audible: boolean;
}) {
  const [ref, size] = useElementSize();
  const links = foundLinks(participants);
  const linked = new Set(links.flat());
  const dots = participants.map(({ id }): Dot => ({
    id,
    found: linked.has(id),
    fill: fills?.get(id),
  }));
  const positions = useForceLayout(dots, links, size);
  const seen = { people: participants.map(({ id }) => id), links: joinings(participants) };
  useRoomSounds({
    seen,
    drawn: { dots: positions, stage: size, near: MET * linkDistance(size) },
    choices: sounds,
    on: audible,
  });
  const radius = nodeRadius(size);
  return (
    <div className="absolute inset-0" ref={ref}>
      <svg
        aria-label={`${participants.length} people, ${linked.size} found their group`}
        className="size-full"
        role="img"
        viewBox={`0 0 ${size.width} ${size.height}`}
      >
        <g className="stroke-background" strokeWidth={1.5}>
          {[...positions].map(([id, { x, y, arrival, leaving, node }]) => {
            const look = dotStyle(node);
            return (
              <circle
                {...look}
                className={leaving ? `${look.className} ${fadesOut}` : look.className}
                cx={x}
                cy={y}
                key={id}
                r={radius}
                ref={arrival === "place" ? fadeIn : undefined}
              />
            );
          })}
        </g>
      </svg>
    </div>
  );
}
