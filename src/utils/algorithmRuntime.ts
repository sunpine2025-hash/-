import type {
  AlgorithmExecutionState,
  AlgorithmSnapshot,
  DecisionBranch,
  DesignFlowNode,
  RepeatBranch,
} from '../types/design'
import { createDesignId } from './algorithmDesignStorage'

function getNextHandle(
  node: DesignFlowNode,
  branch: DecisionBranch | RepeatBranch | undefined,
  repeatCounts: Record<string, number>,
) {
  if (node.data.blockType === 'decision') return branch ?? null
  if (node.data.blockType !== 'repeat') return 'out'
  if (!branch) return null

  if (branch === 'repeat') {
    const currentCount = repeatCounts[node.id] ?? 0
    const maxRepeat = node.data.maxRepeat ?? 1
    return currentCount >= maxRepeat ? 'exit' : 'repeat'
  }
  return branch
}

export function getAlgorithmNextEdge(
  snapshot: AlgorithmSnapshot,
  nodeId: string,
  branch?: DecisionBranch | RepeatBranch,
  repeatCounts: Record<string, number> = {},
) {
  const current = snapshot.nodes.find((node) => node.id === nodeId)
  if (!current || current.data.blockType === 'end') return null
  const nextHandle = getNextHandle(current, branch, repeatCounts)
  if (!nextHandle) return null
  return snapshot.edges.find(
    (edge) =>
      edge.source === current.id &&
      (edge.sourceHandle ?? 'out') === nextHandle,
  ) ?? null
}

export function createAlgorithmExecutionState(
  snapshot: AlgorithmSnapshot,
): AlgorithmExecutionState {
  const start = snapshot.nodes.find((node) => node.data.blockType === 'start')
  const now = new Date().toISOString()
  return {
    runId: createDesignId('run'),
    algorithmId: snapshot.algorithmId,
    caseId: snapshot.caseId,
    version: snapshot.version,
    activeNodeId: start?.id ?? null,
    visitedNodeIds: [],
    repeatCounts: {},
    status: start ? 'ready' : 'paused',
    safePauseReason: start ? null : '시작 블록이 없어 안전하게 일시 중단했어요.',
    startedAt: now,
    updatedAt: now,
  }
}

export function advanceAlgorithmExecution(
  state: AlgorithmExecutionState,
  snapshot: AlgorithmSnapshot,
  branch?: DecisionBranch | RepeatBranch,
): AlgorithmExecutionState {
  const current = snapshot.nodes.find((node) => node.id === state.activeNodeId)
  if (!current) {
    return {
      ...state,
      activeNodeId: null,
      status: 'paused',
      safePauseReason: '현재 블록을 찾을 수 없어 안전하게 일시 중단했어요.',
      updatedAt: new Date().toISOString(),
    }
  }
  if (current.data.blockType === 'end') {
    return {
      ...state,
      activeNodeId: null,
      status: 'completed',
      safePauseReason: null,
      visitedNodeIds: [...state.visitedNodeIds, current.id],
      updatedAt: new Date().toISOString(),
    }
  }

  const isDecision = current.data.blockType === 'decision'
  const isRepeat = current.data.blockType === 'repeat'
  if ((isDecision || isRepeat) && !branch) {
    return {
      ...state,
      status: 'paused',
      safePauseReason: '판단 결과가 없어서 안전하게 일시 중단했어요.',
      updatedAt: new Date().toISOString(),
    }
  }

  const repeatCounts = { ...state.repeatCounts }
  const nextHandle = getNextHandle(current, branch, repeatCounts)
  if (isRepeat && branch === 'repeat' && nextHandle === 'repeat') {
    const currentCount = repeatCounts[current.id] ?? 0
    repeatCounts[current.id] = currentCount + 1
  }
  const nextEdge = snapshot.edges.find(
    (edge) =>
      edge.source === current.id &&
      (edge.sourceHandle ?? 'out') === nextHandle,
  )
  if (!nextEdge) {
    return {
      ...state,
      repeatCounts,
      status: 'paused',
      safePauseReason: '이 경로에 다음 블록이 연결되지 않아 안전하게 일시 중단했어요.',
      updatedAt: new Date().toISOString(),
    }
  }

  const nextNode = snapshot.nodes.find((node: DesignFlowNode) => node.id === nextEdge.target)
  if (!nextNode) {
    return {
      ...state,
      repeatCounts,
      status: 'paused',
      safePauseReason: '다음 블록을 찾을 수 없어 안전하게 일시 중단했어요.',
      updatedAt: new Date().toISOString(),
    }
  }
  return {
    ...state,
    activeNodeId: nextNode.id,
    visitedNodeIds: [...state.visitedNodeIds, current.id],
    repeatCounts,
    status: 'running',
    safePauseReason: null,
    updatedAt: new Date().toISOString(),
  }
}
