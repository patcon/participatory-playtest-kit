import type { ComponentType } from "react";
import type { RoleManifest, RoleMeta, ToolPane } from "../machine.ts";

/** A role view or tool pane. It gets the session uuid and nothing from the shell. */
export type DemoView = ComponentType<{ uuid: string }>;

export interface DemoRole extends RoleMeta {
  view: DemoView;
}

/**
 * The app's roles and tool panes with the views that render them. A role with
 * no view can't be declared, and the machine reads this as its `RoleManifest`.
 */
export interface DemoManifest extends RoleManifest {
  front?: DemoRole;
  participate?: DemoRole;
  emcee?: DemoRole;
  toolPanes: Array<ToolPane & { view: DemoView }>;
  /** The demo's reset, usually a `ResetDemoButton`: the shell floats it beside the tool panes. */
  reset?: DemoView;
  /** Rendered beside the shell on `/:uuid/demo` only, such as toasts the demo shows over every screen. */
  overlay?: DemoView;
}
