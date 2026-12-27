import { useState } from "react";
import type { CSSProperties } from "react";
import {
  CopyIcon,
  QrCodeIcon,
  Repeat2Icon,
  Share2Icon,
  ZoomInIcon,
  ZoomOutIcon,
} from "lucide-react";
import { Button } from "@workspace/ui/components/shadcn/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/shadcn/card";
import { EmceeToolsProvider, ThemeProvider } from "@workspace/ui/components/emcee-layout";
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@workspace/ui/components/shadcn/popover";
import { Qr } from "@workspace/ui/components/qr";
import { Separator } from "@workspace/ui/components/shadcn/separator";
import { Spinner } from "@workspace/ui/components/shadcn/spinner";
import { deriveLayout } from "../machine.ts";
import type {
  DemoShellEvent,
  FormFactor,
  PanesLayout,
  PhoneRole,
  Screen,
  Theme,
} from "../machine.ts";
import { useDrag } from "./drag.ts";
import { useShownTheme } from "./hooks/effects/useShownTheme.ts";
import { FloatingBar, headerRowStart, IconButton } from "./floating-bar.tsx";
import { COPY, DemoBadge } from "./placeholders.tsx";
import { Messages, tapWebSockets } from "./messages.tsx";
import { useDemoSession } from "./session.ts";
import { storedTheme } from "./theme.ts";
import { FloatingToolPanes, InlineToolPanes } from "./tool-panes.tsx";
import type { ToolPanesProps } from "./tool-panes.tsx";
import type { DemoManifest } from "./types.ts";

type Send = (event: DemoShellEvent) => void;
type Role = "front" | PhoneRole;

interface Page {
  manifest: DemoManifest;
  uuid: string;
  send: Send;
  inviteUrl: string;
}

const params = new URLSearchParams(location.search);

function detectFormFactor(): FormFactor {
  const ff = params.get("ff");
  if (ff === "phone" || ff === "desktop") {
    return ff;
  }
  return /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) ? "phone" : "desktop";
}

// Read once per page: a change would start a new session with a new connection
// id, and Chrome's device emulation drops its user agent while a page is hidden.
const formFactor = detectFormFactor();

function invitedBy(): FormFactor | undefined {
  const by = params.get("by");
  return by === "phone" || by === "desktop" ? by : undefined;
}

/** `base/:uuid/demo`: everything here renders from `deriveLayout(snapshot)`. */
export function DemoShell({
  manifest: app,
  uuid,
  base,
}: {
  manifest: DemoManifest;
  uuid: string;
  base: string;
}) {
  // In render, so it's in place before any view's effect opens a socket.
  tapWebSockets();
  // A new manifest restarts the session. React Compiler keeps this one until `app` changes.
  const manifest = {
    ...app,
    toolPanes: [
      ...app.toolPanes,
      { id: "demo-shell.messages", label: COPY.messages, view: Messages },
    ],
  };
  // Read once: the session restarts when its options change.
  const [stored] = useState(() => storedTheme(uuid));
  const session = useDemoSession({
    theme: stored,
    uuid,
    base,
    manifest,
    formFactor,
    invitedBy: invitedBy(),
    inviteId: params.get("inv") ?? undefined,
  });
  const theme = session?.snapshot.context.theme ?? stored ?? "light";
  useShownTheme(uuid, theme);
  if (session === null) {
    return <Connecting />;
  }
  const layout = deriveLayout(session.snapshot);
  const page: Page = { manifest, uuid, send: session.send, inviteUrl: session.inviteUrl };
  const onThemeChange = (next: Theme) => session.send({ type: "theme.chosen", theme: next });
  return (
    <ThemeProvider value={{ theme, onThemeChange }}>
      <div data-screen={layout.kind} className="min-h-svh bg-background">
        <ScreenView layout={layout} page={page} />
      </div>
    </ThemeProvider>
  );
}

