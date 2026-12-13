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
  /**
   * On desktop, the phone frame lays its screen out at a real phone's width and zooms it to fit, so
   * it looks like a phone held at arm's length rather than a narrow window. Off, it shows the views
   * at full size. Drawers in the frame then trail the pointer as they're swiped (at about 0.65x).
   */
  phoneZoom?: boolean;
}
