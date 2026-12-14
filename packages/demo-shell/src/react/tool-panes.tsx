import { Maximize2Icon, Minimize2Icon, MoonIcon, SunIcon } from "lucide-react";
import { Button } from "@workspace/ui/components/button";
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card";
import { useTheme } from "@workspace/ui/components/emcee-layout";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@workspace/ui/components/tabs";
import type { DemoShellEvent, PanesLayout } from "../machine.ts";
import { useDrag } from "./drag.ts";
import { FloatingBar, IconButton } from "./floating-bar.tsx";
import { COPY } from "./placeholders.tsx";
import type { DemoView } from "./types.ts";

export interface ToolPanesProps {
  panes: NonNullable<PanesLayout>;
  views: Record<string, DemoView>;
  uuid: string;
  send: (event: DemoShellEvent) => void;
}

/** Tabs when there are several panes, the lone pane's view otherwise. */
function PaneBody({ panes, views, uuid, send }: ToolPanesProps) {
  const view = (id: string) => {
    const View = views[id];
    return View ? <View uuid={uuid} /> : null;
  };
  if (panes.panes.length === 1) {
    return view(panes.panes[0].id);
  }
  return (
    <Tabs
      value={panes.activePaneId}
      onValueChange={(paneId) => {
        if (typeof paneId === "string") {
          send({ type: "panes.tabSelected", paneId });
        }
      }}
    >
      <TabsList>
        {panes.panes.map((pane) => (
          <TabsTrigger key={pane.id} value={pane.id}>
            {pane.label}
          </TabsTrigger>
        ))}
      </TabsList>
      {panes.panes.map((pane) => (
        <TabsContent key={pane.id} value={pane.id}>
          {view(pane.id)}
        </TabsContent>
      ))}
    </Tabs>
  );
}

function title(panes: NonNullable<PanesLayout>): string {
  return panes.panes.length === 1 ? panes.panes[0].label : COPY.panesTitle;
}

function MinimizeButton({ panes, send }: Pick<ToolPanesProps, "panes" | "send">) {
  const label = panes.minimized ? COPY.restorePanes : COPY.minimizePanes;
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label={label}
      title={label}
      onClick={() => send({ type: panes.minimized ? "panes.restored" : "panes.minimized" })}
    >
      {panes.minimized ? <Maximize2Icon /> : <Minimize2Icon />}
    </Button>
  );
}

/**
 * Level with the front's QR button (`FrontLayout`'s header: a 2rem button, 0.5rem in, centred in a
 * 3rem row under the stage's 2rem label and its 1px border), just to its right, so the two read as
 * one row of controls. Computed in rem, since it runs before anything here is laid out.
 */
function panesStart() {
  const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  const qrRowMiddle = 2 * rem + 1 + 1.5 * rem;
  const bar = 2.25 * rem;
  return { x: 3 * rem, y: qrRowMiddle - bar / 2 };
}

/**
 * Desktop stage: the bar on top, left-aligned, and the panes below it; the
 * bar stays put when minimized. Not a dialog: it takes no focus and leaves
 * Escape alone.
 */
export function FloatingToolPanes(props: ToolPanesProps) {
  const drag = useDrag(panesStart);
  const theme = useTheme();
  const { panes, send } = props;
  return (
    <aside
      ref={drag.ref}
      style={drag.style}
      data-testid="tool-panes"
      data-minimized={panes.minimized}
      aria-label={title(panes)}
      className="pointer-events-none fixed z-40 flex w-80 flex-col items-start gap-3"
    >
      <FloatingBar
        drag={drag}
        title={title(panes)}
        minimized={panes.minimized}
        minimizeLabel={COPY.minimizePanes}
        restoreLabel={COPY.restorePanes}
        onToggle={() => send({ type: panes.minimized ? "panes.restored" : "panes.minimized" })}
      >
        {theme && (
          <IconButton
            label={theme.theme === "dark" ? COPY.lightMode : COPY.darkMode}
            onClick={() => theme.onThemeChange(theme.theme === "dark" ? "light" : "dark")}
          >
            {theme.theme === "dark" ? <SunIcon /> : <MoonIcon />}
          </IconButton>
        )}
      </FloatingBar>
      {!panes.minimized && (
        <Card size="sm" className="pointer-events-auto w-full gap-0 py-0">
          <CardContent className="py-(--card-spacing)">
            <PaneBody {...props} />
          </CardContent>
        </Card>
      )}
    </aside>
  );
}

/** Phone solo: the panes sit in the page under the emcee view. */
export function InlineToolPanes(props: ToolPanesProps) {
  return (
    <Card size="sm" data-testid="tool-panes" data-minimized={props.panes.minimized}>
      <CardHeader>
        <CardTitle className="leading-8">{title(props.panes)}</CardTitle>
        <CardAction>
          <MinimizeButton panes={props.panes} send={props.send} />
        </CardAction>
      </CardHeader>
      {!props.panes.minimized && (
        <CardContent>
          <PaneBody {...props} />
        </CardContent>
      )}
    </Card>
  );
}
