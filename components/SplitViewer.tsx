"use client";

import { Panel, PanelGroup, PanelResizeHandle } from "react-resizable-panels";

import { LogPane } from "./LogPane";

/**
 * Vertical 2-pane split: pane A on top, pane B on the bottom, draggable
 * horizontal divider between them.  Size persists via the `autoSaveId`
 * prop on PanelGroup — react-resizable-panels writes to localStorage on
 * its own under that key.
 */
export function SplitViewer() {
  return (
    <PanelGroup
      direction="vertical"
      autoSaveId="log-visualizer-split"
      className="flex-1"
    >
      <Panel defaultSize={50} minSize={15}>
        <LogPane paneId="A" splitVisible />
      </Panel>
      <PanelResizeHandle className="h-1.5 w-full cursor-row-resize" />
      <Panel defaultSize={50} minSize={15}>
        <LogPane paneId="B" splitVisible />
      </Panel>
    </PanelGroup>
  );
}
