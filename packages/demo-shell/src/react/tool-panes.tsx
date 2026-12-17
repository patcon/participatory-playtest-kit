import { Maximize2Icon, Minimize2Icon, MoonIcon, SunIcon } from "lucide-react";
import { Button } from "@workspace/ui/components/shadcn/button";
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/shadcn/card";
import { useTheme } from "@workspace/ui/components/emcee-layout";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@workspace/ui/components/shadcn/tabs";
import type { DemoShellEvent, PanesLayout } from "../machine.ts";
import { useDrag } from "./drag.ts";
import { FloatingBar, headerRowStart, IconButton } from "./floating-bar.tsx";
import { COPY } from "./placeholders.tsx";
import type { DemoView } from "./types.ts";

export interface ToolPanesProps {
  panes: NonNullable<PanesLayout>;
  views: Record<string, DemoView>;
  /** The demo's reset, floated outside the panes' top-right corner; in the header on a phone. */
  reset?: DemoView;
  uuid: string;
  send: (event: DemoShellEvent) => void;
}

/** Sets `data-fade-start` / `data-fade-end` on a sideways scroller while there's more to scroll to that way. */
function markScrolledEdges(el: HTMLElement | null) {
  if (!el) {
    return;
  }
  const update = () => {
    el.toggleAttribute("data-fade-start", el.scrollLeft > 1);
    el.toggleAttribute("data-fade-end", el.scrollLeft + el.clientWidth < el.scrollWidth - 1);
  };
  const observer = new ResizeObserver(update);
  observer.observe(el);
  el.addEventListener("scroll", update, { passive: true });
  return () => {
    observer.disconnect();
    el.removeEventListener("scroll", update);
  };
}

/** A pane's view: it scrolls, in the card's full width, so the card's height can be capped. */
const SCROLLS =
  "-mx-(--card-spacing) min-h-0 overflow-y-auto overscroll-contain px-(--card-spacing)";

/** Tabs when there are several panes, the lone pane's view otherwise. Only the view scrolls, not the tabs. */
function PaneBody({ panes, views, uuid, send }: ToolPanesProps) {
  const view = (id: string) => {
    const View = views[id];
    return View ? <View uuid={uuid} /> : null;
  };
  if (panes.panes.length === 1) {
    return <div className={SCROLLS}>{view(panes.panes[0].id)}</div>;
  }
  return (
    <Tabs
      className="min-h-0"
      value={panes.activePaneId}
      onValueChange={(paneId) => {
        if (typeof paneId === "string") {
          send({ type: "panes.tabSelected", paneId });
        }
      }}
    >
      <TabsList
        ref={markScrolledEdges}
        className="max-w-full shrink-0 scroll-px-6 justify-start overflow-x-auto [mask-image:linear-gradient(to_right,transparent,black_var(--fade-start),black_calc(100%-var(--fade-end)),transparent)] [scrollbar-width:none] [--fade-end:0px] [--fade-start:0px] data-fade-end:[--fade-end:1.5rem] data-fade-start:[--fade-start:1.5rem]"
      >
        {panes.panes.map((pane) => (
          <TabsTrigger key={pane.id} value={pane.id}>
            {pane.label}
          </TabsTrigger>
        ))}
      </TabsList>
      {panes.panes.map((pane) => (
        <TabsContent key={pane.id} value={pane.id} className={SCROLLS}>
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

/** Top left, beside the front's QR button. */
function panesStart() {
  const { y, inset } = headerRowStart();
  return { x: inset, y };
}

/**
 * Desktop stage: the bar on top, left-aligned, and the panes below it; the
 * bar stays put when minimized. Not a dialog: it takes no focus and leaves
 * Escape alone. It ends 1rem above the window's bottom at most, wherever it's
 * dragged, and the pane's view scrolls inside it.
 */
export function FloatingToolPanes(props: ToolPanesProps) {
  const drag = useDrag(panesStart);
  const theme = useTheme();
  const { panes, send, reset: Reset } = props;
  return (
    <aside
      ref={drag.ref}
      style={{ ...drag.style, maxHeight: `calc(100dvh - ${drag.position.y}px - 1rem)` }}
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
        <div className="relative flex min-h-0 w-full flex-col">
          <Card size="sm" className="pointer-events-auto min-h-0 w-full gap-0 py-0">
            <CardContent className="flex min-h-0 flex-col py-(--card-spacing)">
              <PaneBody {...props} />
            </CardContent>
          </Card>
          {Reset && (
            <div className="pointer-events-auto absolute top-0 left-full ml-2">
              <Reset uuid={props.uuid} />
            </div>
          )}
        </div>
      )}
    </aside>
  );
}

/** Phone solo: the panes sit in the page under the emcee view. */
export function InlineToolPanes(props: ToolPanesProps) {
  const Reset = props.reset;
  return (
    <Card size="sm" data-testid="tool-panes" data-minimized={props.panes.minimized}>
      <CardHeader>
        <CardTitle className="leading-8">{title(props.panes)}</CardTitle>
        <CardAction className="flex items-center gap-1">
          {Reset && <Reset uuid={props.uuid} />}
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