function ScreenView({ layout, page }: { layout: Screen; page: Page }) {
  switch (layout.kind) {
    case "connecting":
      return <Connecting />;
    case "qrInvite":
      return <QrInvite page={page} />;
    case "shareInvite":
      return <ShareInvite page={page} />;
    case "stage":
      return <Stage layout={layout} page={page} />;
    case "phoneRole":
      return <PhoneRoleScreen layout={layout} page={page} />;
  }
}

function Connecting() {
  return (
    <main className="grid min-h-svh place-items-center">
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <Spinner />
        {COPY.connecting}
      </p>
    </main>
  );
}

function QrInvite({ page }: { page: Page }) {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-6 p-6">
      <h1 className="text-lg font-medium">{COPY.qrHeading}</h1>
      <Qr url={page.inviteUrl} className="size-[min(60svh,28rem)]" />
      <p className="max-w-md text-center text-xs break-all text-muted-foreground">
        {page.inviteUrl}
      </p>
      <Button variant="outline" onClick={() => page.send({ type: "solo.chosen" })}>
        {COPY.noPhone}
      </Button>
    </main>
  );
}

function ShareInvite({ page }: { page: Page }) {
  const share = { title: COPY.shareTitle, url: page.inviteUrl };
  const canShare = typeof navigator.share === "function" && navigator.canShare(share);
  return (
    <main className="flex min-h-svh items-center justify-center p-6">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>{COPY.shareHeading}</CardTitle>
          <CardDescription>{COPY.shareBody}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          {canShare && (
            <Button onClick={() => void navigator.share(share).catch(() => undefined)}>
              <Share2Icon />
              {COPY.share}
            </Button>
          )}
          <CopyLink url={page.inviteUrl} />
          <p className="text-xs break-all text-muted-foreground">{page.inviteUrl}</p>
        </CardContent>
        <CardFooter>
          <Button
            variant="ghost"
            className="w-full"
            onClick={() => page.send({ type: "solo.chosen" })}
          >
            {COPY.noDesktop}
          </Button>
        </CardFooter>
      </Card>
    </main>
  );
}

function CopyLink({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      variant="outline"
      onClick={() =>
        void navigator.clipboard.writeText(url).then(
          () => setCopied(true),
          () => setCopied(false),
        )
      }
    >
      <CopyIcon />
      {copied ? COPY.copied : COPY.copyLink}
    </Button>
  );
}

/** The demo's two participants: the session's person, and the emcee taking part from their preview. */
const DEMO_PIDS = { person: "person", emcee: "emcee" };

function RoleView({ role, page }: { role: Role; page: Page }) {
  const View = page.manifest[role]?.view;
  return View ? (
    <View pid={DEMO_PIDS.person} previewPid={DEMO_PIDS.emcee} uuid={page.uuid} />
  ) : null;
}

/** A role's label row, 2.25rem tall with its `[demo]` badge or without, so what sits under it lines up in every app (`headerRowStart`). */
function RoleLabel({ role, demo }: { role: Role; demo: boolean }) {
  return (
    <p className="flex h-9 shrink-0 items-center justify-center gap-2 text-xs text-muted-foreground">
      {COPY.role[role]}
      {demo && <DemoBadge />}
    </p>
  );
}

function panesProps(panes: PanesLayout, page: Page): ToolPanesProps | null {
  if (panes === null) {
    return null;
  }
  const views = Object.fromEntries(page.manifest.toolPanes.map((pane) => [pane.id, pane.view]));
  return { panes, views, reset: page.manifest.reset, uuid: page.uuid, send: page.send };
}

/**
 * A phone's width in CSS px, and the frame's screen's: 17rem less its 10px bezels, at a 16px rem.
 * Zoomed, the screen lays out at a phone's width and shrinks to fit, like a phone at arm's length.
 * Drawers in it then trail the pointer while swiped, at about this factor. Temporary: a toggle to
 * compare both while the views are built.
 */
const PHONE_ZOOM = (17 * 16 - 20) / 390;

