import { Badge } from "@workspace/ui/components/shadcn/badge";

/**
 * PLACEHOLDERS. Every word the demo shell shows lives here, and so does the
 * look of the demo badge. Both are stand-ins until the wording and badge are
 * decided; the brackets keep them visibly unfinished on screen.
 */
export const COPY = {
  connecting: "[Connecting…]",
  qrHeading: "[Scan with your phone]",
  noPhone: "[I can't use a phone right now]",
  shareHeading: "[This demo is better on a desktop]",
  shareBody: "[Send this link to a computer and open it there.]",
  share: "[Send to your device]",
  shareTitle: "[Open this demo on a desktop]",
  copyLink: "[Copy link]",
  copied: "[Copied]",
  noDesktop: "[I can't use a desktop right now]",
  move: "[Drag or use arrow keys to move]",
  phone: "[Phone]",
  swap: "[Swap roles]",
  fullSize: "[Show at full size]",
  phoneSize: "[Show at phone size]",
  minimize: "[Minimize phone]",
  restore: "[Show phone]",
  qr: "[QR]",
  qrDisabled: "[A phone is already paired]",
  qrPopover: "[Scan to add a phone]",
  embedded: "[Also on this screen]",
  panesTitle: "[Demo Tools]",
  minimizePanes: "[Minimize tools]",
  restorePanes: "[Show tools]",
  messages: "[Messages]",
  resetDemo: "[Reset demo]",
  messageCount: (n: number) => `[${n} messages, newest first]`,
  clearMessages: "[Clear]",
  received: "[Received]",
  sent: "[Sent]",
  darkMode: "[Dark mode, every device]",
  lightMode: "[Light mode, every device]",
  notFound: "[Not found]",
  role: { front: "[Front]", participate: "[Participate]", emcee: "[Emcee]" },
} as const;

/** Marks a stand-in screen (`demo: true` in the manifest). */
export function DemoBadge() {
  return (
    <Badge variant="outline" className="border-dashed border-amber-500 text-amber-700">
      [demo]
    </Badge>
  );
}
