import type { Edge, Node, Viewport } from '@xyflow/react'
import type { CaseAnalysisDraft, SafetyPrinciple } from './analysis'

export type DesignBlockType =
  | 'start'
  | 'action'
  | 'decision'
  | 'repeat'
  | 'help'
  | 'support'
  | 'end'

export type DecisionBranch = 'yes' | 'no' | 'uncertain'
export type RepeatBranch = 'repeat' | 'exit'

export interface DesignNodeData {
  [key: string]: unknown
  blockType: DesignBlockType
  content: string
  sourceConditionId?: string
  safetyGate?: boolean
  repeatCondition?: string
  repeatExitCondition?: string
  reasoning?: string
  maxRepeat?: 1 | 2 | 3
}

export type DesignFlowNode = Node<DesignNodeData, 'designBlock'>
export type DesignFlowEdge = Edge

export interface AlgorithmSnapshot {
  id: string
  algorithmId: string
  caseId: string
  version: number
  nodes: DesignFlowNode[]
  edges: DesignFlowEdge[]
  createdAt: string
}

export type AlgorithmRunStatus =
  | 'ready'
  | 'running'
  | 'paused'
  | 'completed'
  | 'stopped'

export interface AlgorithmExecutionState {
  runId: string
  algorithmId: string
  caseId: string
  version: number
  activeNodeId: string | null
  visitedNodeIds: string[]
  repeatCounts: Record<string, number>
  status: AlgorithmRunStatus
  safePauseReason: string | null
  startedAt: string
  updatedAt: string
}

export interface AlgorithmDesignDocument {
  schemaVersion: 1
  caseId: string
  caseTitle: string
  algorithmId: string
  version: number
  nodes: DesignFlowNode[]
  edges: DesignFlowEdge[]
  snapshots: AlgorithmSnapshot[]
  viewport: Viewport | null
  executionState: AlgorithmExecutionState | null
  createdAt: string
  updatedAt: string
}

export interface DesignRouteState {
  caseId?: string
  caseTitle?: string
  forkFromVersion?: number
  analysis?: CaseAnalysisDraft
  safetyPrinciples?: SafetyPrinciple[]
}

export interface LabRouteState {
  caseId: string
  caseTitle: string
  snapshot: AlgorithmSnapshot
}

export interface AlgorithmCheck {
  id: string
  severity: 'error' | 'warning' | 'success'
  title: string
  message: string
  nodeId?: string
}

export interface AlgorithmValidationResult {
  checks: AlgorithmCheck[]
  canRun: boolean
  counts: {
    nodes: number
    edges: number
    decisions: number
  }
}
