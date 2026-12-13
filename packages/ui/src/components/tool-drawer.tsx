import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import type { ReactNode } from "react";
import { ChevronDownIcon, ChevronUpIcon, FoldVerticalIcon, XIcon } from "lucide-react";
import { cn } from "cn";
import { Button } from "@workspace/ui/components/button";
import { Drawer, DrawerContent, DrawerTitle, IN_BOX } from "@workspace/ui/components/drawer";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@workspace/ui/components/tabs";

/** A screen in the tools drawer: the emcee's own, such as a settings pane, or the demo's, such as a simulator. */
export interface EmceeTool {
  id: string;
  label: string;
  /** Over the label in the drawer's tabs. */
  icon?: ReactNode;
  content: ReactNode;
}

/** The tools drawer: hidden, tucked away as a bar at the bottom, or open. */
export type ToolDrawerState = "hidden" | "peek" | "open";

export type ToolDrawerAction =
  /** Its gear pressed: open it, or, if it's already fully open, hide it. */
  | { type: "toggled" }
  /** Its own buttons, or anything else, setting it directly. */
  | { type: "set"; state: ToolDrawerState }
  /** It settled at a point, by a swipe or by itself on closing. */
  | { type: "snapped"; state: Exclude<ToolDrawerState, "hidden"> };

/**
 * Where the tools drawer goes. Its gear opens it, or hides it if it's fully open: a tucked-away
 * drawer opens again rather than hiding. Settling at a point (`snapped`) moves it only while it's
 * showing: closing, it settles back at its first point, the peek, which mustn't open it again.
 */
export function reduceToolDrawer(
  state: ToolDrawerState,
  action: ToolDrawerAction,
): ToolDrawerState {
  switch (action.type) {
    case "toggled":
      return state === "open" ? "hidden" : "open";
    case "set":
      return action.state;
    case "snapped":
      return state === "hidden" ? state : action.state;
  }
}

/** A drawer's element in the top layer. */
const VIEWPORT = "[data-slot=drawer-viewport]";

/** The drawer's top row: its handle, title and buttons. */
const HEADER_HEIGHT = 52;

/** How much of the drawer shows tucked away: its top row and the hairline under it. */
const PEEK_HEIGHT = HEADER_HEIGHT + 1;

/** How much of a box `height` tall the drawer covers in `state`. */
function toolDrawerCover(state: ToolDrawerState, height: number): number {
  if (state === "hidden") {
    return 0;
  }
  return state === "peek" ? PEEK_HEIGHT : HEADER_HEIGHT + Math.round(Math.min(height * 0.5, 480));
}

export interface ToolDrawerProps {
  tools: ReadonlyArray<EmceeTool>;
  state: ToolDrawerState;
  onStateChange: (state: ToolDrawerState) => void;
  /** The drawer settled at the peek or open, by a swipe, or by itself on closing (see `reduceToolDrawer`). */
  onSnap: (state: Exclude<ToolDrawerState, "hidden">) => void;
  /** Whether the page behind makes room for the drawer rather than going under it; the header's toggle sets it. */
  squeeze: boolean;
  onSqueezeChange: (squeeze: boolean) => void;
  /** How tall the box it opens in is. */
  height: number;
}

interface ToolDrawerHeaderProps extends Pick<
  ToolDrawerProps,
  "onStateChange" | "squeeze" | "onSqueezeChange"
> {
  /** The only tool's name, for the title; undefined when there are tabs. */
  label: string | undefined;
  peeking: boolean;
}

/** The drawer's top row: its handle, title, and buttons to make room, tuck away or open, and hide. */
function ToolDrawerHeader({
  label,
  peeking,
  squeeze,
  onStateChange,
  onSqueezeChange,
}: ToolDrawerHeaderProps) {
  return (
    <div
      className="flex shrink-0 flex-col items-center px-2 pt-1.5"
      style={{ height: HEADER_HEIGHT }}
    >
      <span aria-hidden className="h-1 w-12 shrink-0 rounded-full bg-muted" />
      <div className="flex w-full items-center gap-1 pt-1">
        <DrawerTitle className="flex-1 px-2 text-xs font-normal text-muted-foreground">
          Tools
          {label && (
            <>
              : <span className="font-medium text-foreground">{label}</span>
            </>
          )}
        </DrawerTitle>
        <Button
          aria-label="Make room for the tools"
          aria-pressed={squeeze}
          className={cn(squeeze && "bg-muted text-foreground")}
          onClick={() => onSqueezeChange(!squeeze)}
          size="icon-sm"
          title={
            squeeze
              ? "The page makes room for the tools. Press to let them cover it."
              : "The tools cover the page. Press to have it make room."
          }
          variant="ghost"
        >
          <FoldVerticalIcon />
        </Button>
        <Button
          aria-label={peeking ? "Show tools" : "Tuck tools away"}
          onClick={() => onStateChange(peeking ? "open" : "peek")}
          size="icon-sm"
          variant="ghost"
        >
          {peeking ? <ChevronUpIcon /> : <ChevronDownIcon />}
        </Button>
        <Button
          aria-label="Hide tools"
          onClick={() => onStateChange("hidden")}
          size="icon-sm"
          variant="ghost"
        >
          <XIcon />
        </Button>
      </div>
    </div>
  );
}

