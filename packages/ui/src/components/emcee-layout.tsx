import { createContext, useContext, useState } from "react";
import type { ReactNode } from "react";
import { MoonIcon, QrCodeIcon, SettingsIcon, SunIcon } from "lucide-react";
import { cn } from "cn";
import { Button } from "@workspace/ui/components/shadcn/button";
import { CopyLinkButton } from "@workspace/ui/components/copy-link-button";
import { useElementSize } from "@workspace/ui/hooks/use-element-size";
import {
  DIALOG_BOX,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@workspace/ui/components/shadcn/dialog";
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

/** The participant's page beside this one: `/:uuid/emcee` joins at `/:uuid/participate`. */
export function joinPage(): string {
  const { origin, pathname } = window.location;
  return `${origin}${pathname.replace(/[^/]*\/?$/, "participate")}`;
}

/**
 * An icon button opening a QR code for `url` (the participant's page by default), large, to scan
 * from another phone. The dialog and its dim fill `frame`, a `DIALOG_BOX` such as a phone frame's
 * screen on desktop, above its tools drawer; with none, the nearest positioned box around the button.
 */
function JoinQrButton({
  url,
  frame,
  className,
}: {
  url?: string;
  frame?: HTMLElement | null;
  className?: string;
}) {
  return (
    <Dialog container={frame ?? undefined} modal="trap-focus">
      <DialogTrigger
        render={
          <Button
            aria-label="Join"
            className={className}
            size="icon-sm"
            title="Join"
            variant="ghost"
          />
        }
      >
        <QrCodeIcon />
      </DialogTrigger>
      <DialogContent
        className="grid-cols-1 justify-items-center"
        contained={Boolean(frame)}
        inline={!frame}
      >
        <DialogHeader className="text-center">
          <DialogTitle>Join</DialogTitle>
          <DialogDescription>Scan with a phone&rsquo;s camera to join.</DialogDescription>
        </DialogHeader>
        <JoinQr url={url} />
      </DialogContent>
    </Dialog>
  );
}

/** Read when the dialog opens, so it's the page as it is then. */
function JoinQr({ url = joinPage() }: { url?: string }) {
  return (
    <>
      <Qr className="aspect-square w-full rounded-2xl" url={url} />
      <div className="flex max-w-full items-center gap-1">
        <p className="min-w-0 truncate font-mono text-xs text-muted-foreground" title={url}>
          {url.replace(/^https?:\/\//, "")}
        </p>
        <CopyLinkButton url={url} />
      </div>
    </>
  );
}

/**
 * A frosted tile in the page's own theme: on a plain page it looks like any outline button, and
 * over a colour (a cue, a canvas) it still reads, as the blur and the border lift it off. For a
 * control of a page's own in an overlaid `PhoneHeader`, so it sits on the same tiles.
 */
export const FROSTED =
  "pointer-events-auto bg-background/70 shadow-xs ring-1 ring-border backdrop-blur-sm";

/** `FROSTED` for an outline button, such as a `CycleButton`, whose own border and fill it replaces. */
export const FROSTED_OUTLINE = `${FROSTED} border-transparent hover:bg-background/90 dark:border-transparent dark:bg-background/70 dark:hover:bg-background/90`;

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
  /** What the QR code opens, if not the participant's page beside this one. */
  shareUrl?: string;
  /** The `DIALOG_BOX` the QR code's dialog fills, such as the whole phone page. */
  frame?: HTMLElement | null;
  /**
   * Whether the header floats over the page, for a screen that paints all of it, such as a cue's
   * colour. Its QR button and dot then sit on frosted tiles that read on the page and on any colour.
   * Put it in a positioned flex box, after a screen drawn `absolute inset-0`. It floats by its
   * z-index, not by being positioned, so its QR dialog fills that box rather than the header. A touch
   * on the dot goes to the page.
   */
  overlaid?: boolean;
}

/** A phone page's top row: the QR code for joining, its title, any actions, any controls, and a dot for the connection. */
export function PhoneHeader({
  status,
  title,
  actions,
  controls,
  readOnly = false,
  shareUrl,
  frame,
  overlaid = false,
}: PhoneHeaderProps) {
  return (
    <header
      className={cn(
        "flex h-12 shrink-0 items-center gap-2 px-2",
        overlaid && "pointer-events-none z-20",
      )}
    >
      <JoinQrButton
        className={overlaid ? `${FROSTED} hover:bg-background/90` : undefined}
        frame={frame}
        url={shareUrl}
      />
      <div className="min-w-0 flex-1">
        {title && <h1 className="truncate text-base font-semibold">{title}</h1>}
      </div>
      {actions}
      {controls}
      <span
        className={cn(
          "flex size-8 shrink-0 items-center justify-center",
          overlaid && `rounded-full ${FROSTED} pointer-events-none`,
        )}
      >
        <RoomStatusDot readOnly={readOnly} status={status} />
      </span>
    </header>
  );
}

const EmceeToolsContext = createContext<ReadonlyArray<EmceeTool>>([]);

const EmceeFrameContext = createContext<HTMLElement | null>(null);

/**
 * The box the nearest `EmceeLayout` fills, such as a phone frame's screen, for a dialog its tools
 * open to stay in: `<Dialog container={frame}>` with `<DialogContent contained>`.
 * Null outside one, or before it's laid out.
 */
export function useEmceeFrame(): HTMLElement | null {
  return useContext(EmceeFrameContext);
}

/** More tools for any `EmceeLayout` inside, after its own: such as the demo shell's, on a phone. */
export const EmceeToolsProvider = EmceeToolsContext;

export type Theme = "light" | "dark";

/** A theme someone else keeps, such as the demo shell's, one for every device in the session. */
export interface ThemeControl {
  theme: Theme;
  onThemeChange: (theme: Theme) => void;
}

const ThemeContext = createContext<ThemeControl | null>(null);

/** The theme for anything inside; an `EmceeLayout` in it gets a dark mode toggle in its header. */
export const ThemeProvider = ThemeContext;

/** The `ThemeProvider` around this, or null outside one. */
export function useTheme(): ThemeControl | null {
  return useContext(ThemeContext);
}

/** An icon button turning dark mode on or off, pressed while it's on. */
function DarkModeToggle({ theme, onThemeChange }: ThemeControl) {
  const dark = theme === "dark";
  return (
    <Button
      aria-label="Dark mode"
      aria-pressed={dark}
      onClick={() => onThemeChange(dark ? "light" : "dark")}
      size="icon-sm"
      title="Dark mode"
      variant="ghost"
    >
      {dark ? <MoonIcon /> : <SunIcon />}
    </Button>
  );
}

/**
 * An element, set by the returned `ref`, and its height, kept up to date. The ref is made once, as
 * `useElementSize` explains.
 */
function useBox<T extends HTMLElement>(): [T | null, (el: T | null) => () => void, number] {
  const [el, setEl] = useState<T | null>(null);
  const [sizeRef, { height }] = useElementSize();
  const ref = (next: T | null) => {
    setEl(next);
    return sizeRef(next);
  };
  return [el, ref, height];
}

export interface EmceeLayoutProps extends Omit<PhoneHeaderProps, "controls" | "frame"> {
  /** The page under the header, filling what's left of the layout. */
  children: ReactNode;
  /** Tools in a drawer at the bottom, opened by a gear in the header, before any from an `EmceeToolsProvider`. */
  tools?: ReadonlyArray<EmceeTool>;
}

/**
 * An emcee's phone page: its header (`PhoneHeader`) on top, the page under it, a dark mode toggle
 * inside a `ThemeProvider`, and, given any tools, a gear opening them in a `ToolDrawer`, whose squeeze toggle has the page stop above it rather than
 * go under it. It fills what holds it, and the drawer stays inside it.
 */
export function EmceeLayout({ children, tools = [], ...header }: EmceeLayoutProps) {
  const all = [...tools, ...useContext(EmceeToolsContext)];
  const theme = useTheme();
  const [box, ref, height] = useBox<HTMLDivElement>();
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
      className={cn(
        "@container relative size-full overflow-hidden bg-background text-foreground",
        DIALOG_BOX,
      )}
      ref={ref}
    >
      {/* Its bottom edge moves with the drawer, so what's centred in it glides rather than jumps. */}
      <div
        className="absolute inset-x-0 top-0 flex flex-col transition-[bottom] duration-450 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
        style={{ bottom: drawer.room }}
      >
        <PhoneHeader
          {...header}
          controls={
            (theme || gear) && (
              <>
                {theme && <DarkModeToggle {...theme} />}
                {gear}
              </>
            )
          }
          frame={box}
        />
        <div className="flex min-h-0 flex-1 flex-col">{children}</div>
      </div>
      {all.length > 0 && (
        <EmceeFrameContext value={box}>
          <ToolDrawer {...drawer.drawerProps} tools={all} />
        </EmceeFrameContext>
      )}
    </div>
  );
}
