import { assign, emit, setup, stateIn } from "xstate";
import type { SnapshotFrom } from "xstate";

/**
 * Statechart for `/:uuid/demo`. See docs/intent/demo-shell.md.
 *
 * One instance runs on each device that has `/demo` open. It holds *modes*
 * only (where am I, is the frame minimized) plus the room's role assignment; what
 * each surface actually renders is derived by `deriveLayout()` from the
 * snapshot plus the app's role manifest.
 */

export type FormFactor = "desktop" | "phone";
export type PhoneRole = "participate" | "emcee";

export interface RoleMeta {
  /** Marks a stand-in screen (e.g. a debug view) rather than a real app screen. */
  demo?: boolean;
}

export interface ToolPane {
  id: string;
  label: string;
}

export interface RoleManifest {
  /** Demo name, shown as the front view when no custom `front` is set. */
  name: string;
  front?: RoleMeta;
  participate?: RoleMeta;
  emcee?: RoleMeta;
  toolPanes: Array<ToolPane>;
}

export interface DemoShellInput {
  formFactor: FormFactor;
  manifest: RoleManifest;
  /**
   * Form factor of the connection whose QR / share link brought us here,
   * read from the URL. Lets us skip the start screen while presence catches up.
   */
  invitedBy?: FormFactor;
  /** The theme this browser last saw for the session, shown until the room's arrives. */
  theme?: Theme;
}

/**
 * Which phone role the real phone holds. The room owns it, so every device
 * agrees and a returning phone resumes its last role.
 * normal: phone participates, frame shows emcee. swapped: the reverse.
 */
export type Assignment = "normal" | "swapped";

/** The session's colour scheme. The room owns it, so every device shows the same one. */
export type Theme = "light" | "dark";

export type DemoShellEvent =
  // presence, fed from the session websocket; one event per connection
  | { type: "peer.joined"; formFactor: FormFactor; connectionId: string }
  | { type: "peer.left"; formFactor: FormFactor; connectionId: string }
  /** This device's own socket closed; presence is unknown until the roster replays. */
  | { type: "self.disconnected" }
  /** The room's current assignment: sent on connect and whenever another device swaps. */
  | { type: "session.assigned"; assignment: Assignment }
  /** The room's current theme: sent on connect and whenever any device sets it. */
  | { type: "session.themed"; theme: Theme }
  // user intent
  /** Absolute, like a swap's assignment, so a repeated or crossed message can't flip it back. */
  | { type: "theme.chosen"; theme: Theme }
  | { type: "solo.chosen" }
  | { type: "frame.swapped" }
  | { type: "frame.minimized" }
  | { type: "frame.restored" }
  | { type: "qr.opened" }
  | { type: "qr.closed" }
  | { type: "panes.minimized" }
  | { type: "panes.restored" }
  | { type: "panes.tabSelected"; paneId: string };

export interface DemoShellContext {
  formFactor: FormFactor;
  manifest: RoleManifest;
  invitedBy: FormFactor | null;
  activePaneId: string | null;
  assignment: Assignment;
  theme: Theme;
  /** Live connection ids of the other form factor. Paired while non-empty. */
  counterparts: Array<string>;
}

/** Emitted for the socket layer to store in the room and forward to the other devices. */
export type DemoShellEmitted =
  | { type: "session.swapRequested"; assignment: Assignment }
  | { type: "session.themeRequested"; theme: Theme };

const other = (f: FormFactor): FormFactor => (f === "desktop" ? "phone" : "desktop");
const flip = (a: Assignment): Assignment => (a === "normal" ? "swapped" : "normal");

