import type { ReactNode } from "react";
import { QrCodeIcon } from "lucide-react";
import { cn } from "cn";
import { Button } from "@workspace/ui/components/shadcn/button";
import { RoomStatusDot, joinPage } from "@workspace/ui/components/emcee-layout";
import type { RoomStatus } from "@workspace/ui/components/emcee-layout";
import { FloatingQr } from "@workspace/ui/components/floating-qr";
import { useSessionState } from "@workspace/ui/hooks/use-session-state";
import {
  DEFAULT_QR_PLACEMENT,
  INITIAL_FLOATING_QR_STATE,
  parseFloatingQrState,
} from "@workspace/ui/lib/floating-qr";
import type { QrPlacement } from "@workspace/ui/lib/floating-qr";

/**
 * A dark scrim, a white icon and a faint light ring: reads on white, black and any colour between,
 * as controls over a video do. Fixed, since what's under it doesn't follow the theme either.
 */
const OVER_ANY_COLOUR =
  "pointer-events-auto bg-black/50 text-white ring-1 ring-white/25 backdrop-blur-sm hover:bg-black/70 hover:text-white aria-expanded:bg-black/70 aria-expanded:text-white dark:hover:bg-black/70";

export interface FrontLayoutProps {
  /** The screen's name, if it shows one, in the middle of its header. */
  title?: string;
  /** Before the dot: the screen's own controls, as `PhoneHeader` has. */
  controls?: ReactNode;
  /** This device's connection to the room, for the dot at the end. */
  status: RoomStatus;
  /** What the QR code opens, if not the participant's page beside this one. */
  shareUrl?: string;
  /** Where the QR code's state is kept for the tab's session; one per screen, such as per room. */
  storageKey: string;
  /** Where the QR code starts, for a screen with something it mustn't cover; the bottom left corner by default. */
  qrPlacement?: QrPlacement;
  /**
   * Whether the header floats over the screen, for a screen that paints all of it, such as a canvas
   * whose colour is the point. Its QR button is then a dark scrim with a white icon, whatever the
   * theme, so it reads on any colour, and the code starts on its tile.
   */
  overlaid?: boolean;
  /** The screen under the header, filling what's left of the layout, or all of it when `overlaid`. */
  children: ReactNode;
}

/**
 * The front screen the room watches: a header like a phone's (`PhoneHeader`), whose QR button
 * brings out a code to scan from across the room (`FloatingQr`) and puts it away, rather than
 * opening a dialog. The code moves and resizes inside the screen under the header and stays under
 * anything floating over the page, such as the demo shell's phone frame. Whether it's out, and
 * where, last the tab's session. It fills what holds it, in the page's own background, so the
 * front looks the same alone on /front, on the demo shell's stage and in the emcee's preview.
 */
export function FrontLayout({
  title,
  controls,
  status,
  shareUrl,
  storageKey,
  qrPlacement = DEFAULT_QR_PLACEMENT,
  overlaid = false,
  children,
}: FrontLayoutProps) {
  // Over a screen that paints its own colours, the page's may not read, so the code starts on its tile.
  const [qr, setQr] = useSessionState(storageKey, parseFloatingQrState, {
    ...INITIAL_FLOATING_QR_STATE,
    background: overlaid,
    placement: qrPlacement,
  });
  const label = qr.open ? "Hide QR code" : "Show QR code";
  return (
    <div className="relative flex size-full flex-col overflow-hidden bg-background">
      <header
        className={cn(
          "flex h-12 shrink-0 items-center gap-2 px-2",
          overlaid && "pointer-events-none absolute inset-x-0 top-0 z-20",
        )}
      >
        <Button
          aria-expanded={qr.open}
          aria-label={label}
          className={cn(overlaid && OVER_ANY_COLOUR)}
          onClick={() => setQr({ ...qr, open: !qr.open })}
          size="icon-sm"
          title={label}
          variant="ghost"
        >
          <QrCodeIcon />
        </Button>
        <div className="min-w-0 flex-1">
          {title && <h1 className="truncate text-center text-base font-semibold">{title}</h1>}
        </div>
        {controls}
        <span className="flex size-8 shrink-0 items-center justify-center">
          <RoomStatusDot status={status} />
        </span>
      </header>
      {/* Isolated, so the code's z-index only lifts it over this screen, never over what floats on the page. */}
      <div className="relative isolate min-h-0 flex-1">
        {children}
        <div className="pointer-events-none absolute inset-0 z-10">
          <FloatingQr onChange={setQr} state={qr} url={shareUrl ?? joinPage()} />
        </div>
      </div>
    </div>
  );
}