/** The zoomed screen. Zoom shrinks lengths in it, the screen's radius too, so it's scaled back up. `--screen-zoom` tells a view that must undo it, such as tldraw's canvas. */
const ZOOMED_SCREEN = {
  zoom: PHONE_ZOOM,
  "--screen-zoom": PHONE_ZOOM,
  "--screen-radius": `calc((1.5rem - 10px) / ${PHONE_ZOOM})`,
} as CSSProperties;

/** Top right: its button group beside the front's connection dot, the frame hanging below. */
function frameStart() {
  const { y, inset, rem } = headerRowStart();
  return { x: Math.max(window.innerWidth - inset - 17 * rem, 0), y };
}

function Stage({ layout, page }: { layout: Extract<Screen, { kind: "stage" }>; page: Page }) {
  const { front, frame, controls } = layout;
  const panes = panesProps(layout.panes, page);
  const drag = useDrag(frameStart);
  const [zoomed, setZoomed] = useState(true);
  return (
    <div className="relative flex min-h-svh flex-col bg-muted/40">
      {/* First, so Tab reaches the demo's tools before anything else. Fixed, so it's placed apart from this order. */}
      {panes && <FloatingToolPanes {...panes} />}
      {/* Shell chrome, like the phone frame's label: the bare /front route has none. */}
      <header className="border-b bg-background">
        <RoleLabel role="front" demo={front.demo} />
      </header>
      <StageFront front={front} page={page} />
      {/* One floating unit: the button group sits on top, so minimizing leaves it in place. */}
      <aside
        ref={drag.ref}
        style={drag.style}
        className="pointer-events-none fixed z-30 flex w-[17rem] flex-col items-end gap-3"
      >
        <FloatingBar
          drag={drag}
          title={COPY.phone}
          minimized={frame?.minimized ?? false}
          minimizeLabel={COPY.minimize}
          restoreLabel={COPY.restore}
          onToggle={
            frame
              ? () => page.send({ type: frame.minimized ? "frame.restored" : "frame.minimized" })
              : undefined
          }
        >
          {frame && <ZoomButton onToggle={() => setZoomed(!zoomed)} zoomed={zoomed} />}
          {controls.swap && (
            <IconButton label={COPY.swap} onClick={() => page.send({ type: "frame.swapped" })}>
              <Repeat2Icon />
            </IconButton>
          )}
          <QrButton page={page} qr={controls.qr} />
        </FloatingBar>
        {/* Minimized, the frame is only hidden: its screen stays mounted, so its socket stays open and its role stays in the room. */}
        {frame && <PhoneFrame drag={drag} frame={frame} page={page} zoomed={zoomed} />}
      </aside>
    </div>
  );
}

/** The stage's front: the app's own, filling the stage as it fills the bare /front route, or its name. */
function StageFront({
  front,
  page,
}: {
  front: Extract<Screen, { kind: "stage" }>["front"];
  page: Page;
}) {
  return (
    <main
      className={`grid flex-1 place-items-center-safe ${front.custom ? "" : "p-6"}`}
      data-testid="front"
    >
      {front.custom ? (
        <RoleView role="front" page={page} />
      ) : (
        <h1 className="text-4xl font-semibold">{front.name}</h1>
      )}
    </main>
  );
}

/** Shows the phone's screen at the frame's size, or at full size. */
function ZoomButton({ zoomed, onToggle }: { zoomed: boolean; onToggle: () => void }) {
  return (
    <IconButton label={zoomed ? COPY.fullSize : COPY.phoneSize} onClick={onToggle}>
      {zoomed ? <ZoomInIcon /> : <ZoomOutIcon />}
    </IconButton>
  );
}

/** The QR button and its popover, showing the invite; disabled once a phone is paired. */
function QrButton({
  qr,
  page,
}: {
  qr: Extract<Screen, { kind: "stage" }>["controls"]["qr"];
  page: Page;
}) {
  return (
    <Popover
      open={qr === "open"}
      onOpenChange={(open) => page.send({ type: open ? "qr.opened" : "qr.closed" })}
    >
      <PopoverTrigger render={<Button variant="outline" disabled={qr === "disabled"} />}>
        <QrCodeIcon />
        {COPY.qr}
      </PopoverTrigger>
      <PopoverContent side="left" align="end" className="w-64 items-center">
        <PopoverTitle>{COPY.qrPopover}</PopoverTitle>
        <Qr url={page.inviteUrl} className="size-48" />
      </PopoverContent>
    </Popover>
  );
}

