import { useState } from "react";
import { useRoomSounds } from "@workspace/room-sounds";
import { useElementSize } from "@workspace/ui/hooks/use-element-size";
import { linkKey } from "../feature.ts";
import type { Corners, FrontView } from "../feature.ts";
import { useFacing } from "../hooks/effects/useFacing.ts";
import type { Pointer } from "../scrub.ts";
import { placesOf } from "../spread.ts";
import { ScrubLayer } from "./ScrubLayer.tsx";
import { inPerspective } from "./perspective.ts";
import { fadesOut, useForceLayout } from "@workspace/ui/hooks/effects/use-force-layout";
import { linkDistance, nodeRadius } from "@workspace/ui/lib/force-layout";

/** Two this many times as far apart as linked people rest look as if they've met. */
const MET = 1.5;
const FLASH_MS = 1500;
const FADE_MS = 500;

/** Flashes a new link once, as it mounts: SMIL's clock starts with the page, so it can't. */
function flash(line: SVGLineElement | null) {
  line?.animate([{ opacity: 1 }, { opacity: 1, offset: 0.4 }, { opacity: 0 }], {
    duration: FLASH_MS,
    fill: "forwards",
  });
}

/** Fades in a node that appears at its home rather than flying in. */
function fadeIn(circle: SVGCircleElement | null) {
  circle?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: FADE_MS });
}

/**
 * The room's map as it forms: a node per person, spread over the stage while unlinked and drawn
 * together as links form, greyed once they've left, and flying off, as they looked, once they're
 * gone from the view; and a line for each link, which flashes as it's made. Once there are corners,
 * their group is spread out between them, as a room seen from the back of the audience, and glides as
 * they change. While scrubbing, everyone is grey, each circle, this screen's `own` and the `others`, lies on that floor, and those
 * under it light up. While `audible`, `sounds` play as each is seen to happen. Anyone poking turns amber, with a faint halo, on top of everyone. It fills what holds it.
 */
export function ForceGraph({
  nodes,
  links,
  corners,
  found,
  scrub,
  own,
  others,
  pokes,
  onFace,
  sounds,
  audible,
}: FrontView & {
  audible: boolean;
  own: Pointer;
  others: ReadonlyMap<string, Pointer>;
  pokes: ReadonlyMap<string, boolean>;
  /** Says which way round `found` goes, from where they're drawn. */
  onFace: (corners: Corners) => void;
}) {
  const [ref, size] = useElementSize();
  // Held by React Compiler until the view changes: a new map on every tick would keep the layout warm for ever.
  const map = corners && placesOf(links, corners);
  const places = map && inPerspective(map);
  const positions = useForceLayout(nodes, links, size, places);
  const seen = {
    people: nodes.flatMap((node) => (node.present ? [node.id] : [])),
    links: links.map((link) => ({ key: linkKey(link), who: link })),
  };
  useRoomSounds({
    seen,
    drawn: { dots: positions, stage: size, near: MET * linkDistance(size) },
    choices: sounds,
    on: audible,
  });
  useFacing(found, positions, size, onFace);
  const radius = nodeRadius(size);
  const [atFirstView] = useState(() => new Set(links.map(linkKey)));
  return (
    <div className="absolute inset-0" ref={ref}>
      <svg
        aria-label={`${nodes.length} people, ${links.length} links`}
        className="size-full"
        role="img"
        viewBox={`0 0 ${size.width} ${size.height}`}
      >
        <g className="stroke-muted-foreground/60" strokeWidth={1.5}>
          {links.map((link) => {
            const [a, b] = [positions.get(link[0]), positions.get(link[1])];
            if (a === undefined || b === undefined || a.leaving || b.leaving) {
              return null;
            }
            const line = { x1: a.x, y1: a.y, x2: b.x, y2: b.y };
            return (
              <g key={linkKey(link)}>
                <line {...line} />
                {!atFirstView.has(linkKey(link)) && (
                  <line
                    {...line}
                    className="stroke-amber-400"
                    opacity={0}
                    ref={flash}
                    strokeWidth={4}
                  />
                )}
              </g>
            );
          })}
        </g>
        <g className="stroke-background" strokeWidth={1.5}>
          {[...positions].map(([id, { x, y, scale, arrival, leaving, node }]) => {
            const here = scrub ? "fill-muted-foreground" : "fill-primary";
            const fill = node.present ? here : "fill-muted-foreground/30";
            return (
              <circle
                className={leaving ? `${fill} ${fadesOut}` : fill}
                cx={x}
                cy={y}
                key={id}
                r={radius * scale}
                ref={arrival === "place" ? fadeIn : undefined}
              />
            );
          })}
        </g>
        {scrub && map && (
          <ScrubLayer
            dots={
              new Map(
                [...positions].flatMap(([id, { x, y, scale, leaving }]) =>
                  leaving ? [] : [[id, { x, y, r: radius * scale }]],
                ),
              )
            }
            places={map}
            others={others}
            own={own}
            scrub={scrub}
            size={size}
          />
        )}
        {[...positions].map(
          ([id, { x, y, scale, leaving }]) =>
            pokes.get(id) === true &&
            !leaving && (
              <g className="fill-amber-400" data-testid="poke" key={id}>
                <circle cx={x} cy={y} fillOpacity={0.25} r={radius * scale * 2} />
                <circle cx={x} cy={y} r={radius * scale} />
              </g>
            ),
        )}
      </svg>
    </div>
  );
}
