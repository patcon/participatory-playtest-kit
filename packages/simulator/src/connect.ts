import { AgentClient } from "agents/client";

/** What a sim needs of its socket. `open` is true between its open and close events. Sims don't read replies. */
export interface SimSocket {
  readonly open: boolean;
  call: (method: string, args?: Array<unknown>) => Promise<void>;
  close: () => void;
}

/**
 * Opens a socket as connection `id`, calling back on each open (reconnects too) and close, and
 * on each message with a way to answer it.
 */
export type ConnectSim = (
  id: string,
  handlers: {
    onOpen: () => void;
    onClose: () => void;
    onMessage?: (data: unknown, reply: (message: string) => void) => void;
  },
) => SimSocket;

export interface AgentTarget {
  agent: string;
  name: string;
  query?: Record<string, string>;
  /** Defaults to this page's host and scheme. */
  host?: string;
  protocol?: "ws" | "wss";
}

/** Connects sims to an Agents SDK agent the way `useAgent` does, but headless. */
export function connectAgent({ agent, name, query, host, protocol }: AgentTarget): ConnectSim {
  return (id, { onOpen, onClose, onMessage }) => {
    const client = new AgentClient({
      agent,
      name,
      id,
      query,
      host: host ?? location.host,
      // The client picks ws for LAN addresses, which an https page blocks as mixed content.
      protocol: protocol ?? (location.protocol === "https:" ? "wss" : "ws"),
    });
    let open = false;
    client.addEventListener("message", (event: MessageEvent) =>
      onMessage?.(event.data, (message) => client.send(message)),
    );
    client.addEventListener("open", () => {
      open = true;
      onOpen();
    });
    client.addEventListener("close", () => {
      if (open) {
        open = false;
        onClose();
      }
    });
    return {
      get open() {
        return open;
      },
      call: async (method, args = []) => {
        await client.call(method, args);
      },
      close: () => client.close(),
    };
  };
}
