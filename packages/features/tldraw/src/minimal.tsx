import {
  DefaultQuickActions,
  DefaultStylePanel,
  DefaultToolbar,
  DrawToolbarItem,
  EraserToolbarItem,
  StylePanelColorPicker,
  StylePanelSection,
  StylePanelSizePicker,
  UndoRedoGroup,
  react,
} from "tldraw";
import type { Editor, TLComponents, TLUiOverrides, TLUiStylePanelProps } from "tldraw";
import { isOn } from "./settings.ts";

function Toolbar() {
  return (
    <DefaultToolbar>
      <DrawToolbarItem />
      <EraserToolbarItem />
    </DefaultToolbar>
  );
}

function QuickActions() {
  return (
    <DefaultQuickActions>
      <UndoRedoGroup />
    </DefaultQuickActions>
  );
}

function StylePanel(props: TLUiStylePanelProps) {
  return (
    <DefaultStylePanel {...props}>
      <StylePanelSection>
        <StylePanelColorPicker />
        <StylePanelSizePicker />
      </StylePanelSection>
    </DefaultStylePanel>
  );
}

/** What participants get with minimal tools on; the emcee keeps the rest. Only what drawing by hand needs: a pencil, an eraser, colour, size, undo and redo. */
export const MINIMAL: TLComponents = {
  ActionsMenu: null,
  ContextMenu: null,
  HelpMenu: null,
  MainMenu: null,
  NavigationPanel: null,
  QuickActions,
  StylePanel,
  Toolbar,
};

/** Leaves the keyboard's shortcuts for the hidden tools out too. */
export const MINIMAL_TOOLS: TLUiOverrides = {
  tools: (_editor, { draw, eraser }) => ({ draw, eraser }),
};

/** Puts someone holding a tool that minimal tools hide back on the pencil. Returns how to stop. */
export function keepToMinimalTools(editor: Editor): () => void {
  return react("keep to minimal tools", () => {
    if (isOn(editor.store, "minimalTools") && !editor.isInAny("draw", "eraser")) {
      editor.setCurrentTool("draw");
    }
  });
}