export const demoShellMachine = setup({
  // XState v5 types phantom values with `{} as T`; there is no value to narrow.
  /* oxlint-disable typescript/no-unsafe-type-assertion */
  types: {
    input: {} as DemoShellInput,
    context: {} as DemoShellContext,
    events: {} as DemoShellEvent,
    emitted: {} as DemoShellEmitted,
  },
  /* oxlint-enable typescript/no-unsafe-type-assertion */
  guards: {
    isDesktop: ({ context }) => context.formFactor === "desktop",
    wasInvited: ({ context }) => context.invitedBy !== null,
    /** Only the opposite form factor counts as "the other device". */
    peerIsCounterpart: ({ context, event }) =>
      (event.type === "peer.joined" || event.type === "peer.left") &&
      event.formFactor === other(context.formFactor),
    /** A counterpart left and no other counterpart connection is still live. */
    lastCounterpartLeft: ({ context, event }) =>
      event.type === "peer.left" &&
      event.formFactor === other(context.formFactor) &&
      context.counterparts.every((id) => id === event.connectionId),
    canSwap: ({ context }) => Boolean(context.manifest.participate && context.manifest.emcee),
  },
  actions: {
    addCounterpart: assign({
      counterparts: ({ context, event }) =>
        event.type === "peer.joined" && !context.counterparts.includes(event.connectionId)
          ? [...context.counterparts, event.connectionId]
          : context.counterparts,
    }),
    removeCounterpart: assign({
      counterparts: ({ context, event }) =>
        event.type === "peer.left"
          ? context.counterparts.filter((id) => id !== event.connectionId)
          : context.counterparts,
    }),
    clearCounterparts: assign({ counterparts: [] }),
    selectPane: assign({
      activePaneId: (_, params: { paneId: string }) => params.paneId,
    }),
    setAssignment: assign({
      assignment: (_, params: { assignment: Assignment }) => params.assignment,
    }),
    setTheme: assign({
      theme: (_, params: { theme: Theme }) => params.theme,
    }),
    requestTheme: emit((_, params: { theme: Theme }) => ({
      type: "session.themeRequested" as const,
      theme: params.theme,
    })),
    swap: assign({ assignment: ({ context }) => flip(context.assignment) }),
    requestSwap: emit(({ context }) => ({
      type: "session.swapRequested" as const,
      assignment: context.assignment,
    })),
  },
  delays: {
    /**
     * How long to wait for the inviting device to show up in presence.
     * A real Android phone took 0.3–8.1 s from scan to open socket.
     */
    joinTimeout: 10_000,
  },
}).createMachine({
  id: "demo",
  context: ({ input }) => ({
    formFactor: input.formFactor,
    manifest: input.manifest,
    invitedBy: input.invitedBy ?? null,
    activePaneId: input.manifest.toolPanes[0]?.id ?? null,
    assignment: "normal",
    theme: input.theme ?? "light",
    counterparts: [],
  }),
  initial: "boot",
  on: {
    "panes.tabSelected": {
      actions: [{ type: "selectPane", params: ({ event }) => ({ paneId: event.paneId }) }],
    },
    "session.assigned": {
      actions: [
        { type: "setAssignment", params: ({ event }) => ({ assignment: event.assignment }) },
      ],
    },
    "session.themed": {
      actions: [{ type: "setTheme", params: ({ event }) => ({ theme: event.theme }) }],
    },
    /** Shown at once; the room stores it and sends it to every device, this one included. */
    "theme.chosen": {
      actions: [
        { type: "setTheme", params: ({ event }) => ({ theme: event.theme }) },
        { type: "requestTheme", params: ({ event }) => ({ theme: event.theme }) },
      ],
    },
  },
  states: {
    boot: {
      always: [{ guard: "isDesktop", target: "desktop" }, { target: "phone" }],
    },

    desktop: {
      initial: "entry",
      states: {
        entry: {
          always: [{ guard: "wasInvited", target: "joining" }, { target: "awaitingPhone" }],
        },
        /** Opened from a phone's share link; waiting for presence to confirm it. */
        joining: {
          tags: ["connecting"],
          after: { joinTimeout: { target: "awaitingPhone" } },
          on: { "peer.joined": pairWith() },
        },
        /** Full-screen QR + "I can't use a phone right now". */
        awaitingPhone: {
          on: {
            "peer.joined": pairWith(),
            "solo.chosen": { target: "session.link.solo" },
          },
        },
        /** Front view + one floating phone frame + tool panes. */
        session: {
          type: "parallel",
          on: {
            /** Absolute and stored by the room, paired or not, so a returning phone resumes the same roles. */
            "frame.swapped": { guard: "canSwap", actions: ["swap", "requestSwap"] },
          },
          states: {
            link: linkRegion(),
            frame: {
              initial: "shown",
              states: {
                shown: { on: { "frame.minimized": { target: "minimized" } } },
                minimized: { on: { "frame.restored": { target: "shown" } } },
              },
            },
            /** QR popover from the frame's button group (enabled only when solo). */
            qr: {
              initial: "closed",
              states: {
                closed: {
                  on: {
                    "qr.opened": {
                      guard: stateIn("#demo.desktop.session.link.solo"),
                      target: "open",
                    },
                  },
                },
                open: {
                  on: {
                    "qr.closed": { target: "closed" },
                    "peer.joined": { guard: "peerIsCounterpart", target: "closed" },
                  },
                },
              },
            },
            panes: panesRegion(),
          },
        },
      },
    },

    phone: {
      initial: "entry",
      states: {
        entry: {
          always: [{ guard: "wasInvited", target: "joining" }, { target: "awaitingDesktop" }],
        },
        /** Scanned a desktop's QR; waiting for presence to confirm it. */
        joining: {
          tags: ["connecting"],
          after: { joinTimeout: { target: "awaitingDesktop" } },
          on: { "peer.joined": pairWith() },
        },
        /** "Desktop is better" + Web Share + "I can't use a desktop right now". */
        awaitingDesktop: {
          on: {
            "peer.joined": pairWith(),
            "solo.chosen": { target: "session.link.solo" },
          },
        },
        session: {
          type: "parallel",
          states: {
            /**
             * solo: emcee view with embedded front/participate and tool panes,
             * also where a paired phone lands when it loses the desktop.
             * paired: shows whichever phone role the assignment gives us.
             */
            link: linkRegion(),
            panes: panesRegion(),
          },
        },
      },
    },
  },
});

