import { and, assign, emit, setup, stateIn } from "xstate";
import type { SnapshotFrom } from "xstate";

/**
 * Statechart for `/:uuid/demo`. See docs/intent/demo-shell.md.
 *
 * One instance runs on each device that has `/demo` open. It holds *modes*
 * only (where am I, is the frame minimized, are the roles swapped); what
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
}

export type DemoShellEvent =
  // presence, fed from the session websocket
  | { type: "peer.joined"; formFactor: FormFactor }
  | { type: "peer.left"; formFactor: FormFactor }
  | { type: "peer.swapped" }
  // user intent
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
}

/** Emitted for the socket layer to forward to the paired device. */
export type DemoShellEmitted = { type: "session.swapRequested" };

const other = (f: FormFactor): FormFactor => (f === "desktop" ? "phone" : "desktop");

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
    canSwap: ({ context }) => Boolean(context.manifest.participate && context.manifest.emcee),
    isPaired: stateIn("#demo.desktop.session.link.paired"),
  },
  actions: {
    selectPane: assign({
      activePaneId: (_, params: { paneId: string }) => params.paneId,
    }),
    requestPeerSwap: emit({ type: "session.swapRequested" } as const),
  },
  delays: {
    /** How long to wait for the inviting device to show up in presence. */
    joinTimeout: 5000,
  },
}).createMachine({
  id: "demo",
  context: ({ input }) => ({
    formFactor: input.formFactor,
    manifest: input.manifest,
    invitedBy: input.invitedBy ?? null,
    activePaneId: input.manifest.toolPanes[0]?.id ?? null,
  }),
  initial: "boot",
  on: {
    "panes.tabSelected": {
      actions: [{ type: "selectPane", params: ({ event }) => ({ paneId: event.paneId }) }],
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
          on: {
            "peer.joined": { guard: "peerIsCounterpart", target: "session.link.paired" },
          },
        },
        /** Full-screen QR + "I can't use a phone right now". */
        awaitingPhone: {
          on: {
            "peer.joined": { guard: "peerIsCounterpart", target: "session.link.paired" },
            "solo.chosen": { target: "session.link.solo" },
          },
        },
        /** Front view + one floating phone frame + tool panes. */
        session: {
          type: "parallel",
          states: {
            link: {
              initial: "solo",
              states: {
                solo: {
                  on: {
                    "peer.joined": { guard: "peerIsCounterpart", target: "paired" },
                  },
                },
                paired: {
                  on: {
                    "peer.left": { guard: "peerIsCounterpart", target: "solo" },
                  },
                },
              },
            },
            /**
             * normal: frame shows emcee, real phone (if any) shows participate.
             * swapped: the reverse. A newly joined phone always starts as
             * participate, so pairing resets to normal.
             */
            assignment: {
              initial: "normal",
              on: {
                "peer.joined": { guard: "peerIsCounterpart", target: ".normal" },
              },
              states: {
                normal: { on: { "frame.swapped": swapTo("swapped") } },
                swapped: { on: { "frame.swapped": swapTo("normal") } },
              },
            },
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
          on: {
            "peer.joined": { guard: "peerIsCounterpart", target: "session.link.paired" },
          },
        },
        /** "Desktop is better" + Web Share + "I can't use a desktop right now". */
        awaitingDesktop: {
          on: {
            "peer.joined": { guard: "peerIsCounterpart", target: "session.link.paired" },
            "solo.chosen": { target: "session.link.solo" },
          },
        },
        session: {
          type: "parallel",
          states: {
            link: {
              initial: "solo",
              states: {
                /** Emcee view with embedded front/participate and tool panes. */
                solo: {
                  on: {
                    "peer.joined": { guard: "peerIsCounterpart", target: "paired" },
                  },
                },
                /** Shows whichever phone role the assignment gives us. */
                paired: {
                  on: {
                    "peer.left": { guard: "peerIsCounterpart", target: "solo" },
                  },
                },
              },
            },
            assignment: {
              initial: "normal",
              states: {
                normal: { on: { "peer.swapped": { target: "swapped" } } },
                swapped: { on: { "peer.swapped": { target: "normal" } } },
              },
            },
            panes: panesRegion(),
          },
        },
      },
    },
  },
});

/** Swap is local when solo; when paired it also asks the phone to flip. */
function swapTo(target: "normal" | "swapped") {
  return [
    {
      guard: and(["canSwap", "isPaired"]),
      target,
      actions: ["requestPeerSwap" as const],
    },
    { guard: "canSwap" as const, target },
  ];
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
  | { kind: "qrInvite" } // desktop: full-screen QR
  | { kind: "shareInvite" } // phone: "desktop is better" + Web Share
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
  const { manifest } = snapshot.context;

  if (snapshot.hasTag("connecting")) {
    return { kind: "connecting" };
  }
  if (snapshot.matches({ desktop: "awaitingPhone" })) {
    return { kind: "qrInvite" };
  }
  if (snapshot.matches({ phone: "awaitingDesktop" })) {
    return { kind: "shareInvite" };
  }

  if (snapshot.matches({ desktop: "session" })) {
    const paired = snapshot.matches({ desktop: { session: { link: "paired" } } });
    const swapped = snapshot.matches({ desktop: { session: { assignment: "swapped" } } });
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

  // phone session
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
  const swapped = snapshot.matches({ phone: { session: { assignment: "swapped" } } });
  const role = assignRoles(manifest, swapped, true).phone ?? "participate";
  return { kind: "phoneRole", role, demo: Boolean(manifest[role]?.demo), panes: null };
}
