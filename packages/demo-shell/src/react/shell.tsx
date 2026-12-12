import { useState } from "react";
import {
  CopyIcon,
  GripVerticalIcon,
  Minimize2Icon,
  QrCodeIcon,
  Repeat2Icon,
  Share2Icon,
  SmartphoneIcon,
} from "lucide-react";
import { Button } from "@workspace/ui/components/button";
import { ButtonGroup } from "@workspace/ui/components/button-group";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card";
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@workspace/ui/components/popover";
import { Separator } from "@workspace/ui/components/separator";
import { Spinner } from "@workspace/ui/components/spinner";
import { Tooltip, TooltipContent, TooltipTrigger } from "@workspace/ui/components/tooltip";
import { deriveLayout } from "../machine.ts";
import type { DemoShellEvent, FormFactor, PanesLayout, PhoneRole, Screen } from "../machine.ts";
import { useDrag } from "./drag.ts";
import { COPY, DemoBadge } from "./placeholders.tsx";
import { Qr } from "./qr.tsx";
import { useDemoSession } from "./session.ts";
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

/** `/:uuid/demo`: everything here renders from `deriveLayout(snapshot)`. */
export function DemoShell({ manifest, uuid }: { manifest: DemoManifest; uuid: string }) {
  const session = useDemoSession({
    uuid,
    manifest,
    formFactor,
    invitedBy: invitedBy(),
    inviteId: params.get("inv") ?? undefined,
  });
  if (session === null) {
    return <Connecting />;
  }
  const layout = deriveLayout(session.snapshot);
  const page: Page = { manifest, uuid, send: session.send, inviteUrl: session.inviteUrl };
  return (
    <div data-screen={layout.kind} className="min-h-svh bg-background">
      <ScreenView layout={layout} page={page} />
    </div>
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

function RoleView({ role, page }: { role: Role; page: Page }) {
  const View = page.manifest[role]?.view;
  return View ? <View uuid={page.uuid} /> : null;
}

function RoleLabel({ role, demo }: { role: Role; demo: boolean }) {
  return (
    <p className="flex items-center justify-center gap-2 py-2 text-xs text-muted-foreground">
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
  return { panes, views, uuid: page.uuid, send: page.send };
}

/** Bottom right, as the frame and its button group sat before they could move. */
function frameStart() {
  const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  const frame = { width: 17 * rem, height: 34 * rem };
  const margin = 1.5 * rem;
  const controls = 2.25 * rem + 0.75 * rem; // button row plus the gap below it
  return {
    x: Math.max(window.innerWidth - margin - frame.width, 0),
    y: Math.max(window.innerHeight - margin - controls - frame.height, 0),
  };
}

function Stage({ layout, page }: { layout: Extract<Screen, { kind: "stage" }>; page: Page }) {
  const { front, frame, controls } = layout;
  const panes = panesProps(layout.panes, page);
  const drag = useDrag(frameStart);
  return (
    <div className="relative flex min-h-svh flex-col bg-muted/40">
      {/* Shell chrome, like the phone frame's label: the bare /front route has none. */}
      <header className="border-b bg-background">
        <RoleLabel role="front" demo={front.demo} />
      </header>
      <main className="grid flex-1 place-items-center-safe p-6" data-testid="front">
        {front.custom ? (
          <RoleView role="front" page={page} />
        ) : (
          <h1 className="text-4xl font-semibold">{front.name}</h1>
        )}
      </main>
      {/* One floating unit: the button group sits on top, so minimizing leaves it in place. */}
      <aside
        ref={drag.ref}
        style={drag.style}
        className="pointer-events-none fixed z-30 flex w-[17rem] flex-col items-end gap-3"
      >
        <ButtonGroup className="pointer-events-auto" {...drag.keys}>
          <Button
            variant="outline"
            size="icon"
            aria-label={COPY.move}
            aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight"
            title={COPY.move}
            {...drag.handle}
          >
            <GripVerticalIcon />
          </Button>
          {controls.swap && (
            <IconButton label={COPY.swap} onClick={() => page.send({ type: "frame.swapped" })}>
              <Repeat2Icon />
            </IconButton>
          )}
          {frame && (
            <IconButton
              label={frame.minimized ? COPY.restore : COPY.minimize}
              onClick={() =>
                page.send({ type: frame.minimized ? "frame.restored" : "frame.minimized" })
              }
            >
              {frame.minimized ? <SmartphoneIcon /> : <Minimize2Icon />}
            </IconButton>
          )}
          <Popover
            open={controls.qr === "open"}
            onOpenChange={(open) => page.send({ type: open ? "qr.opened" : "qr.closed" })}
          >
            <PopoverTrigger
              render={<Button variant="outline" disabled={controls.qr === "disabled"} />}
            >
              <QrCodeIcon />
              {COPY.qr}
            </PopoverTrigger>
            <PopoverContent side="left" align="end" className="w-64 items-center">
              <PopoverTitle>{COPY.qrPopover}</PopoverTitle>
              <Qr url={page.inviteUrl} className="size-48" />
            </PopoverContent>
          </Popover>
        </ButtonGroup>
        {frame && !frame.minimized && (
          <Card
            data-testid="phone-frame"
            data-role={frame.role}
            {...drag.handle}
            onPointerDown={(event) => {
              // The bezel itself; the label has its own handle, the screen none.
              if (event.target === event.currentTarget) {
                drag.handle.onPointerDown(event);
              }
            }}
            className={`${drag.handle.className} pointer-events-auto h-[34rem] w-[17rem] gap-0 rounded-[2.75rem] border-[10px] border-foreground py-0 ring-0`}
          >
            <div {...drag.handle}>
              <RoleLabel role={frame.role} demo={frame.demo} />
            </div>
            <Separator />
            <div className="grid flex-1 cursor-auto touch-auto place-items-center-safe overflow-auto select-text">
              <RoleView role={frame.role} page={page} />
            </div>
          </Card>
        )}
      </aside>
      {panes && <FloatingToolPanes {...panes} />}
    </div>
  );
}

function IconButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={<Button variant="outline" size="icon" aria-label={label} onClick={onClick} />}
      >
        {children}
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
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
  return (
    <main className="flex min-h-svh flex-col gap-4 pb-6" data-testid={`role-${layout.role}`}>
      <RoleLabel role={layout.role} demo={layout.demo} />
      <div className="grid flex-1 place-items-center-safe">
        <RoleView role={layout.role} page={page} />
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
      {panes && (
        <section className="px-4">
          <InlineToolPanes {...panes} />
        </section>
      )}
    </main>
  );
}