function pairWith() {
  return {
    guard: "peerIsCounterpart" as const,
    target: "session.link.paired" as const,
    actions: ["addCounterpart" as const],
  };
}

/** Paired while any counterpart connection is live, so a late close from a replaced connection can't unpair. */
function linkRegion() {
  return {
    initial: "solo" as const,
    states: {
      solo: {
        on: {
          "peer.joined": {
            guard: "peerIsCounterpart" as const,
            target: "paired" as const,
            actions: ["addCounterpart" as const],
          },
          "peer.left": { actions: ["removeCounterpart" as const] },
        },
      },
      paired: {
        on: {
          "peer.joined": {
            guard: "peerIsCounterpart" as const,
            actions: ["addCounterpart" as const],
          },
          "peer.left": [
            {
              guard: "lastCounterpartLeft" as const,
              target: "solo" as const,
              actions: ["removeCounterpart" as const],
            },
            { actions: ["removeCounterpart" as const] },
          ],
          "self.disconnected": {
            target: "solo" as const,
            actions: ["clearCounterparts" as const],
          },
        },
      },
    },
  };
}

function panesRegion() {
  return {
    initial: "open" as const,
    states: {
      open: { on: { "panes.minimized": { target: "minimized" as const } } },
      minimized: { on: { "panes.restored": { target: "open" as const } } },
    },
  };
}

export type DemoShellSnapshot = SnapshotFrom<typeof demoShellMachine>;

// ---------------------------------------------------------------------------
// Derived layout: what each surface renders. Pure; no extra state.
// ---------------------------------------------------------------------------

export type Screen =
  | { kind: "connecting" }
  // desktop: full-screen QR
  | { kind: "qrInvite" }
  // phone: "desktop is better" + Web Share
  | { kind: "shareInvite" }
  | {
      kind: "stage";
      front: { custom: boolean; demo: boolean; name: string };
      /** null when there is no phone role left to put in a frame. */
      frame: { role: PhoneRole; demo: boolean; minimized: boolean } | null;
      controls: { swap: boolean; qr: "disabled" | "closed" | "open" };
      panes: PanesLayout;
    }
  | {
      kind: "phoneRole";
      role: PhoneRole;
      demo: boolean;
      /** Phone solo hosts the panes inside the emcee view. */
      panes: PanesLayout;
    };