/**
 * A bottom sheet of `tools`, in tabs along its bottom edge, or for just one, no tabs, and its name in
 * the title ("Tools: Simulator"). Hidden until opened (by a page's gear); swiped down or its
 * chevron pressed, it tucks away as a bar along the bottom, and swiped down from there (or its X
 * pressed) it hides. Non-modal, and not closed by pressing outside, so the page above keeps working.
 * Its tools stay mounted while it's hidden. It stays inside the positioned box it's rendered in, and
 * above any other drawer there, such as a preview, so a tool's effect on it shows.
 */
export function ToolDrawer({
  tools,
  state,
  onStateChange,
  onSnap,
  squeeze,
  onSqueezeChange,
  height,
}: ToolDrawerProps) {
  const open = toolDrawerCover("open", height);
  const peeking = state === "peek";
  const only = tools.length === 1 ? tools[0] : undefined;
  const content = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (state === "hidden") {
      return;
    }
    // Drawers sit in the top layer, latest shown on top, whatever their z-index. Another opening
    // (a preview) would cover the tools, so they're shown again, above it, to tweak what it shows.
    const onToggle = (event: ToggleEvent) => {
      const own = content.current?.closest<HTMLElement>(VIEWPORT);
      const others = [...document.querySelectorAll(VIEWPORT)].filter((el) => el !== own);
      if (own && event.newState === "open" && others.some((el) => el === event.target)) {
        own.hidePopover();
        own.showPopover();
      }
    };
    document.addEventListener("toggle", onToggle, true);
    return () => document.removeEventListener("toggle", onToggle, true);
  }, [state]);

  return (
    <div className={IN_BOX}>
      <Drawer
        driver="pointer"
        modal={false}
        onOpenChange={(next, details) => {
          // A swipe that would throw it off from open stops at the peek; only from there does one hide it.
          if (!next && details.reason === "swipe" && !peeking) {
            details.cancel();
            onSnap("peek");
            return;
          }
          onStateChange(next ? "open" : "hidden");
        }}
        onSnapPointChange={(point) => onSnap(point === PEEK_HEIGHT ? "peek" : "open")}
        open={state !== "hidden"}
        snapPoint={peeking ? PEEK_HEIGHT : open}
        snapPoints={[PEEK_HEIGHT, open]}
      >
        <DrawerContent
          className="rounded-b-none border-border border-b-0 shadow-(--drawer-stacked-shadow)"
          keepMounted
          ref={content}
          style={{ height: open }}
        >
          <ToolDrawerHeader
            label={only?.label}
            onSqueezeChange={onSqueezeChange}
            onStateChange={onStateChange}
            peeking={peeking}
            squeeze={squeeze}
          />
          <div className="min-h-0 flex-1 overflow-hidden border-t" inert={peeking}>
            <Tabs className="h-full gap-0" defaultValue={tools[0]?.id}>
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">
                {tools.map((tool) => (
                  <TabsContent key={tool.id} keepMounted value={tool.id}>
                    {tool.content}
                  </TabsContent>
                ))}
              </div>
              {!only && (
                <TabsList className="w-full rounded-none border-t px-2 py-1 group-data-horizontal/tabs:h-auto">
                  {tools.map((tool) => (
                    <TabsTrigger
                      className="flex-col gap-0.5 py-1.5 text-[11px]"
                      key={tool.id}
                      value={tool.id}
                    >
                      {tool.icon}
                      {tool.label}
                    </TabsTrigger>
                  ))}
                </TabsList>
              )}
            </Tabs>
          </div>
        </DrawerContent>
      </Drawer>
    </div>
  );
}

export interface ToolDrawerHandle {
  state: ToolDrawerState;
  /** For a gear: opens the drawer, or hides it if it's fully open. The same function every render. */
  toggle: () => void;
  /** How far from the bottom of the box the page should stop, making room for the drawer: 0 unless its squeeze toggle is on. */
  room: number;
  /** For `<ToolDrawer {...drawerProps} tools={…} />`. */
  drawerProps: Omit<ToolDrawerProps, "tools">;
}

/**
 * The state of a `ToolDrawer` in a box `height` tall: where it is, its squeeze toggle, and how much
 * room the page should leave it. It starts hidden, squeeze off.
 */
export function useToolDrawer(height: number): ToolDrawerHandle {
  const [state, dispatch] = useReducer(reduceToolDrawer, "hidden");
  const [squeeze, setSqueeze] = useState(false);
  const toggle = useCallback(() => dispatch({ type: "toggled" }), []);
  return {
    drawerProps: {
      height,
      onSnap: (snapped) => dispatch({ state: snapped, type: "snapped" }),
      onSqueezeChange: setSqueeze,
      onStateChange: (next) => dispatch({ state: next, type: "set" }),
      squeeze,
      state,
    },
    room: squeeze ? toolDrawerCover(state, height) : 0,
    state,
    toggle,
  };
}