type StageFrame = NonNullable<Extract<Screen, { kind: "stage" }>["frame"]>;

/** The phone's frame on the stage: dragged by its bezel or label, its screen zoomed to fit or not. Hidden while minimized. */
function PhoneFrame({
  frame,
  drag,
  zoomed,
  page,
}: {
  frame: StageFrame;
  drag: ReturnType<typeof useDrag>;
  zoomed: boolean;
  page: Page;
}) {
  return (
    <Card
      data-testid="phone-frame"
      hidden={frame.minimized}
      data-role={frame.role}
      {...drag.handle}
      onPointerDown={(event) => {
        // The bezel itself; the label has its own handle, the screen none.
        if (event.target === event.currentTarget) {
          drag.handle.onPointerDown(event);
        }
      }}
      className={`${drag.handle.className} pointer-events-auto h-[34rem] w-[17rem] gap-0 rounded-[1.5rem] border-[10px] [--screen-radius:calc(1.5rem-10px)] ${frame.role === "emcee" ? "border-[#8a2a2a] dark:border-[#e0a3a3]" : "border-foreground"} py-0 ring-0`}
    >
      <div {...drag.handle}>
        <RoleLabel role={frame.role} demo={frame.demo} />
      </div>
      <Separator />
      <div
        className="grid flex-1 cursor-auto touch-auto place-items-center-safe overflow-auto select-text"
        style={zoomed ? ZOOMED_SCREEN : undefined}
      >
        <RoleView role={frame.role} page={page} />
      </div>
    </Card>
  );
}

function PhoneRoleScreen({
  layout,
  page,
}: {
  layout: Extract<Screen, { kind: "phoneRole" }>;
  page: Page;
}) {
  const panes = panesProps(layout.panes, page);
  const embedded = (["front", "participate"] as const).filter(
    (role) => role !== layout.role && page.manifest[role],
  );
  const emcee = layout.role === "emcee";
  const view = <RoleView role={layout.role} page={page} />;
  const Reset = page.manifest.reset;
  // The drawer has no corner to float a reset in, so it keeps a tab of its own here.
  const tools = [
    ...page.manifest.toolPanes.map(({ id, label, view: View }) => ({
      id,
      label,
      content: <View uuid={page.uuid} />,
    })),
    ...(Reset
      ? [{ id: "demo-shell.reset", label: COPY.resetDemo, content: <Reset uuid={page.uuid} /> }]
      : []),
  ];
  return (
    <main
      className="flex min-h-svh flex-col gap-4 has-[>section]:pb-6"
      data-testid={`role-${layout.role}`}
    >
      {/* Its height is what's visible now (dvh), so no strip shows under it once the browser's bar hides. */}
      {/* The role's page takes the screen, as in the desktop's frame (an emcee's with the panes in its tools drawer); the cards come after it. */}
      <div className="flex h-dvh flex-col">
        <RoleLabel role={layout.role} demo={layout.demo} />
        <Separator />
        <div className="grid flex-1 place-items-center-safe">
          {emcee && panes ? <EmceeToolsProvider value={tools}>{view}</EmceeToolsProvider> : view}
        </div>
      </div>
      {panes && embedded.length > 0 && (
        <section className="flex flex-col gap-3 px-4">
          <Separator />
          <p className="text-xs text-muted-foreground">{COPY.embedded}</p>
          {embedded.map((role) => (
            <Card key={role} size="sm">
              <RoleLabel role={role} demo={Boolean(page.manifest[role]?.demo)} />
              <RoleView role={role} page={page} />
            </Card>
          ))}
        </section>
      )}
      {panes && !emcee && (
        <section className="px-4">
          <InlineToolPanes {...panes} />
        </section>
      )}
    </main>
  );
}
