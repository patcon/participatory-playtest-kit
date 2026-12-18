/**
 * What a sim needs of its socket. `open` is true between its open and close events. Sims don't
 * read replies: `call` is a request the room answers, `send` a frame it doesn't.
 */
export interface SimSocket {
  readonly open: boolean;
  call: (method: string, args?: Array<unknown>) => Promise<void>;
  send: (message: string) => void;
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
