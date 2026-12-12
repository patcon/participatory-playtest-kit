import { createContext, useContext, useEffect, useRef, useState } from "react";
import type { ReactNode, RefObject } from "react";
import { QrCodeIcon, SettingsIcon } from "lucide-react";
import { Button } from "@workspace/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@workspace/ui/components/dialog";
import { Qr } from "@workspace/ui/components/qr";
import { ToolDrawer, useToolDrawer } from "@workspace/ui/components/tool-drawer";
import type { EmceeTool } from "@workspace/ui/components/tool-drawer";

/** This device's connection to the room. */
export type RoomStatus = "connecting" | "open" | "closed";

const STATUS_DOT: Record<RoomStatus, { label: string; className: string }> = {
  closed: { className: "bg-destructive", label: "Reconnecting" },
  connecting: { className: "animate-pulse bg-amber-500", label: "Connecting" },
  open: { className: "bg-emerald-500", label: "Connected" },
};

/** Connected, but only looking on: the room can't see this device. */
const READ_ONLY_DOT = {
  className: "bg-neutral-400 dark:bg-neutral-500",
  label: "Connected, observing: no one can see you",
};

/**
 * Whether this device's socket to the room is open, as a small coloured dot (green, amber or red),
 * named for screen readers and on hover. `readOnly` (only looking on; "observing", to people) turns
 * connected's green grey.
 */
export function RoomStatusDot({
  status,
  readOnly = false,
}: {
  status: RoomStatus;
  readOnly?: boolean;
}) {
  const { label, className } = readOnly && status === "open" ? READ_ONLY_DOT : STATUS_DOT[status];
  return (
    <span
      aria-label={label}
      className={`inline-block size-2.5 shrink-0 rounded-full ${className}`}
      role="img"
      title={label}
    />
  );
}

/** This page as it is when the dialog opens, less any hash: that's its own state, not something to hand on. */
function thisPage(): string {
  const { origin, pathname, search } = window.location;
  return `${origin}${pathname}${search}`;
}

/** An icon button opening a QR code for `url` (this page by default), large, to scan from another phone. */
function ShareQrButton({ url }: { url?: string }) {
  return (
    <Dialog>
      <DialogTrigger
        render={
          <Button
            aria-label="Share this page"
            size="icon-sm"
            title="Share this page"
            variant="ghost"
          />
        }
      >
        <QrCodeIcon />
      </DialogTrigger>
      <DialogContent className="justify-items-center">
        <DialogHeader className="text-center">
          <DialogTitle>Share this page</DialogTitle>
          <DialogDescription>
            Scan with another phone&rsquo;s camera to open it there.
          </DialogDescription>
        </DialogHeader>
        <ShareQr url={url} />
      </DialogContent>
    </Dialog>
  );
}

/** Read when the dialog opens, so it's the page as it is then. */
function ShareQr({ url = thisPage() }: { url?: string }) {
  return (
    <>
      <Qr className="aspect-square w-full rounded-2xl" url={url} />
      <p className="max-w-full truncate font-mono text-xs text-muted-foreground" title={url}>
        {url.replace(/^https?:\/\//, "")}
      </p>
    </>
  );
}

export interface PhoneHeaderProps {
  /** This device's connection to the room, for the dot at the end. */
  status: RoomStatus;
  /** The page's name, such as "Emcee"; none on a participant's page. */
  title?: string;
  /** Buttons after the title. */
  actions?: ReactNode;
  /** Before the dot: the page's own controls, such as a gear opening a tools drawer. */
  controls?: ReactNode;
  /** Only looking on ("observing", to people): the dot is grey rather than green while connected. */
  readOnly?: boolean;
  /** What the QR code opens, if not this page. */
  shareUrl?: string;
}

/** A phone page's top row: the QR code for opening this page elsewhere, its title, any actions, any controls, and a dot for the connection. */
export function PhoneHeader({
  status,
  title,
  actions,
  controls,
  readOnly = false,
  shareUrl,
}: PhoneHeaderProps) {
  return (
    <header className="flex h-12 shrink-0 items-center gap-2 px-2">
      <ShareQrButton url={shareUrl} />
      <div className="min-w-0 flex-1">
        {title && <h1 className="truncate text-base font-semibold">{title}</h1>}
      </div>
      {actions}
      {controls}
      <span className="flex size-8 shrink-0 items-center justify-center">
        <RoomStatusDot readOnly={readOnly} status={status} />
      </span>
    </header>
  );
}

const EmceeToolsContext = createContext<ReadonlyArray<EmceeTool>>([]);

/** More tools for any `EmceeLayout` inside, after its own: such as the demo shell's, on a phone. */
export const EmceeToolsProvider = EmceeToolsContext;

/** The element's height, kept up to date. */
function useHeight<T extends HTMLElement>(): [RefObject<T | null>, number] {
  const ref = useRef<T>(null);
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) {
      return;
    }
    const observer = new ResizeObserver(([entry]) => setHeight(entry.contentRect.height));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, height];
}

export interface EmceeLayoutProps extends Omit<PhoneHeaderProps, "controls"> {
  /** The page under the header, filling what's left of the layout. */
  children: ReactNode;
  /** Tools in a drawer at the bottom, opened by a gear in the header, before any from an `EmceeToolsProvider`. */
  tools?: ReadonlyArray<EmceeTool>;
}

/**
 * An emcee's phone page: its header (`PhoneHeader`) on top, the page under it, and, given any tools,
 * a gear opening them in a `ToolDrawer`, whose squeeze toggle has the page stop above it rather than
 * go under it. It fills what holds it, and the drawer stays inside it.
 */
export function EmceeLayout({ children, tools = [], ...header }: EmceeLayoutProps) {
  const all = [...tools, ...useContext(EmceeToolsContext)];
  const [ref, height] = useHeight<HTMLDivElement>();
  const drawer = useToolDrawer(height);
  const gear = all.length > 0 && (
    <Button
      aria-expanded={drawer.state === "open"}
      aria-label="Tools"
      onClick={drawer.toggle}
      size="icon-sm"
      title="Tools"
      variant="ghost"
    >
      <SettingsIcon />
    </Button>
  );
  return (
    <div
      className="@container relative size-full overflow-hidden bg-background text-foreground"
      ref={ref}
    >
      {/* Its bottom edge moves with the drawer, so what's centred in it glides rather than jumps. */}
      <div
        className="absolute inset-x-0 top-0 flex flex-col transition-[bottom] duration-450 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
        style={{ bottom: drawer.room }}
      >
        <PhoneHeader {...header} controls={gear || undefined} />
        <div className="flex min-h-0 flex-1 flex-col">{children}</div>
      </div>
      {all.length > 0 && <ToolDrawer {...drawer.drawerProps} tools={all} />}
    </div>
  );
}
