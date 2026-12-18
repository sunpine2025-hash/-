import { createContext } from 'react'

export interface DesignNodeEditorContextValue {
  focusNodeForEditing: (nodeId: string) => void
  highlightedNodeId: string | null
}

export const DesignNodeEditorContext =
  createContext<DesignNodeEditorContextValue | null>(null)
