import type { CaseStudy } from '../types/case'
import type {
  AlgorithmDesignDocument,
  AlgorithmExecutionState,
  AlgorithmSnapshot,
  DesignBlockType,
  DesignFlowEdge,
  DesignFlowNode,
  DesignNodeData,
} from '../types/design'
import { scopedStorageKey } from './demoMode'

const storagePrefix = 're-talk:algorithm-design:v1:'
const blockTypes = new Set<DesignBlockType>([
  'start',
  'action',
  'decision',
  'repeat',
  'help',
  'support',
  'end',
])

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function createDesignId(prefix: string): string {
  const randomId = globalThis.crypto?.randomUUID?.()
  return `${prefix}-${randomId ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`}`
}

function createStartNode(caseId: string): DesignFlowNode {
  return {
    id: `${caseId}-start`,
    type: 'designBlock',
    position: { x: 180, y: 80 },
    data: { blockType: 'start', content: '시작' },
    deletable: false,
  }
}

export function createEmptyAlgorithmDesign(
  caseItem: Pick<CaseStudy, 'id' | 'title'>,
): AlgorithmDesignDocument {
  const now = new Date().toISOString()
  return {
    schemaVersion: 1,
    caseId: caseItem.id,
    caseTitle: caseItem.title,
    algorithmId: `algorithm-${caseItem.id}`,
    version: 0,
    nodes: [createStartNode(caseItem.id)],
    edges: [],
    snapshots: [],
    viewport: null,
    executionState: null,
    createdAt: now,
    updatedAt: now,
  }
}

function isBlockData(value: unknown): value is DesignNodeData {
  if (
    !isRecord(value) ||
    typeof value.blockType !== 'string' ||
    !blockTypes.has(value.blockType as DesignBlockType) ||
    typeof value.content !== 'string'
  ) {
    return false
  }

  return (
    (value.sourceConditionId === undefined ||
      typeof value.sourceConditionId === 'string') &&
    (value.safetyGate === undefined || typeof value.safetyGate === 'boolean') &&
    (value.repeatCondition === undefined ||
      typeof value.repeatCondition === 'string') &&
    (value.repeatExitCondition === undefined ||
      typeof value.repeatExitCondition === 'string') &&
    (value.reasoning === undefined || typeof value.reasoning === 'string') &&
    (value.maxRepeat === undefined ||
      (typeof value.maxRepeat === 'number' &&
        Number.isInteger(value.maxRepeat) &&
        value.maxRepeat >= 1 &&
        value.maxRepeat <= 3))
  )
}

function normalizeNode(value: unknown): DesignFlowNode | null {
  if (
    !isRecord(value) ||
    typeof value.id !== 'string' ||
    !isRecord(value.position) ||
    typeof value.position.x !== 'number' ||
    typeof value.position.y !== 'number' ||
    !isBlockData(value.data)
  ) {
    return null
  }

  const isStart = value.data.blockType === 'start'
  return {
    id: value.id,
    type: 'designBlock',
    position: { x: value.position.x, y: value.position.y },
    data: value.data,
    ...(isStart ? { deletable: false } : {}),
  }
}

function normalizeEdge(value: unknown): DesignFlowEdge | null {
  if (
    !isRecord(value) ||
    typeof value.id !== 'string' ||
    typeof value.source !== 'string' ||
    typeof value.target !== 'string' ||
    (value.sourceHandle !== undefined &&
      value.sourceHandle !== null &&
      typeof value.sourceHandle !== 'string') ||
    (value.targetHandle !== undefined &&
      value.targetHandle !== null &&
      typeof value.targetHandle !== 'string')
  ) {
    return null
  }

  return {
    id: value.id,
    source: value.source,
    target: value.target,
    sourceHandle:
      typeof value.sourceHandle === 'string' ? value.sourceHandle : null,
    targetHandle:
      typeof value.targetHandle === 'string' ? value.targetHandle : null,
    type: 'smoothstep',
    ...(typeof value.label === 'string' ? { label: value.label } : {}),
  }
}

function normalizeGraph(value: unknown) {
  if (!isRecord(value) || !Array.isArray(value.nodes) || !Array.isArray(value.edges)) {
    return null
  }
  const nodes = value.nodes.map(normalizeNode)
  const edges = value.edges.map(normalizeEdge)
  if (
    nodes.some((node) => node === null) ||
    edges.some((edge) => edge === null) ||
    new Set(nodes.map((node) => node?.id)).size !== nodes.length ||
    new Set(edges.map((edge) => edge?.id)).size !== edges.length
  ) {
    return null
  }

  const normalizedNodes = nodes.filter((node): node is DesignFlowNode => node !== null)
  const nodeIds = new Set(normalizedNodes.map((node) => node.id))
  const normalizedEdges = edges.filter((edge): edge is DesignFlowEdge => edge !== null)
  if (normalizedEdges.some((edge) => !nodeIds.has(edge.source) || !nodeIds.has(edge.target))) {
    return null
  }
  return { nodes: normalizedNodes, edges: normalizedEdges }
}

function normalizeSnapshot(value: unknown): AlgorithmSnapshot | null {
  if (
    !isRecord(value) ||
    typeof value.id !== 'string' ||
    typeof value.algorithmId !== 'string' ||
    typeof value.caseId !== 'string' ||
    typeof value.version !== 'number' ||
    !Number.isInteger(value.version) ||
    value.version < 1 ||
    typeof value.createdAt !== 'string'
  ) {
    return null
  }
  const graph = normalizeGraph(value)
  if (!graph) return null
  return {
    id: value.id,
    algorithmId: value.algorithmId,
    caseId: value.caseId,
    version: value.version,
    ...graph,
    createdAt: value.createdAt,
  }
}

function normalizeExecutionState(value: unknown): AlgorithmExecutionState | null {
  if (
    !isRecord(value) ||
    typeof value.runId !== 'string' ||
    typeof value.algorithmId !== 'string' ||
    typeof value.caseId !== 'string' ||
    typeof value.version !== 'number' ||
    (value.activeNodeId !== null && typeof value.activeNodeId !== 'string') ||
    !Array.isArray(value.visitedNodeIds) ||
    !value.visitedNodeIds.every((id) => typeof id === 'string') ||
    !isRecord(value.repeatCounts) ||
    (value.safePauseReason !== null &&
      typeof value.safePauseReason !== 'string') ||
    typeof value.startedAt !== 'string' ||
    typeof value.updatedAt !== 'string' ||
    (value.status !== 'ready' &&
      value.status !== 'running' &&
      value.status !== 'paused' &&
      value.status !== 'completed' &&
      value.status !== 'stopped')
  ) {
    return null
  }
  const repeatCounts: Record<string, number> = {}
  for (const [nodeId, count] of Object.entries(value.repeatCounts)) {
    if (typeof count !== 'number' || !Number.isInteger(count) || count < 0) {
      return null
    }
    repeatCounts[nodeId] = count
  }
  return {
    runId: value.runId,
    algorithmId: value.algorithmId,
    caseId: value.caseId,
    version: value.version,
    activeNodeId: value.activeNodeId,
    visitedNodeIds: value.visitedNodeIds,
    repeatCounts,
    status: value.status,
    safePauseReason: value.safePauseReason,
    startedAt: value.startedAt,
    updatedAt: value.updatedAt,
  }
}

function normalizeViewport(value: unknown) {
  if (value === null) return null
  if (
    !isRecord(value) ||
    typeof value.x !== 'number' ||
    typeof value.y !== 'number' ||
    typeof value.zoom !== 'number'
  ) {
    return undefined
  }
  return { x: value.x, y: value.y, zoom: value.zoom }
}

function normalizeDocument(
  value: unknown,
  caseItem: Pick<CaseStudy, 'id' | 'title'>,
): AlgorithmDesignDocument | null {
  if (
    !isRecord(value) ||
    value.schemaVersion !== 1 ||
    value.caseId !== caseItem.id ||
    typeof value.algorithmId !== 'string' ||
    typeof value.version !== 'number' ||
    !Number.isInteger(value.version) ||
    value.version < 0 ||
    !Array.isArray(value.snapshots) ||
    typeof value.createdAt !== 'string' ||
    typeof value.updatedAt !== 'string'
  ) {
    return null
  }
  const graph = normalizeGraph(value)
  const snapshots = value.snapshots.map(normalizeSnapshot)
  const viewport = normalizeViewport(value.viewport)
  if (
    !graph ||
    snapshots.some((snapshot) => snapshot === null) ||
    viewport === undefined
  ) {
    return null
  }
  const executionState =
    value.executionState === null
      ? null
      : normalizeExecutionState(value.executionState)
  if (value.executionState !== null && !executionState) return null

  return {
    schemaVersion: 1,
    caseId: caseItem.id,
    caseTitle:
      typeof value.caseTitle === 'string' ? value.caseTitle : caseItem.title,
    algorithmId: value.algorithmId,
    version: value.version,
    ...graph,
    snapshots: snapshots.filter(
      (snapshot): snapshot is AlgorithmSnapshot => snapshot !== null,
    ),
    viewport,
    executionState,
    createdAt: value.createdAt,
    updatedAt: value.updatedAt,
  }
}

function serializeGraph(nodes: DesignFlowNode[], edges: DesignFlowEdge[]) {
  return {
    nodes: nodes.map((node) => ({
      id: node.id,
      type: 'designBlock',
      position: node.position,
      data: node.data,
      ...(node.data.blockType === 'start' ? { deletable: false } : {}),
    })),
    edges: edges.map((edge) => ({
      id: edge.id,
      source: edge.source,
      target: edge.target,
      sourceHandle: edge.sourceHandle ?? null,
      targetHandle: edge.targetHandle ?? null,
      type: 'smoothstep',
      ...(typeof edge.label === 'string' ? { label: edge.label } : {}),
    })),
  }
}

export function readAlgorithmDesign(
  caseItem: Pick<CaseStudy, 'id' | 'title'>,
): { document: AlgorithmDesignDocument | null; exists: boolean; error: string | null } {
  try {
    const saved = window.localStorage.getItem(
      scopedStorageKey(`${storagePrefix}${caseItem.id}`),
    )
    if (!saved) {
      return { document: null, exists: false, error: null }
    }

    const document = normalizeDocument(JSON.parse(saved) as unknown, caseItem)
    if (!document) {
      return {
        document: null,
        exists: true,
        error: '저장된 순서도를 읽을 수 없어요. 새 설계로 다시 시작해 주세요.',
      }
    }
    return { document, exists: true, error: null }
  } catch {
    return {
      document: null,
      exists: false,
      error: '순서도를 불러오지 못했습니다. 브라우저 저장 공간을 확인해 주세요.',
    }
  }
}

export function loadAlgorithmDesign(
  caseItem: Pick<CaseStudy, 'id' | 'title'>,
): { document: AlgorithmDesignDocument; exists: boolean; error: string | null } {
  const result = readAlgorithmDesign(caseItem)
  if (result.document) return { ...result, document: result.document }
  if (result.exists || result.error) {
    return {
      document: createEmptyAlgorithmDesign(caseItem),
      exists: result.exists,
      error: result.error,
    }
  }
  const document = createEmptyAlgorithmDesign(caseItem)
  const error = saveAlgorithmDesign(document)
  return { document, exists: !error, error }
}

export function saveAlgorithmDesign(
  document: AlgorithmDesignDocument,
): string | null {
  try {
    const normalized = {
      ...document,
      ...serializeGraph(document.nodes, document.edges),
      snapshots: document.snapshots.map((snapshot) => ({
        ...snapshot,
        ...serializeGraph(snapshot.nodes, snapshot.edges),
      })),
    }
    window.localStorage.setItem(
      scopedStorageKey(`${storagePrefix}${document.caseId}`),
      JSON.stringify(normalized),
    )
    return null
  } catch {
    return '순서도를 자동 저장할 수 없습니다. 브라우저 저장 공간을 확인해 주세요.'
  }
}
