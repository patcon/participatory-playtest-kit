import type { ReactNode } from "react";
import { QrCodeIcon } from "lucide-react";
import { Button } from "@workspace/ui/components/button";
import { RoomStatusDot, joinPage } from "@workspace/ui/components/emcee-layout";
import type { RoomStatus } from "@workspace/ui/components/emcee-layout";
import { FloatingQr } from "@workspace/ui/components/floating-qr";
import { useSessionState } from "@workspace/ui/hooks/use-session-state";
import { INITIAL_FLOATING_QR_STATE, parseFloatingQrState } from "@workspace/ui/lib/floating-qr";

export interface FrontLayoutProps {
  /** The screen's name, if it shows one in its header. */
  title?: string;
  /** This device's connection to the room, for the dot at the end. */
  status: RoomStatus;
  /** What the QR code opens, if not the participant's page beside this one. */
  shareUrl?: string;
  /** Where the QR code's state is kept for the tab's session; one per screen, such as per room. */
  storageKey: string;
  /** The screen under the header, filling what's left of the layout. */
  children: ReactNode;
}

/**
 * The front screen the room watches: a header like a phone's (`PhoneHeader`), whose QR button
 * brings out a code to scan from across the room (`FloatingQr`) and puts it away, rather than
 * opening a dialog. The code moves and resizes inside the screen under the header and stays under
 * anything floating over the page, such as the demo shell's phone frame. Whether it's out, and
 * where, last the tab's session. It fills what holds it.
 */
export function FrontLayout({ title, status, shareUrl, storageKey, children }: FrontLayoutProps) {
  const [qr, setQr] = useSessionState(storageKey, parseFloatingQrState, INITIAL_FLOATING_QR_STATE);
  const label = qr.open ? "Hide QR code" : "Show QR code";
  return (
    <div className="flex size-full flex-col overflow-hidden">
      <header className="flex h-12 shrink-0 items-center gap-2 px-2">
        <Button
          aria-expanded={qr.open}
          aria-label={label}
          onClick={() => setQr({ ...qr, open: !qr.open })}
          size="icon-sm"
          title={label}
          variant="ghost"
        >
          <QrCodeIcon />
        </Button>
        <div className="min-w-0 flex-1">
          {title && <h1 className="truncate text-base font-semibold">{title}</h1>}
        </div>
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