export type PanesLayout = {
  minimized: boolean;
  activePaneId: string | null;
  panes: Array<ToolPane>;
} | null;

function availableRoles(m: RoleManifest): Array<PhoneRole> {
  return (["participate", "emcee"] as const).filter((r) => m[r]);
}

export interface RoleAssignment {
  phone: PhoneRole | null;
  frame: PhoneRole | null;
}

/** In `normal`, the phone gets participate and the frame gets emcee. */
function assignRoles(m: RoleManifest, swapped: boolean, paired: boolean): RoleAssignment {
  const roles = availableRoles(m);
  if (roles.length === 0) {
    return { phone: null, frame: null };
  }
  if (roles.length === 1) {
    // Single phone role: the real phone takes it when present, else the frame.
    return paired ? { phone: roles[0], frame: null } : { phone: null, frame: roles[0] };
  }
  return swapped
    ? { phone: "emcee", frame: "participate" }
    : { phone: "participate", frame: "emcee" };
}

function panesLayout(snapshot: DemoShellSnapshot): PanesLayout {
  const { manifest, activePaneId } = snapshot.context;
  if (manifest.toolPanes.length === 0) {
    return null;
  }
  const minimized =
    snapshot.matches({ desktop: { session: { panes: "minimized" } } }) ||
    snapshot.matches({ phone: { session: { panes: "minimized" } } });
  return { minimized, activePaneId, panes: manifest.toolPanes };
}

export function deriveLayout(snapshot: DemoShellSnapshot): Screen {
  if (snapshot.hasTag("connecting")) {
    return { kind: "connecting" };
  }
  if (snapshot.matches({ desktop: "awaitingPhone" })) {
    return { kind: "qrInvite" };
  }
  if (snapshot.matches({ phone: "awaitingDesktop" })) {
    return { kind: "shareInvite" };
  }

  return snapshot.matches({ desktop: "session" }) ? stageLayout(snapshot) : phoneLayout(snapshot);
}

/** The desktop's screen once a session is under way: the front, the phone's frame and the controls. */
function stageLayout(snapshot: DemoShellSnapshot): Screen {
  const { manifest } = snapshot.context;
  const paired = snapshot.matches({ desktop: { session: { link: "paired" } } });
  const swapped = snapshot.context.assignment === "swapped";
  const { frame } = assignRoles(manifest, swapped, paired);
  return {
    kind: "stage",
    front: {
      custom: Boolean(manifest.front),
      demo: Boolean(manifest.front?.demo),
      name: manifest.name,
    },
    frame: frame && {
      role: frame,
      demo: Boolean(manifest[frame]?.demo),
      minimized: snapshot.matches({ desktop: { session: { frame: "minimized" } } }),
    },
    controls: {
      swap: availableRoles(manifest).length === 2,
      qr: paired
        ? "disabled"
        : snapshot.matches({ desktop: { session: { qr: "open" } } })
          ? "open"
          : "closed",
    },
    panes: panesLayout(snapshot),
  };
}

/** The phone's screen once a session is under way: its role, and the panes until a desktop pairs. */
function phoneLayout(snapshot: DemoShellSnapshot): Screen {
  const { manifest } = snapshot.context;
  const paired = snapshot.matches({ phone: { session: { link: "paired" } } });
  if (!paired) {
    // Emcee view embeds front/participate; fall back if the app has no emcee.
    const role: PhoneRole = manifest.emcee ? "emcee" : "participate";
    return {
      kind: "phoneRole",
      role,
      demo: Boolean(manifest[role]?.demo),
      panes: panesLayout(snapshot),
    };
  }
  const swapped = snapshot.context.assignment === "swapped";
  const role = assignRoles(manifest, swapped, true).phone ?? "participate";
  return { kind: "phoneRole", role, demo: Boolean(manifest[role]?.demo), panes: null };
}
