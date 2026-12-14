import { useMemo, useSyncExternalStore } from "react";
import { connectDemoSession } from "../client.ts";
import type {
  DemoShellEvent,
  DemoShellSnapshot,
  FormFactor,
  RoleManifest,
  Theme,
} from "../machine.ts";

export interface SessionOptions {
  uuid: string;
  base: string;
  formFactor: FormFactor;
  manifest: RoleManifest;
  invitedBy?: FormFactor;
  inviteId?: string;
  theme?: Theme;
}

/** What the shell renders from: the machine's snapshot, its inbox, and the link to hand out. */
export interface DemoSessionView {
  snapshot: DemoShellSnapshot;
  send: (event: DemoShellEvent) => void;
  inviteUrl: string;
}

/**
 * A session that exists only while React is subscribed: subscribing connects,
 * unsubscribing disposes. StrictMode's extra subscribe/unsubscribe therefore
 * opens and closes a whole session, never leaving a second one live.
 */
function sessionStore(options: SessionOptions) {
  let view: DemoSessionView | null = null;
  return {
    getSnapshot: () => view,
    subscribe: (onChange: () => void): (() => void) => {
      const session = connectDemoSession(options);
      const send = (event: DemoShellEvent) => session.actor.send(event);
      const inviteUrl = session.inviteUrl();
      const update = () => {
        view = { snapshot: session.actor.getSnapshot(), send, inviteUrl };
        onChange();
      };
      // A page kept in the back-forward cache must not hold its socket open:
      // the room would keep it paired while nobody can see it.
      const onPageHide = () => session.socket.close();
      const onPageShow = (event: PageTransitionEvent) => {
        if (event.persisted) {
          session.socket.reconnect();
        }
      };
      addEventListener("pagehide", onPageHide);
      addEventListener("pageshow", onPageShow);
      const sub = session.actor.subscribe(update);
      update();
      return () => {
        removeEventListener("pagehide", onPageHide);
        removeEventListener("pageshow", onPageShow);
        sub.unsubscribe();
        session.dispose();
        view = null;
      };
    },
  };
}

/** The demo session for this page; null until React has subscribed. One subscriber per call. */
export function useDemoSession(options: SessionOptions): DemoSessionView | null {
  const { uuid, base, formFactor, manifest, invitedBy, inviteId, theme } = options;
  const store = useMemo(
    () => sessionStore({ uuid, base, formFactor, manifest, invitedBy, inviteId, theme }),
    [uuid, base, formFactor, manifest, invitedBy, inviteId, theme],
  );
  return useSyncExternalStore(store.subscribe, store.getSnapshot);
}
