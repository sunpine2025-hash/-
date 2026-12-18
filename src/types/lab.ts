import type { AvatarVariant } from './case'
import type {
  AlgorithmExecutionState,
  DecisionBranch,
  RepeatBranch,
} from './design'

export type LabMode = 'validation' | 'free'
export type LabConnectionStatus = 'checking' | 'connected' | 'failed'
export type LabMessageKind = 'character' | 'student' | 'action' | 'system'
export type LabMessageSource = 'scenario' | 'ollama' | 'fallback' | 'action' | 'system'
export type LabExperimentStatus =
  | 'running'
  | 'paused'
  | 'completed'
  | 'stopped'
export type LabErrorType = 'missing-path' | 'safety-route' | 'timeout' | 'ollama' | null
export type LabEndReason =
  | 'completed'
  | 'safety-stop'
  | 'user-stop'
  | 'missing-path'
  | null

export interface LabChatMessage {
  id: string
  kind: LabMessageKind
  source: LabMessageSource
  sender: string
  avatar?: AvatarVariant
  content: string
  createdAt: string
  displayTime?: string
  isPrivate?: boolean
}

export interface LabSelectedBranch {
  nodeId: string
  branch: DecisionBranch | RepeatBranch
  createdAt: string
}

export interface LabStudentAction {
  nodeId: string | null
  action: 'message' | 'observe' | 'support' | 'help' | 'stop'
  content: string
  createdAt: string
  isPrivate: boolean
}

export interface LabExperimentRecord {
  id: string
  caseId: string
  algorithmId: string
  version: number
  mode: LabMode
  localAiUsed: boolean
  status: LabExperimentStatus
  startedAt: string
  endedAt: string | null
  executionState: AlgorithmExecutionState
  selectedBranches: LabSelectedBranch[]
  traversedEdgeIds: string[]
  actions: LabStudentAction[]
  messages: LabChatMessage[]
  errorNodeId: string | null
  errorType: LabErrorType
  endReason: LabEndReason
  safetyStopped: boolean
  updatedAt: string
}
