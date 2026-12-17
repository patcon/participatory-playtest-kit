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
