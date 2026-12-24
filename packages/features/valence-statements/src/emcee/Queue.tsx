import { useRef, useState } from "react";
import type { KeyboardEvent, ReactNode } from "react";
import { Button } from "@workspace/ui/components/shadcn/button";
import { usePointerDrag } from "@workspace/ui/hooks/use-pointer-drag";
import { GripVerticalIcon, XIcon } from "lucide-react";
import { moved } from "../playlist.ts";
import type { Item, PlaylistEdit } from "../playlist.ts";
import { asideOf, clampDrag, placeOf } from "./reorder.ts";
import type { Box } from "./reorder.ts";

/** What a drag starts from: the row's place, every row's box, and where the list was on screen. */
interface Grab {
  from: number;
  boxes: Array<Box>;
  listTop: number;
}

/** The row in hand: how far it's dragged, the place it has reached, and how tall it is with its gap. */
interface Held {
  id: string;
  from: number;
  to: number;
  dy: number;
  span: number;
}

/** A row's handle: dragged by touch or mouse, or moved a place by the up and down arrows. */
function Handle({
  text,
  onGrab,
  onDrag,
  onDrop,
  onStep,
}: {
  text: string;
  onGrab: () => Grab;
  onDrag: (grab: Grab, dy: number) => void;
  onDrop: (released: boolean) => void;
  onStep: (by: -1 | 1) => void;
}) {
  const drag = usePointerDrag<Grab>({
    start: onGrab,
    drag: (grab, _dx, dy) => onDrag(grab, dy),
    end: onDrop,
  });
  const step = (event: KeyboardEvent) => {
    if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      onStep(event.key === "ArrowUp" ? -1 : 1);
    }
  };
  return (
    <Button
      {...drag}
      aria-label={`Move “${text}”: drag, or press the up and down arrows`}
      className="cursor-grab touch-none text-muted-foreground active:cursor-grabbing"
      onKeyDown={step}
      size="icon"
      title="Drag to reorder, or press the up and down arrows"
      variant="ghost"
    >
      <GripVerticalIcon />
    </Button>
  );
}

/** An item's text, which a press opens in the bar's field to edit. */
function EditButton({
  text,
  current,
  editing,
  onPress,
}: {
  text: string;
  current: boolean;
  editing: boolean;
  onPress: () => void;
}) {
  return (
    <button
      aria-label={`Edit “${text}”`}
      aria-pressed={editing}
      className={`w-full rounded-md px-1 py-0.5 text-left break-words outline-none focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:bg-muted ${current ? "text-lg leading-snug font-semibold" : "text-sm"}`}
      onClick={onPress}
      type="button"
    >
      {text}
    </button>
  );
}

/**
 * The items still to capture, the first on the front now, larger and with `now` under it. Each
 * is picked to edit in the bar below, removed, or moved by its handle; one moved to the top goes on the front.
 */
export function Queue({
  items,
  now,
  editing,
  onPick,
  onEdit,
}: {
  items: ReadonlyArray<Item>;
  now: ReactNode;
  /** The one being edited, if any. */
  editing: Item | undefined;
  onPick: (id: string) => void;
  onEdit: (edit: PlaylistEdit) => Promise<void>;
}) {
  const list = useRef<HTMLOListElement>(null);
  const [held, setHeld] = useState<Held | null>(null);
  // A row just let go stays where it was put until the room has moved it.
  const [put, setPut] = useState<{ id: string; before: string | null } | null>(null);
  const [said, setSaid] = useState("");
  const shown = put ? moved(items, put.id, put.before) : items;
  // The room can change the list under a drag; then the row in hand is no longer where it was grabbed.
  const holding = held && shown[held.from]?.id === held.id ? held : null;

  const move = (from: number, to: number) => {
    const rest = shown.filter((_, i) => i !== from);
    const id = shown[from]?.id;
    if (id === undefined || from === to || to < 0 || to > rest.length) {
      return;
    }
    const before = rest[to]?.id ?? null;
    setPut({ id, before });
    setSaid(`Moved to ${to + 1} of ${shown.length}.`);
    void onEdit({ type: "move", id, before }).finally(() => setPut(null));
  };
  const grab = (from: number): Grab => ({
    from,
    boxes: [...(list.current?.querySelectorAll<HTMLElement>(":scope > li") ?? [])].map((row) => ({
      top: row.offsetTop,
      height: row.offsetHeight,
    })),
    listTop: list.current?.getBoundingClientRect().top ?? 0,
  });
  const drag = (id: string, { from, boxes, listTop }: Grab, pointerDy: number) => {
    // The list may have scrolled under the pointer since.
    const scrolled = listTop - (list.current?.getBoundingClientRect().top ?? listTop);
    const dy = clampDrag(boxes, from, pointerDy + scrolled);
    const gap = boxes.length > 1 ? boxes[1].top - boxes[0].top - boxes[0].height : 0;
    setHeld({ id, from, to: placeOf(boxes, from, dy), dy, span: boxes[from].height + gap });
    list.current?.children[from]?.scrollIntoView({ block: "nearest" });
  };
  const drop = (released: boolean) => {
    if (released && holding) {
      move(holding.from, holding.to);
    }
    setHeld(null);
  };
  const styleOf = (i: number) => {
    if (!holding) {
      return undefined;
    }
    const dy = i === holding.from ? holding.dy : asideOf(i, holding.from, holding.to, holding.span);
    return { transform: `translateY(${dy}px)` };
  };

  return (
    <>
      <ol className="relative flex flex-col gap-1.5" data-testid="queue" ref={list}>
        {shown.map((item, i) => {
          const current = item.id === items[0]?.id;
          return (
            <li
              className={`flex items-start gap-1 rounded-lg border bg-background p-1 ${holding ? (holding.from === i ? "z-10 shadow-lg" : "transition-transform motion-reduce:transition-none") : ""} ${current ? "border-foreground/40" : ""}`}
              key={item.id}
              style={styleOf(i)}
            >
              <Handle
                onDrag={(from, dy) => drag(item.id, from, dy)}
                onDrop={drop}
                onGrab={() => grab(i)}
                onStep={(by) => move(i, i + by)}
                text={item.text}
              />
              <div className="min-w-0 flex-1 self-center">
                <EditButton
                  current={current}
                  editing={item.id === editing?.id}
                  onPress={() => onPick(item.id)}
                  text={item.text}
                />
                {current && now}
              </div>
              <Button
                aria-label={`Remove “${item.text}”`}
                className="text-muted-foreground"
                onClick={() => void onEdit({ type: "remove", id: item.id })}
                size="icon"
                title="Remove"
                variant="ghost"
              >
                <XIcon />
              </Button>
            </li>
          );
        })}
      </ol>
      <p aria-live="polite" className="sr-only">
        {said}
      </p>
    </>
  );
}
