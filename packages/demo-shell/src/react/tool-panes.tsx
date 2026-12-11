import { useRef, useState } from "react";
import type { CSSProperties, PointerEvent } from "react";
import { MaximizeIcon, MinusIcon } from "lucide-react";
import { Button } from "@workspace/ui/components/button";
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@workspace/ui/components/tabs";
import type { DemoShellEvent, PanesLayout } from "../machine.ts";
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
      {panes.minimized ? <MaximizeIcon /> : <MinusIcon />}
    </Button>
  );
}

/** Drag by a handle that holds no buttons; the position is view state, not shell state. */
function useDrag() {
  const [position, setPosition] = useState({ x: 16, y: 16 });
  const grab = useRef<{ dx: number; dy: number } | null>(null);
  const style: CSSProperties = { left: position.x, top: position.y };
  const handle = {
    className: "cursor-move touch-none select-none",
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      grab.current = { dx: event.clientX - position.x, dy: event.clientY - position.y };
      event.currentTarget.setPointerCapture(event.pointerId);
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      if (grab.current) {
        setPosition({
          x: clamp(event.clientX - grab.current.dx, window.innerWidth - 80),
          y: clamp(event.clientY - grab.current.dy, window.innerHeight - 40),
        });
      }
    },
    onPointerUp: () => {
      grab.current = null;
    },
  };
  return { style, handle };
}

const clamp = (value: number, max: number) => Math.min(Math.max(value, 0), Math.max(max, 0));

/** Desktop stage: a Card moved by its title. Not a dialog: it takes no focus and leaves Escape alone. */
export function FloatingToolPanes(props: ToolPanesProps) {
  const { style, handle } = useDrag();
  return (
    <Card
      size="sm"
      style={style}
      data-testid="tool-panes"
      data-minimized={props.panes.minimized}
      className="fixed z-40 w-80 gap-0 py-0"
      aria-label={title(props.panes)}
      role="region"
    >
      <CardHeader className={props.panes.minimized ? "py-2" : "border-b py-2"}>
        <CardTitle {...handle} className={`${handle.className} leading-8`}>
          {title(props.panes)}
        </CardTitle>
        <CardAction>
          <MinimizeButton panes={props.panes} send={props.send} />
        </CardAction>
      </CardHeader>
      {!props.panes.minimized && (
        <CardContent className="py-(--card-spacing)">
          <PaneBody {...props} />
        </CardContent>
      )}
    </Card>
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
