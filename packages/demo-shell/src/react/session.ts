import { useMemo, useSyncExternalStore } from "react";
import { connectDemoSession } from "../client.ts";
import type { DemoShellEvent, DemoShellSnapshot, FormFactor, RoleManifest } from "../machine.ts";

export interface SessionOptions {
  uuid: string;
  formFactor: FormFactor;
  manifest: RoleManifest;
  invitedBy?: FormFactor;
  inviteId?: string;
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
      const sub = session.actor.subscribe(update);
      update();
      return () => {
        sub.unsubscribe();
        session.dispose();
        view = null;
      };
    },
  };
}

/** The demo session for this page; null until React has subscribed. One subscriber per call. */
export function useDemoSession(options: SessionOptions): DemoSessionView | null {
  const { uuid, formFactor, manifest, invitedBy, inviteId } = options;
  const store = useMemo(
    () => sessionStore({ uuid, formFactor, manifest, invitedBy, inviteId }),
    [uuid, formFactor, manifest, invitedBy, inviteId],
  );
  return useSyncExternalStore(store.subscribe, store.getSnapshot);
}
