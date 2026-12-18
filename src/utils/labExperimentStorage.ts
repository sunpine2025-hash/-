import type { CaseStudy } from '../types/case'
import type {
  LabChatMessage,
  LabExperimentRecord,
  LabExperimentStatus,
  LabMode,
} from '../types/lab'
import type { AlgorithmExecutionState, AlgorithmSnapshot } from '../types/design'
import { createDesignId } from './algorithmDesignStorage'
import { createAlgorithmExecutionState } from './algorithmRuntime'
import { scopedStorageKey } from './demoMode'

const storagePrefix = 're-talk:lab-experiments:v1:'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isExecutionState(value: unknown): value is AlgorithmExecutionState {
  return (
    isRecord(value) &&
    typeof value.runId === 'string' &&
    typeof value.algorithmId === 'string' &&
    typeof value.caseId === 'string' &&
    typeof value.version === 'number' &&
    (value.activeNodeId === null || typeof value.activeNodeId === 'string') &&
    Array.isArray(value.visitedNodeIds) &&
    value.visitedNodeIds.every((id) => typeof id === 'string') &&
    isRecord(value.repeatCounts) &&
    typeof value.startedAt === 'string' &&
    typeof value.updatedAt === 'string' &&
    ['ready', 'running', 'paused', 'completed', 'stopped'].includes(
      String(value.status),
    ) &&
    (value.safePauseReason === null || typeof value.safePauseReason === 'string')
  )
}

function isChatMessage(value: unknown): value is LabChatMessage {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    ['character', 'student', 'action', 'system'].includes(String(value.kind)) &&
    ['scenario', 'ollama', 'fallback', 'action', 'system'].includes(
      String(value.source),
    ) &&
    typeof value.sender === 'string' &&
    typeof value.content === 'string' &&
    typeof value.createdAt === 'string'
  )
}

function isExperimentStatus(value: unknown): value is LabExperimentStatus {
  return ['running', 'paused', 'completed', 'stopped'].includes(String(value))
}

function isSelectedBranch(value: unknown) {
  return (
    isRecord(value) &&
    typeof value.nodeId === 'string' &&
    ['yes', 'no', 'uncertain', 'repeat', 'exit'].includes(String(value.branch)) &&
    typeof value.createdAt === 'string'
  )
}

function isStudentAction(value: unknown) {
  return (
    isRecord(value) &&
    (value.nodeId === null || typeof value.nodeId === 'string') &&
    ['message', 'observe', 'support', 'help', 'stop'].includes(String(value.action)) &&
    typeof value.content === 'string' &&
    typeof value.createdAt === 'string' &&
    typeof value.isPrivate === 'boolean'
  )
}

function isLabExperiment(value: unknown): value is LabExperimentRecord {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.caseId === 'string' &&
    typeof value.algorithmId === 'string' &&
    typeof value.version === 'number' &&
    (value.mode === 'validation' || value.mode === 'free') &&
    typeof value.localAiUsed === 'boolean' &&
    isExperimentStatus(value.status) &&
    typeof value.startedAt === 'string' &&
    (value.endedAt === null || typeof value.endedAt === 'string') &&
    isExecutionState(value.executionState) &&
    Array.isArray(value.selectedBranches) &&
    value.selectedBranches.every(isSelectedBranch) &&
    Array.isArray(value.traversedEdgeIds) &&
    value.traversedEdgeIds.every((id) => typeof id === 'string') &&
    Array.isArray(value.actions) &&
    value.actions.every(isStudentAction) &&
    Array.isArray(value.messages) &&
    value.messages.every(isChatMessage) &&
    (value.errorNodeId === null || typeof value.errorNodeId === 'string') &&
    (value.errorType === null || typeof value.errorType === 'string') &&
    (value.endReason === null || typeof value.endReason === 'string') &&
    typeof value.safetyStopped === 'boolean' &&
    typeof value.updatedAt === 'string'
  )
}

function readCaseExperiments(caseId: string): LabExperimentRecord[] {
  const saved = window.localStorage.getItem(scopedStorageKey(`${storagePrefix}${caseId}`))
  if (!saved) return []
  const parsed: unknown = JSON.parse(saved)
  if (!Array.isArray(parsed)) return []
  return parsed.filter(isLabExperiment).filter((record) => record.caseId === caseId)
}

export function loadLabExperiments(
  caseId: string,
  algorithmId: string,
  version: number,
): { records: LabExperimentRecord[]; error: string | null } {
  try {
    return {
      records: readCaseExperiments(caseId)
        .filter((record) => record.algorithmId === algorithmId && record.version === version)
        .sort((left, right) => right.startedAt.localeCompare(left.startedAt)),
      error: null,
    }
  } catch {
    return {
      records: [],
      error: '실험 기록을 불러오지 못했어요. 브라우저 저장 공간을 확인해 주세요.',
    }
  }
}

export function loadAllLabExperiments(
  caseId: string,
  algorithmId?: string,
): { records: LabExperimentRecord[]; error: string | null } {
  try {
    return {
      records: readCaseExperiments(caseId)
        .filter((record) => !algorithmId || record.algorithmId === algorithmId)
        .sort((left, right) => right.startedAt.localeCompare(left.startedAt)),
      error: null,
    }
  } catch {
    return {
      records: [],
      error: '실험 기록을 불러오지 못했어요. 브라우저 저장 공간을 확인해 주세요.',
    }
  }
}

