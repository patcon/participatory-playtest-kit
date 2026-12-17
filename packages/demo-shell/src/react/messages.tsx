import { useSyncExternalStore } from "react";
import { Button } from "@workspace/ui/components/shadcn/button";
import { COPY } from "./placeholders.tsx";

/** One frame on one of this page's sockets. */
interface WireMessage {
  seq: number;
  at: number;
  direction: "in" | "out";
  /** The agent, then the role or form factor, then the pid: `counter · participant · person`. */
  socket: string;
  data: string;
}

/** The newest frames kept; older ones fall off. */
const LIMIT = 500;

let messages: ReadonlyArray<WireMessage> = [];
let seq = 0;
let scheduled = false;
const listeners = new Set<() => void>();

function notify() {
  scheduled = false;
  for (const listener of listeners) {
    listener();
  }
}

function record(direction: WireMessage["direction"], url: string, data: unknown) {
  const text = typeof data === "string" ? data : "[binary]";
  messages = [
    ...messages.slice(-(LIMIT - 1)),
    {
      seq: ++seq,
      at: Date.now(),
      direction,
      socket: socketLabel(url),
      data: text,
    },
  ];
  // Sims can send hundreds a second: render at most once a frame.
  if (!scheduled) {
    scheduled = true;
    requestAnimationFrame(notify);
  }
}

/** `/agents/<agent>/<session>?role=…&pid=…` (or `?ff=…` for the demo room). */
function socketLabel(url: string): string {
  const { pathname, searchParams } = new URL(url);
  const agent = pathname.split("/").filter(Boolean)[1];
  return [agent, searchParams.get("role") ?? searchParams.get("ff"), searchParams.get("pid")]
    .filter(Boolean)
    .join(" · ");
}

let tapped = false;

/**
 * Record every frame on every WebSocket this page opens from now on: the demo
 * room's, the app's rooms' and the sims'. Call before any socket opens.
 */
export function tapWebSockets() {
  if (tapped) {
    return;
  }
  tapped = true;
  const Native = globalThis.WebSocket;
  globalThis.WebSocket = class extends Native {
    constructor(url: string | URL, protocols?: string | Array<string>) {
      super(url, protocols);
      this.addEventListener("message", (event) => record("in", this.url, event.data));
    }
    override send(data: Parameters<WebSocket["send"]>[0]) {
      record("out", this.url, data);
      super.send(data);
    }
  };
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function clear() {
  messages = [];
  notify();
}

const time = new Intl.DateTimeFormat(undefined, {
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  fractionalSecondDigits: 3,
  hour12: false,
});

/** The Messages tab: this page's socket frames, newest first. */
export function Messages() {
  const shown = useSyncExternalStore(subscribe, () => messages);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>{COPY.messageCount(shown.length)}</span>
        <Button variant="ghost" size="xs" onClick={clear} disabled={shown.length === 0}>
          {COPY.clearMessages}
        </Button>
      </div>
      {/* As wide as its longest line, so the rows' borders span it when scrolled sideways. */}
      <div className="max-h-80 overflow-auto">
        <ol className="flex w-max min-w-full flex-col gap-1 font-mono text-xs">
          {shown.toReversed().map((message) => (
            <li key={message.seq} className="border-b pb-1 last:border-b-0">
              <div className="flex gap-2 text-muted-foreground">
                <span aria-label={message.direction === "in" ? COPY.received : COPY.sent}>
                  {message.direction === "in" ? "↓" : "↑"}
                </span>
                <span>{time.format(message.at)}</span>
                <span>{message.socket}</span>
              </div>
              <p className="whitespace-pre">{message.data}</p>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
