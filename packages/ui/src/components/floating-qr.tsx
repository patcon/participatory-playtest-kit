import { useId, useState } from "react";
import { flushSync } from "react-dom";
import type { KeyboardEvent } from "react";
import { ContrastIcon, SquareIcon, XIcon } from "lucide-react";
import { cn } from "cn";
import { Button } from "@workspace/ui/components/button";
import { CopyLinkButton } from "@workspace/ui/components/copy-link-button";
import { useElementSize } from "@workspace/ui/hooks/use-element-size";
import { usePointerDrag } from "@workspace/ui/hooks/use-pointer-drag";
import { crossfade } from "@workspace/ui/lib/crossfade";
import { boxOf, moved, qrKeyAction, resized } from "@workspace/ui/lib/floating-qr";
import type { Area, FloatingQrState } from "@workspace/ui/lib/floating-qr";
import { qrPath } from "@workspace/ui/lib/qr-path";

/** Shown on hover or focus only, so the code is all there is the rest of the time. */
const ON_DEMAND =
  "opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100";

/** Modules of blank margin around the code on its background tile, inside the tile's edge. */
const QUIET_ZONE = 2;

/** Room above the code for its buttons, which sit outside it so as not to cover it; below it, if it's nearer the top than this. */
const TOOLBAR_ROOM = 40;

interface PlacedQrProps {
  url: string;
  area: Area;
  state: FloatingQrState;
  onChange: (state: FloatingQrState) => void;
}

/** The code, opened: moved by dragging it or with the arrow keys, resized from its corner or with `+` and `-`. */
function PlacedQr({ url, area, state, onChange }: PlacedQrProps) {
  const { d, size } = qrPath(url, 0);
  const box = boxOf(state.placement, area);
  // The quiet zone the code needs is the page itself, unless it's on its tile: there, it's the tile's
  // padding, as wide as that many modules. So the code's edge is the box's edge without one, its
  // buttons stay as close to it however big it gets, and the code eases in and out as the tile comes and goes.
  // For a code a phone won't read in the page's colours: the page's colours swapped, on a tile they
  // read on, whatever the background button says. This code's alone; off, it's as it was.
  const [inverted, setInverted] = useState(false);
  // Named apart from the page in a crossfade, so the code grows or shrinks into its new box as its
  // colours fade, rather than one size fading out under the other. One name per code on the page.
  const name = `qr-${useId().replaceAll(/[^\w-]/g, "")}`;
  const tiled = state.background || inverted;
  const padding = tiled ? (box.size * QUIET_ZONE) / (size + 2 * QUIET_ZONE) : 0;
  const place = (placement: FloatingQrState["placement"]) => onChange({ ...state, placement });
  const hide = () => onChange({ ...state, open: false });
  const move = usePointerDrag({
    drag: (from, dx, dy) => place(moved(from, dx, dy, area)),
    start: () => state.placement,
  });
  const resize = usePointerDrag({
    drag: (from, dx, dy) => place(resized(from, Math.max(dx, dy), area)),
    start: () => state.placement,
  });
  const onKeyDown = (event: KeyboardEvent) => {
    const action =
      event.target === event.currentTarget ? qrKeyAction(event.key, event.shiftKey) : null;
    if (!action) {
      return;
    }
    event.preventDefault();
    if (action === "hide") {
      hide();
    } else if ("move" in action) {
      place(moved(state.placement, ...action.move, area));
    } else {
      place(resized(state.placement, action.resize, area));
    }
  };

  return (
    <div
      aria-label={`QR code for ${url}. Drag or use the arrow keys to move it, + and - to resize it.`}
      className="group pointer-events-auto absolute rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring"
      onKeyDown={onKeyDown}
      role="group"
      style={{ height: box.size, left: box.left, top: box.top, width: box.size }}
      tabIndex={0}
    >
      <div
        className={cn(
          "size-full cursor-move touch-none rounded-xl ring-1 transition-[padding,background-color,box-shadow] duration-300 ease-out motion-reduce:transition-none",
          tiled ? "shadow-lg ring-border" : "shadow-none ring-transparent",
          inverted
            ? "bg-foreground text-background"
            : cn("text-foreground", tiled ? "bg-background" : "bg-transparent"),
        )}
        style={{ padding, viewTransitionName: `${name}-tile`, viewTransitionClass: "floating-qr" }}
        {...move}
      >
        <svg
          style={{ viewTransitionName: `${name}-code`, viewTransitionClass: "floating-qr" }}
          aria-label={`QR code for ${url}`}
          className="size-full"
          role="img"
          shapeRendering="crispEdges"
          viewBox={`0 0 ${size} ${size}`}
        >
          <path d={d} fill="currentColor" />
        </svg>
      </div>
      <div
        className={cn(
          "absolute right-0 flex gap-1 rounded-lg bg-background/80",
          box.top < TOOLBAR_ROOM ? "top-full mt-1" : "bottom-full mb-1",
          ON_DEMAND,
        )}
      >
        <CopyLinkButton url={url} />
        <Button
          aria-label="Invert colours"
          className="aria-pressed:bg-muted"
          aria-pressed={inverted}
          onClick={() => {
            // Marks this crossfade as an inversion, for the wipe in globals.css.
            const root = document.documentElement;
            root.dataset.qrInverting = "";
            void crossfade(() => flushSync(() => setInverted(!inverted))).finally(() => {
              delete root.dataset.qrInverting;
            });
          }}
          size="icon-sm"
          title="Invert colours"
          variant="ghost"
        >
          {/* Its half-disc filled, and on the left, so it reads as half dark rather than an outline. */}
          <ContrastIcon className="-scale-x-100 [&_path]:fill-current" />
        </Button>
        <Button
          aria-label="Background"
          className="aria-pressed:bg-muted"
          aria-pressed={tiled}
          disabled={inverted}
          onClick={() => onChange({ ...state, background: !state.background })}
          size="icon-sm"
          title="Background"
          variant="ghost"
        >
          <SquareIcon />
        </Button>
        <Button
          aria-label="Close QR code"
          onClick={hide}
          size="icon-sm"
          title="Close QR code"
          variant="ghost"
        >
          <XIcon />
        </Button>
      </div>
      {/* Off the corner on its diagonal, the same few pixels out at any size. For the pointer only: the keyboard resizes with + and -. */}
      <div
        aria-hidden
        className={cn(
          "absolute -right-5.5 -bottom-5.5 size-4 cursor-nwse-resize touch-none rounded-full border-2 border-border bg-background",
          ON_DEMAND,
        )}
        {...resize}
      />
    </div>
  );
}

export interface FloatingQrProps {
  /** Where the code takes whoever scans it, such as the page participants join from. */
  url: string;
  /** Whether it's out, on its background tile, and where; such as from `useSessionState`. */
  state: FloatingQrState;
  onChange: (state: FloatingQrState) => void;
}

/**
 * A QR code to put up on a shared screen, for people to scan from across the room: out while
 * `state.open`, dragged anywhere and resized from its corner. It's drawn in the text colour on
 * nothing, so it blends in and inverts with the colour mode, unless its background is switched on,
 * for a busy screen behind it. It fills what holds it, which should be positioned, and lets clicks
 * through but on its own parts; it adds no z-index of its own, so floating windows over that stay over it.
 */
export function FloatingQr({ url, state, onChange }: FloatingQrProps) {
  const [ref, area] = useElementSize();
  return (
    <div className="pointer-events-none absolute inset-0" ref={ref}>
      {state.open && area.width > 0 && (
        <PlacedQr area={area} onChange={onChange} state={state} url={url} />
      )}
    </div>
  );
}