export function saveLabExperiment(
  experiment: LabExperimentRecord,
): string | null {
  try {
    const existing = readCaseExperiments(experiment.caseId)
    const next = [
      experiment,
      ...existing.filter((record) => record.id !== experiment.id),
    ]
    window.localStorage.setItem(
      scopedStorageKey(`${storagePrefix}${experiment.caseId}`),
      JSON.stringify(next),
    )
    return null
  } catch {
    return '실험 기록을 저장하지 못했어요. 브라우저 저장 공간을 확인해 주세요.'
  }
}

export function stopOpenLabExperiments(
  caseId: string,
  algorithmId: string,
): string | null {
  try {
    const records = readCaseExperiments(caseId)
    const now = new Date().toISOString()
    const content = '새 실험을 시작해 이전 실험을 종료했어요.'
    const updated = records.map((record) => {
      if (
        record.algorithmId !== algorithmId ||
        !isReusableExperimentStatus(record.status) ||
        record.endedAt !== null
      ) {
        return record
      }

      return {
        ...record,
        status: 'stopped' as const,
        endedAt: now,
        endReason: 'user-stop' as const,
        executionState: {
          ...record.executionState,
          status: 'stopped' as const,
          safePauseReason: content,
          updatedAt: now,
        },
        actions: [
          ...record.actions,
          {
            nodeId: record.executionState.activeNodeId,
            action: 'stop' as const,
            content,
            createdAt: now,
            isPrivate: true,
          },
        ],
        messages: [
          ...record.messages,
          {
            id: createDesignId('lab-message'),
            kind: 'system' as const,
            source: 'system' as const,
            sender: '시스템',
            content,
            createdAt: now,
            isPrivate: true,
          },
        ],
        updatedAt: now,
      }
    })

    if (updated.some((record, index) => record !== records[index])) {
      window.localStorage.setItem(
        scopedStorageKey(`${storagePrefix}${caseId}`),
        JSON.stringify(updated),
      )
    }
    return null
  } catch {
    return '이전 실험을 저장하지 못해 새 실험을 시작할 수 없어요.'
  }
}

export function clearLabExperiments(
  caseId: string,
  algorithmId: string,
): string | null {
  try {
    const remaining = readCaseExperiments(caseId).filter(
      (record) => record.algorithmId !== algorithmId,
    )
    const key = scopedStorageKey(`${storagePrefix}${caseId}`)
    if (remaining.length) {
      window.localStorage.setItem(key, JSON.stringify(remaining))
    } else {
      window.localStorage.removeItem(key)
    }
    return null
  } catch {
    return '실험 기록을 초기화하지 못했어요. 브라우저 저장 공간을 확인해 주세요.'
  }
}

export function getCompletedLabCaseIds(): Set<string> {
  const completed = new Set<string>()
  try {
    for (let index = 0; index < window.localStorage.length; index += 1) {
      const key = window.localStorage.key(index)
      const activePrefix = scopedStorageKey(storagePrefix)
      if (!key?.startsWith(activePrefix)) continue
      const caseId = key.slice(activePrefix.length)
      for (const experiment of readCaseExperiments(caseId)) {
        if (experiment.status === 'completed' && experiment.endReason === 'completed') {
          completed.add(experiment.caseId)
        }
      }
    }
  } catch {
    return completed
  }
  return completed
}

export function createLabExperiment(
  caseItem: Pick<CaseStudy, 'id'>,
  snapshot: AlgorithmSnapshot,
  mode: LabMode,
  messages: LabChatMessage[],
): LabExperimentRecord {
  const now = new Date().toISOString()
  const executionState = createAlgorithmExecutionState(snapshot)

  return {
    id: createDesignId(`experiment-${caseItem.id}-v${snapshot.version}`),
    caseId: caseItem.id,
    algorithmId: snapshot.algorithmId,
    version: snapshot.version,
    mode,
    localAiUsed: false,
    status: 'running',
    startedAt: now,
    endedAt: null,
    executionState,
    selectedBranches: [],
    traversedEdgeIds: [],
    actions: [],
    messages,
    errorNodeId: null,
    errorType: null,
    endReason: null,
    safetyStopped: false,
    updatedAt: now,
  }
}

export function createResumedExperiment(
  experiment: LabExperimentRecord,
): LabExperimentRecord {
  return {
    ...experiment,
    executionState: {
      ...experiment.executionState,
      status: experiment.executionState.activeNodeId ? 'running' : 'paused',
      safePauseReason: null,
      updatedAt: new Date().toISOString(),
    },
    status: 'running',
    errorNodeId: null,
    errorType: null,
    updatedAt: new Date().toISOString(),
  }
}

export function createExecutionStateFromSnapshot(
  snapshot: Parameters<typeof createAlgorithmExecutionState>[0],
) {
  return createAlgorithmExecutionState(snapshot)
}

export function isReusableExperimentStatus(status: LabExperimentStatus) {
  return status === 'running' || status === 'paused'
}
