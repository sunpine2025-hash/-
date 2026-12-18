import { useEffect, useMemo, useRef, useState } from 'react'
import type { DragEvent } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  LayoutPanelLeft,
  Maximize,
  Minus,
  Plus,
  Redo2,
  RotateCcw,
  Save,
  ShieldCheck,
  Undo2,
  X,
} from 'lucide-react'
import {
  addEdge,
  Background,
  BackgroundVariant,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Connection,
  type EdgeChangeset,
  type NodeChangeset,
  type OnReconnect,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { DesignBlockNode } from '../components/design/DesignBlockNode'
import { DesignNodeEditorContext } from '../components/design/DesignNodeEditorContext'
import { DesignInspector } from '../components/design/DesignInspector'
import { DesignReviewPanel } from '../components/design/DesignReviewPanel'
import { DesignToolbox, type PaletteBlockId } from '../components/design/DesignToolbox'
import { CaseIllustrationView } from '../components/illustrations/CaseIllustrations'
import { cases } from '../data/cases'
import { safetyPrinciples } from '../data/safetyPrinciples'
import type { CaseAnalysisDraft, DecisionCondition } from '../types/analysis'
import type {
  AlgorithmDesignDocument,
  AlgorithmValidationResult,
  DecisionBranch,
  DesignFlowEdge,
  DesignFlowNode,
  DesignNodeData,
  DesignRouteState,
} from '../types/design'
import { loadCaseAnalysis } from '../utils/caseAnalysisStorage'
import {
  createDesignId,
  createEmptyAlgorithmDesign,
  loadAlgorithmDesign,
  saveAlgorithmDesign,
} from '../utils/algorithmDesignStorage'
import { createExperimentSnapshot } from '../utils/algorithmVersions'
import { styleDesignEdge } from '../utils/algorithmGraph'
import { validateAlgorithm } from '../utils/algorithmValidation'
import { createAlgorithmExecutionState } from '../utils/algorithmRuntime'
import '../styles/design.css'

const nodeTypes = { designBlock: DesignBlockNode }
const historyLimit = 40

interface GraphHistory {
  nodes: DesignFlowNode[]
  edges: DesignFlowEdge[]
}

function cloneGraph(document: Pick<AlgorithmDesignDocument, 'nodes' | 'edges'>): GraphHistory {
  return {
    nodes: document.nodes.map((node) => ({
      ...node,
      position: { ...node.position },
      data: { ...node.data },
      selected: false,
    })),
    edges: document.edges.map((edge) => ({ ...edge, selected: false })),
  }
}

function markSelectedNode(
  nodes: DesignFlowNode[],
  selectedNodeId: string,
): DesignFlowNode[] {
  return nodes.map((node) => ({
    ...node,
    selected: node.id === selectedNodeId,
  }))
}

function newEdge(connection: Connection): DesignFlowEdge {
  const edge: DesignFlowEdge = {
    id: createDesignId('edge'),
    source: connection.source,
    target: connection.target,
    sourceHandle: connection.sourceHandle ?? 'out',
    targetHandle: connection.targetHandle ?? 'in',
  }
  return styleDesignEdge(edge)
}

function createNode(
  blockType: DesignNodeData['blockType'],
  position: { x: number; y: number },
  overrides: Partial<DesignNodeData> = {},
): DesignFlowNode {
  const data: DesignNodeData = {
    blockType,
    content: blockType === 'start' ? '시작' : '',
    ...overrides,
  }
  if (blockType === 'repeat' && data.maxRepeat === undefined) data.maxRepeat = 2
  return {
    id: createDesignId(blockType),
    type: 'designBlock',
    position,
    data,
    ...(blockType === 'start' ? { deletable: false } : {}),
  }
}

function makeDefaultNode(
  blockId: PaletteBlockId,
  position: { x: number; y: number },
  overrides?: Partial<DesignNodeData>,
) {
  if (blockId === 'safety-check') {
    return createNode('decision', position, {
      content: '위험 신호가 있거나 안전한지 확실하지 않은가요?',
      safetyGate: true,
    })
  }
  if (blockId === 'start') return null
  return createNode(blockId, position, overrides)
}

function buildAutoLayout(
  nodes: DesignFlowNode[],
  edges: DesignFlowEdge[],
): DesignFlowNode[] {
  const start = nodes.find((node) => node.data.blockType === 'start')
  const levels = new Map<string, number>()
  if (start) levels.set(start.id, 0)
  const outgoing = new Map<string, string[]>()
  for (const edge of edges) {
    if (
      nodes.find((node) => node.id === edge.source)?.data.blockType === 'repeat' &&
      edge.sourceHandle === 'repeat'
    ) {
      continue
    }
    outgoing.set(edge.source, [...(outgoing.get(edge.source) ?? []), edge.target])
  }

  const queue = start ? [start.id] : []
  while (queue.length) {
    const source = queue.shift()
    if (!source) continue
    const nextLevel = (levels.get(source) ?? 0) + 1
    for (const target of outgoing.get(source) ?? []) {
      if (levels.has(target)) continue
      levels.set(target, nextLevel)
      queue.push(target)
    }
  }

  let nextLevel = Math.max(0, ...levels.values()) + 1
  for (const node of nodes) {
    if (levels.has(node.id)) continue
    levels.set(node.id, nextLevel)
    nextLevel += 1
  }
  const grouped = new Map<number, DesignFlowNode[]>()
  for (const node of nodes) {
    const level = levels.get(node.id) ?? 0
    grouped.set(level, [...(grouped.get(level) ?? []), node])
  }
  return nodes.map((node) => {
    const level = levels.get(node.id) ?? 0
    const index = (grouped.get(level) ?? []).findIndex((item) => item.id === node.id)
    return {
      ...node,
      position: { x: 90 + level * 340, y: 70 + index * 230 },
      selected: false,
    }
  })
}

function findOpenPosition(
  preferred: { x: number; y: number },
  nodes: DesignFlowNode[],
  blockType: DesignNodeData['blockType'],
): { x: number; y: number } {
  const candidateWidth = blockType === 'decision' ? 230 : 205
  const candidateHeight = blockType === 'decision' ? 185 : 125
  const overlaps = (position: { x: number; y: number }) =>
    nodes.some((node) => {
      const width = node.data.blockType === 'decision' ? 230 : 205
      const height = node.data.blockType === 'decision' ? 185 : 125
      return (
        position.x < node.position.x + width + 36 &&
        position.x + candidateWidth + 36 > node.position.x &&
        position.y < node.position.y + height + 36 &&
        position.y + candidateHeight + 36 > node.position.y
      )
    })

  for (let ring = 0; ring <= nodes.length + 2; ring += 1) {
    for (let column = -ring; column <= ring; column += 1) {
      for (let row = -ring; row <= ring; row += 1) {
        if (ring > 0 && Math.max(Math.abs(column), Math.abs(row)) !== ring) continue
        const position = {
          x: preferred.x + column * 280,
          y: preferred.y + row * 250,
        }
        if (!overlaps(position)) return position
      }
    }
  }
  return { x: preferred.x + (nodes.length + 1) * 280, y: preferred.y }
}

function hasAnalysisContent(analysis: CaseAnalysisDraft | null) {
  return Boolean(
    analysis &&
      (analysis.updatedAt ||
        analysis.currentState.trim() ||
        analysis.goalState.trim() ||
        analysis.conditions.length ||
        analysis.infoCards.some((card) => card.category === 'core')),
  )
}

function CasePicker() {
  const navigate = useNavigate()
  return (
    <main className="design-case-picker">
      <header className="design-case-picker-heading">
        <p className="eyebrow">RE:TALK / 침묵을 깨는 알고리즘</p>
        <h1>알고리즘 설계실</h1>
        <p>설계할 사건을 선택해 주세요.</p>
      </header>
      <div className="design-case-picker-grid">
        {cases.map((caseItem) => (
          <button
            type="button"
            className={`design-case-choice case-card--${caseItem.color}`}
            key={caseItem.id}
            onClick={() =>
              navigate('/design', {
                state: { caseId: caseItem.id, caseTitle: caseItem.title },
              })
            }
          >
            <span>
              <small>CASE {caseItem.number}</small>
              <strong>{caseItem.title}</strong>
              <span>{caseItem.description}</span>
            </span>
            <CaseIllustrationView type={caseItem.illustration} />
          </button>
        ))}
      </div>
    </main>
  )
}

export function DesignPage() {
  const location = useLocation()
  const routeState = location.state as DesignRouteState | null
  const caseId = routeState?.caseId ?? new URLSearchParams(location.search).get('caseId')
  const caseItem = cases.find((candidate) => candidate.id === caseId)
  if (!caseItem) return <CasePicker />

  return (
    <ReactFlowProvider>
      <DesignWorkspace
        key={caseItem.id}
        caseItem={caseItem}
        routeState={routeState}
      />
    </ReactFlowProvider>
  )
}

function DesignWorkspace({
  caseItem,
  routeState,
}: {
  caseItem: (typeof cases)[number]
  routeState: DesignRouteState | null
}) {
  const navigate = useNavigate()
  const flow = useReactFlow<DesignFlowNode, DesignFlowEdge>()
  const [initialLoad] = useState(() => loadAlgorithmDesign(caseItem))
  const [document, setDocument] = useState<AlgorithmDesignDocument>(() => {
    const sourceSnapshot = routeState?.forkFromVersion
      ? initialLoad.document.snapshots.find(
          (snapshot) => snapshot.version === routeState.forkFromVersion,
        )
      : null
    return {
      ...initialLoad.document,
      ...(sourceSnapshot
        ? {
            nodes: sourceSnapshot.nodes.map((node) => ({
              ...node,
              position: { ...node.position },
              data: { ...node.data },
              selected: false,
            })),
            edges: sourceSnapshot.edges.map((edge) => ({ ...edge })),
            viewport: null,
            executionState: null,
          }
        : {}),
      edges: (sourceSnapshot?.edges ?? initialLoad.document.edges).map(styleDesignEdge),
    }
  })
  const documentRef = useRef(document)
  const [storageError, setStorageError] = useState(initialLoad.error)
  const [saveState, setSaveState] = useState<'saved' | 'saving' | 'error'>(
    initialLoad.error ? 'error' : 'saved',
  )
  const [saveRevision, setSaveRevision] = useState(0)
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null)
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null)
  const [toolboxOpen, setToolboxOpen] = useState(
    () => !window.matchMedia('(max-width: 1050px)').matches,
  )
  const [inspectorOpen, setInspectorOpen] = useState(
    () => !window.matchMedia('(max-width: 1050px)').matches,
  )
  const [reviewOpen, setReviewOpen] = useState(false)
  const [resetOpen, setResetOpen] = useState(false)
  const [highlightedNodeId, setHighlightedNodeId] = useState<string | null>(null)
  const [undoStack, setUndoStack] = useState<GraphHistory[]>([])
  const [redoStack, setRedoStack] = useState<GraphHistory[]>([])
  const undoStackRef = useRef<GraphHistory[]>([])
  const redoStackRef = useRef<GraphHistory[]>([])
  const [analysis] = useState<CaseAnalysisDraft | null>(() => {
    const loaded = loadCaseAnalysis(caseItem)
    if (loaded.exists && !loaded.error) return loaded.draft
    return routeState?.analysis?.caseId === caseItem.id
      ? routeState.analysis
      : loaded.draft
  })
  const historyGroupRef = useRef<{ key: string; at: number } | null>(null)
  const restoringHistoryRef = useRef(false)
  const canvasRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    documentRef.current = document
  }, [document])

  useEffect(() => {
    const breakpoint = window.matchMedia('(max-width: 1050px)')
    const syncDrawers = () => {
      setToolboxOpen(!breakpoint.matches)
      setInspectorOpen(!breakpoint.matches)
    }
    breakpoint.addEventListener('change', syncDrawers)
    return () => breakpoint.removeEventListener('change', syncDrawers)
  }, [])

  useEffect(() => {
    if (!saveRevision) return
    const timeout = window.setTimeout(() => {
      const error = saveAlgorithmDesign(document)
      setStorageError(error)
      setSaveState(error ? 'error' : 'saved')
    }, 350)
    return () => window.clearTimeout(timeout)
  }, [document, saveRevision])

  const selectedNode =
    document.nodes.find((node) => node.id === selectedNodeId) ?? null
  const selectedEdge =
    document.edges.find((edge) => edge.id === selectedEdgeId) ?? null
  const conditions = analysis?.conditions ?? []
  const analysisAvailable = hasAnalysisContent(analysis)
  const validation: AlgorithmValidationResult = useMemo(
    () => validateAlgorithm(document.nodes, document.edges),
    [document.nodes, document.edges],
  )
  const preflightProblems = useMemo(() => {
    const issues: { nodeId: string; message: string }[] = []
    const placeholder = '더블 클릭해 내용을 작성해 보세요.'
    for (const node of document.nodes) {
      if (node.data.blockType === 'start') continue
      if (
        !node.data.content.trim() ||
        node.data.content.trim() === placeholder
      ) {
        issues.push({
          nodeId: node.id,
          message: `${node.data.blockType === 'decision' ? '판단' : '블록'} 내용을 직접 작성해 주세요.`,
        })
      }
      if (node.data.blockType === 'decision') {
        for (const [branch, label] of [
          ['yes', '예'],
          ['no', '아니오'],
          ['uncertain', '판단 어려움'],
        ]) {
          if (
            !document.edges.some(
              (edge) => edge.source === node.id && edge.sourceHandle === branch,
            )
          ) {
            issues.push({
              nodeId: node.id,
              message: `판단 블록의 ‘${label}’ 경로를 연결해 주세요.`,
            })
          }
        }
      }
    }
    return issues
  }, [document.edges, document.nodes])

  function replaceDocument(
    update: (current: AlgorithmDesignDocument) => AlgorithmDesignDocument,
    persist = true,
  ) {
    setDocument((current) => {
      const next = update(current)
      documentRef.current = next
      return next
    })
    if (persist) {
      setSaveState('saving')
      setSaveRevision((revision) => revision + 1)
    }
  }

  function rememberGraph(groupKey = 'graph', userInitiated = false) {
    if (userInitiated) restoringHistoryRef.current = false
    if (restoringHistoryRef.current) return
    const now = Date.now()
    const lastGroup = historyGroupRef.current
    if (lastGroup?.key === groupKey && now - lastGroup.at < 650) {
      historyGroupRef.current = { key: groupKey, at: now }
      return
    }
    const snapshot = cloneGraph(documentRef.current)
    const nextUndoStack = [
      ...undoStackRef.current.slice(-(historyLimit - 1)),
      snapshot,
    ]
    undoStackRef.current = nextUndoStack
    setUndoStack(nextUndoStack)
    if (userInitiated) {
      redoStackRef.current = []
      setRedoStack([])
    }
    historyGroupRef.current = { key: groupKey, at: now }
  }

  function updateGraph(nodes: DesignFlowNode[], edges: DesignFlowEdge[]) {
    replaceDocument((current) => ({
      ...current,
      nodes,
      edges,
      updatedAt: new Date().toISOString(),
    }))
  }

  function undo() {
    const previous = undoStackRef.current.at(-1)
    if (!previous) return
    restoringHistoryRef.current = true
    const nextUndoStack = undoStackRef.current.slice(0, -1)
    const nextRedoStack = [
      ...redoStackRef.current,
      cloneGraph(documentRef.current),
    ]
    undoStackRef.current = nextUndoStack
    redoStackRef.current = nextRedoStack
    setUndoStack(nextUndoStack)
    setRedoStack(nextRedoStack)
    historyGroupRef.current = null
    updateGraph(previous.nodes, previous.edges)
    setSelectedNodeId(null)
    setSelectedEdgeId(null)
  }

  function redo() {
    const next = redoStackRef.current.at(-1)
    if (!next) return
    restoringHistoryRef.current = true
    const nextRedoStack = redoStackRef.current.slice(0, -1)
    const nextUndoStack = [
      ...undoStackRef.current.slice(-(historyLimit - 1)),
      cloneGraph(documentRef.current),
    ]
    redoStackRef.current = nextRedoStack
    undoStackRef.current = nextUndoStack
    setRedoStack(nextRedoStack)
    setUndoStack(nextUndoStack)
    historyGroupRef.current = null
    updateGraph(next.nodes, next.edges)
    setSelectedNodeId(null)
    setSelectedEdgeId(null)
  }

  function centerPosition() {
    const bounds = canvasRef.current?.getBoundingClientRect()
    if (!bounds) return { x: 160, y: 100 }
    const point = flow.screenToFlowPosition({ x: bounds.left + bounds.width / 2, y: bounds.top + bounds.height / 2 })
    return { x: point.x, y: point.y }
  }

  function addNode(
    blockId: PaletteBlockId,
    position?: { x: number; y: number },
    overrides?: Partial<DesignNodeData>,
  ) {
    const node = makeDefaultNode(
      blockId,
      findOpenPosition(
        position ?? centerPosition(),
        documentRef.current.nodes,
        blockId === 'safety-check' ? 'decision' : blockId,
      ),
      overrides,
    )
    if (!node) return
    rememberGraph('graph', true)
    updateGraph(
      [...markSelectedNode(documentRef.current.nodes, node.id), { ...node, selected: true }],
      documentRef.current.edges,
    )
    setSelectedNodeId(node.id)
    setSelectedEdgeId(null)
    if (window.matchMedia('(max-width: 1050px)').matches) {
      setToolboxOpen(false)
      setInspectorOpen(true)
    }
  }

  function addImportedCondition(condition: DecisionCondition, position?: { x: number; y: number }) {
    addNode(
      'decision',
      position,
      {
        content: condition.condition,
        reasoning: condition.reasoning,
        sourceConditionId: condition.id,
      },
    )
  }

  function addImportedAction(
    condition: DecisionCondition,
    branch: 'yes' | 'no' | 'uncertain',
  ) {
    const content =
      branch === 'yes'
        ? condition.yesAction
        : branch === 'no'
          ? condition.noAction
          : condition.uncertainAction
    if (!content.trim()) return
    addNode('action', undefined, {
      content,
      sourceConditionId: condition.id,
    })
  }

  function updateNodeData(nodeId: string, patch: Partial<DesignNodeData>) {
    rememberGraph(`edit-${nodeId}`, true)
    replaceDocument((current) => ({
      ...current,
      nodes: current.nodes.map((node) =>
        node.id === nodeId
          ? { ...node, data: { ...node.data, ...patch } }
          : node,
      ),
      updatedAt: new Date().toISOString(),
    }))
  }

  function deleteNode(nodeId: string) {
    const node = documentRef.current.nodes.find((item) => item.id === nodeId)
    if (!node || node.data.blockType === 'start') return
    rememberGraph('graph', true)
    updateGraph(
      documentRef.current.nodes.filter((item) => item.id !== nodeId),
      documentRef.current.edges.filter(
        (edge) => edge.source !== nodeId && edge.target !== nodeId,
      ),
    )
    setSelectedNodeId(null)
  }

  function duplicateNode(node: DesignFlowNode) {
    if (node.data.blockType === 'start') return
    const duplicate = createNode(
      node.data.blockType,
      findOpenPosition(
        { x: node.position.x + 230, y: node.position.y + 28 },
        documentRef.current.nodes,
        node.data.blockType,
      ),
      { ...node.data },
    )
    rememberGraph('graph', true)
    updateGraph(
      [...markSelectedNode(documentRef.current.nodes, duplicate.id), { ...duplicate, selected: true }],
      documentRef.current.edges,
    )
    setSelectedNodeId(duplicate.id)
    setSelectedEdgeId(null)
  }

  function deleteEdge(edgeId: string) {
    rememberGraph('graph', true)
    updateGraph(
      documentRef.current.nodes,
      documentRef.current.edges.filter((edge) => edge.id !== edgeId),
    )
    setSelectedEdgeId(null)
  }

  function handleNodesChange(changes: NodeChangeset<DesignFlowNode>) {
    const removableIds = changes
      .getByType('remove')
      .filter((change) =>
        documentRef.current.nodes.some(
          (node) => node.id === change.id && node.data.blockType !== 'start',
        ),
      )
    if (removableIds.length) rememberGraph()
    const positionChanged = changes.getByType('position').length > 0
    replaceDocument(
      (current) => {
        const nodes = changes.applyTo(current.nodes)
        const start = current.nodes.find((node) => node.data.blockType === 'start')
        if (start && !nodes.some((node) => node.id === start.id)) nodes.unshift(start)
        return {
          ...current,
          nodes,
          updatedAt:
            positionChanged || removableIds.length
              ? new Date().toISOString()
              : current.updatedAt,
        }
      },
      positionChanged || removableIds.length > 0,
    )
  }

  function handleEdgesChange(changes: EdgeChangeset<DesignFlowEdge>) {
    const hasRemoval = changes.getByType('remove').length > 0
    if (hasRemoval) rememberGraph()
    const graphChanges = hasRemoval
    replaceDocument(
      (current) => ({
        ...current,
        edges: changes.applyTo(current.edges).map(styleDesignEdge),
        updatedAt: graphChanges ? new Date().toISOString() : current.updatedAt,
      }),
      graphChanges,
    )
  }

  function canConnect(
    connection: Connection | DesignFlowEdge,
    excludingEdgeId?: string,
  ) {
    if (!connection.source || !connection.target || connection.source === connection.target) {
      return false
    }
    const source = documentRef.current.nodes.find(
      (node) => node.id === connection.source,
    )
    const target = documentRef.current.nodes.find(
      (node) => node.id === connection.target,
    )
    if (!source || !target) return false
    if (source.data.blockType === 'end' || target.data.blockType === 'start') {
      return false
    }
    const sourceHandle = connection.sourceHandle ?? 'out'
    return !documentRef.current.edges.some(
      (edge) =>
        edge.id !== excludingEdgeId &&
        edge.source === connection.source &&
        (edge.sourceHandle ?? 'out') === sourceHandle,
    )
  }

  function handleConnect(connection: Connection) {
    if (!canConnect(connection)) return
    rememberGraph('graph', true)
    updateGraph(
      documentRef.current.nodes,
      addEdge(newEdge(connection), documentRef.current.edges).map(styleDesignEdge),
    )
  }

  function connectDecisionBranch(
    sourceNodeId: string,
    branch: DecisionBranch,
    targetNodeId: string,
  ) {
    const existing = documentRef.current.edges.find(
      (edge) => edge.source === sourceNodeId && edge.sourceHandle === branch,
    )
    if (!targetNodeId) {
      if (existing) deleteEdge(existing.id)
      return
    }
    if (existing?.target === targetNodeId) return

    const connection: Connection = {
      source: sourceNodeId,
      sourceHandle: branch,
      target: targetNodeId,
      targetHandle: 'in',
    }
    if (!canConnect(connection, existing?.id)) return

    rememberGraph('graph', true)
    const edges = existing
      ? documentRef.current.edges.map((edge) =>
          edge.id === existing.id
            ? {
                ...edge,
                target: targetNodeId,
                targetHandle: 'in',
              }
            : edge,
        )
      : addEdge(newEdge(connection), documentRef.current.edges)
    updateGraph(
      documentRef.current.nodes,
      edges.map(styleDesignEdge),
    )
  }

  const handleReconnect: OnReconnect<DesignFlowEdge> = (oldEdge, connection) => {
    if (!canConnect(connection, oldEdge.id)) return
    rememberGraph('graph', true)
    updateGraph(
      documentRef.current.nodes,
      documentRef.current.edges.map((edge) =>
        edge.id === oldEdge.id
          ? styleDesignEdge({
              ...edge,
              source: connection.source,
              target: connection.target,
              sourceHandle: connection.sourceHandle ?? 'out',
              targetHandle: connection.targetHandle ?? 'in',
            })
          : edge,
      ),
    )
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    const position = flow.screenToFlowPosition({
      x: event.clientX,
      y: event.clientY,
    })
    const blockId = event.dataTransfer.getData('application/re-talk-block')
    if (blockId) {
      if (
        ['start', 'action', 'decision', 'repeat', 'help', 'support', 'end', 'safety-check'].includes(
          blockId,
        )
      ) {
        addNode(blockId as PaletteBlockId, position)
      }
      return
    }
    const conditionId = event.dataTransfer.getData('application/re-talk-condition')
    const condition = conditions.find((item) => item.id === conditionId)
    if (condition) addImportedCondition(condition, position)
  }

  function autoArrange() {
    rememberGraph('graph', true)
    updateGraph(
      buildAutoLayout(documentRef.current.nodes, documentRef.current.edges),
      documentRef.current.edges,
    )
    window.setTimeout(() => void flow.fitView({ padding: 0.18, duration: 300 }), 0)
  }

  function resetFlowchart() {
    const empty = createEmptyAlgorithmDesign(caseItem)
    rememberGraph('graph', true)
    replaceDocument((current) => ({
      ...current,
      nodes: empty.nodes,
      edges: [],
      viewport: null,
      executionState: null,
      updatedAt: new Date().toISOString(),
    }))
    setSelectedNodeId(null)
    setSelectedEdgeId(null)
    setResetOpen(false)
    window.setTimeout(() => void flow.fitView({ padding: 0.2, duration: 350 }), 0)
  }

  function saveTemporary() {
    const next = { ...documentRef.current, updatedAt: new Date().toISOString() }
    const error = saveAlgorithmDesign(next)
    documentRef.current = next
    setDocument(next)
    setStorageError(error)
    setSaveState(error ? 'error' : 'saved')
    if (!error) setSaveRevision((revision) => revision + 1)
  }

  function goToLab() {
    if (!validation.canRun || preflightProblems.length) {
      const firstIssue = preflightProblems[0]
      if (firstIssue) {
        focusIssue({ nodeId: firstIssue.nodeId })
      }
      return
    }
    const { document: snapshotted, snapshot } = createExperimentSnapshot(document)
    const executionState = createAlgorithmExecutionState(snapshot)
    const nextDocument = {
      ...snapshotted,
      executionState,
      updatedAt: new Date().toISOString(),
    }
    const error = saveAlgorithmDesign(nextDocument)
    if (error) {
      setStorageError(error)
      setSaveState('error')
      return
    }
    documentRef.current = nextDocument
    setDocument(nextDocument)
    setSaveRevision((revision) => revision + 1)
    setSaveState('saved')
    navigate(`/lab?caseId=${encodeURIComponent(caseItem.id)}`, {
      state: {
        caseId: caseItem.id,
        caseTitle: caseItem.title,
        snapshot,
      },
    })
  }

  function focusIssue(check: { nodeId?: string }) {
    if (!check.nodeId) return
    const node = document.nodes.find((item) => item.id === check.nodeId)
    if (!node) return
    replaceDocument(
      (current) => ({
        ...current,
        nodes: markSelectedNode(current.nodes, node.id),
      }),
      false,
    )
    setSelectedNodeId(node.id)
    setSelectedEdgeId(null)
    setHighlightedNodeId(node.id)
    setInspectorOpen(true)
    setToolboxOpen(false)
    void flow.setCenter(node.position.x + 95, node.position.y + 75, {
      zoom: 1.1,
      duration: 400,
    })
    window.setTimeout(() => setHighlightedNodeId(null), 1500)
  }

  function focusNodeForEditing(nodeId: string) {
    replaceDocument(
      (current) => ({
        ...current,
        nodes: markSelectedNode(current.nodes, nodeId),
      }),
      false,
    )
    setSelectedNodeId(nodeId)
    setSelectedEdgeId(null)
    setInspectorOpen(true)
    if (window.matchMedia('(max-width: 1050px)').matches) {
      setToolboxOpen(false)
    }
  }

  function toggleToolbox() {
    const next = !toolboxOpen
    setToolboxOpen(next)
    if (next && window.matchMedia('(max-width: 1050px)').matches) {
      setInspectorOpen(false)
    }
  }

  function toggleInspector() {
    const next = !inspectorOpen
    setInspectorOpen(next)
    if (next && window.matchMedia('(max-width: 1050px)').matches) {
      setToolboxOpen(false)
    }
  }

  const nodeContextValue = {
    focusNodeForEditing,
    highlightedNodeId,
  }
  const saveLabel =
    saveState === 'saving' ? '저장 중' : saveState === 'error' ? '저장 오류' : '저장됨'

  return (
    <DesignNodeEditorContext.Provider value={nodeContextValue}>
      <main className="design-page">
        <header className="design-page-heading">
          <div className="design-heading-copy">
            <p className="eyebrow">RE:TALK / 침묵을 깨는 알고리즘</p>
            <h1>알고리즘 설계실</h1>
            <p>블록을 연결해 나만의 안전한 대응 절차를 만들어 보세요.</p>
          </div>
          <div className="design-case-chip">
            <span>CASE {caseItem.number}</span>
            <strong>{caseItem.title}</strong>
            <CaseIllustrationView
              type={caseItem.illustration}
              className="design-case-chip-illustration"
            />
          </div>
        </header>

        <div className="design-top-actions">
          <button
            className="design-analysis-link"
            type="button"
            onClick={() => setReviewOpen(true)}
          >
            <ClipboardList size={16} aria-hidden="true" />
            문제 분석 다시 보기
          </button>
          <div className="design-top-action-group">
            <button type="button" onClick={undo} disabled={!undoStack.length} aria-label="실행 취소">
              <Undo2 size={16} aria-hidden="true" />
              실행 취소
            </button>
            <button type="button" onClick={redo} disabled={!redoStack.length} aria-label="다시 실행">
              <Redo2 size={16} aria-hidden="true" />
              다시 실행
            </button>
            <span className={`design-save-state is-${saveState}`} role="status">
              {saveState === 'saved' ? <Check size={14} aria-hidden="true" /> : <Save size={14} aria-hidden="true" />}
              {saveLabel}
            </span>
            <button type="button" onClick={saveTemporary}>
              <Save size={16} aria-hidden="true" />
              임시 저장
            </button>
            <button
              className="design-lab-button"
              type="button"
              onClick={goToLab}
              title={
                validation.canRun && !preflightProblems.length
                  ? '현재 순서도를 저장하고 실험용 버전으로 이동'
                  : '블록 내용을 작성하고 판단 경로 및 안전 경로를 구성해 주세요.'
              }
              disabled={!validation.canRun || Boolean(preflightProblems.length)}
            >
              실험실로 이동
              <ArrowRight size={17} aria-hidden="true" />
            </button>
          </div>
        </div>

        {!analysisAvailable && (
          <div className="design-analysis-notice" role="status">
            <span>문제 분석 기록이 아직 없어요. STEP 3의 판단 조건을 가져오려면 먼저 문제 분석실을 진행해 주세요.</span>
            <Link
              to="/analysis"
              state={{ caseId: caseItem.id, caseTitle: caseItem.title }}
            >
              문제 분석실로 이동
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
        )}
        {storageError && (
          <p className="design-storage-error" role="alert">
            {storageError}
          </p>
        )}
        {routeState?.forkFromVersion && (
          <div className="design-analysis-notice" role="status">
            V{routeState.forkFromVersion} 순서도의 복사본을 편집 중이에요. 기존 버전은 그대로 보존돼요.
          </div>
        )}
        {preflightProblems.length > 0 && (
          <div className="design-preflight-notice" role="alert">
            <strong>실험실로 이동하기 전에 확인해 주세요.</strong>
            <ul>
              {preflightProblems.map((issue, index) => (
                <li key={`${issue.nodeId}-${index}`}>
                  <button type="button" onClick={() => focusIssue(issue)}>
                    {issue.message}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="design-workspace">
          <div className={`design-drawer design-drawer--left${toolboxOpen ? ' is-open' : ''}`}>
            <button
              className="design-drawer-close"
              type="button"
              aria-label="블록 도구함 닫기"
              onClick={() => setToolboxOpen(false)}
            >
              <X size={18} aria-hidden="true" />
            </button>
            <DesignToolbox
              conditions={conditions}
              analysisAvailable={analysisAvailable}
              onAddBlock={(blockType) => addNode(blockType)}
              onAddCondition={addImportedCondition}
              onAddBranchAction={addImportedAction}
            />
          </div>

          <section className="design-canvas-section" aria-label="순서도 편집 캔버스">
            <div className="design-canvas-toolbar">
              <button type="button" onClick={toggleToolbox} aria-expanded={toolboxOpen}>
                {toolboxOpen ? <ChevronLeft size={16} /> : <LayoutPanelLeft size={16} />}
                <span>블록 도구함</span>
              </button>
              <span className="design-canvas-hint">
                블록을 끌거나 눌러 추가하고, 연결점을 끌어 선을 연결하세요.
              </span>
              <button type="button" onClick={toggleInspector} aria-expanded={inspectorOpen}>
                <span>속성·점검</span>
                {inspectorOpen ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
              </button>
            </div>
            <div
              className="design-flow-canvas"
              ref={canvasRef}
              onDrop={handleDrop}
              onDragOver={(event) => {
                event.preventDefault()
                event.dataTransfer.dropEffect = 'copy'
              }}
            >
              <ReactFlow
                nodes={document.nodes}
                edges={document.edges}
                nodeTypes={nodeTypes}
                onNodesChange={handleNodesChange}
                onEdgesChange={handleEdgesChange}
                onConnect={handleConnect}
                onReconnect={handleReconnect}
                onNodeClick={() => {
                  restoringHistoryRef.current = false
                  setInspectorOpen(true)
                  if (window.matchMedia('(max-width: 1050px)').matches) {
                    setToolboxOpen(false)
                  }
                }}
                onEdgeClick={() => {
                  restoringHistoryRef.current = false
                }}
                onNodeDragStart={() => rememberGraph('drag', true)}
                onSelectionChange={({ nodes: selectedNodes, edges: selectedEdges }) => {
                  setSelectedNodeId(selectedNodes.at(-1)?.id ?? null)
                  setSelectedEdgeId(selectedEdges.at(-1)?.id ?? null)
                  if (selectedNodes.length > 0) {
                    setInspectorOpen(true)
                    if (window.matchMedia('(max-width: 1050px)').matches) {
                      setToolboxOpen(false)
                    }
                  }
                }}
                onMoveEnd={(_, viewport) => {
                  replaceDocument(
                    (current) => ({
                      ...current,
                      viewport,
                      updatedAt: new Date().toISOString(),
                    }),
                    true,
                  )
                }}
                isValidConnection={(connection) => canConnect(connection)}
                edgesReconnectable
                deleteKeyCode={['Backspace', 'Delete']}
                fitView={!document.viewport}
                fitViewOptions={{ padding: 0.2 }}
                defaultViewport={document.viewport ?? undefined}
                minZoom={0.25}
                maxZoom={1.8}
                panOnDrag
                selectionOnDrag={false}
                proOptions={{ hideAttribution: true }}
              >
                <Background
                  variant={BackgroundVariant.Dots}
                  gap={22}
                  size={1.2}
                  color="#dce0eb"
                />
              </ReactFlow>
              {document.nodes.length === 1 && (
                <div className="design-empty-hint" aria-live="polite">
                  <span><ArrowLeft size={16} aria-hidden="true" /></span>
                  블록을 추가하고 연결해 보세요.
                </div>
              )}
              <div className="design-canvas-controls" aria-label="캔버스 조작">
                <button type="button" onClick={() => void flow.zoomOut()} aria-label="축소">
                  <Minus size={17} aria-hidden="true" />
                </button>
                <button type="button" onClick={() => void flow.zoomIn()} aria-label="확대">
                  <Plus size={17} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => void flow.fitView({ padding: 0.2, duration: 350 })}
                  aria-label="전체 순서도 보기"
                >
                  <Maximize size={16} aria-hidden="true" />
                  <span>전체 보기</span>
                </button>
                <button type="button" onClick={autoArrange}>
                  <ChevronDown size={16} aria-hidden="true" />
                  <span>자동 정렬</span>
                </button>
                <button type="button" className="is-reset" onClick={() => setResetOpen(true)}>
                  <RotateCcw size={15} aria-hidden="true" />
                  <span>전체 초기화</span>
                </button>
              </div>
            </div>
          </section>

          <div className={`design-drawer design-drawer--right${inspectorOpen ? ' is-open' : ''}`}>
            <button
              className="design-drawer-close"
              type="button"
              aria-label="속성 패널 닫기"
              onClick={() => setInspectorOpen(false)}
            >
              <X size={18} aria-hidden="true" />
            </button>
            <DesignInspector
              nodes={document.nodes}
              edges={document.edges}
              selectedNode={selectedNode}
              selectedEdge={selectedEdge}
              conditions={conditions}
              validation={validation}
              onUpdateNode={updateNodeData}
              onDuplicateNode={duplicateNode}
              onDeleteNode={deleteNode}
              onDeleteEdge={deleteEdge}
              onConnectBranch={connectDecisionBranch}
              onImportBranchAction={addImportedAction}
              onSelectCheck={focusIssue}
            />
          </div>
        </div>

        <footer className="design-safety-footer">
          <ShieldCheck size={18} aria-hidden="true" />
          <p>
            실험 중 위험 신호가 있거나 판단하기 어렵다면 언제든 활동을 멈추고 믿을 수 있는 어른에게 도움을 요청할 수 있어요.
          </p>
        </footer>

        {reviewOpen && (
          <DesignReviewPanel
            caseItem={caseItem}
            analysis={analysisAvailable ? analysis : null}
            principles={safetyPrinciples}
            onClose={() => setReviewOpen(false)}
          />
        )}
        {resetOpen && (
          <div
            className="design-confirm-backdrop"
            role="presentation"
            onClick={(event) => {
              if (event.target === event.currentTarget) setResetOpen(false)
            }}
          >
            <section
              className="design-confirm-dialog"
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="design-reset-title"
              aria-describedby="design-reset-description"
            >
              <button
                className="design-icon-button design-confirm-close"
                type="button"
                aria-label="초기화 확인 닫기"
                onClick={() => setResetOpen(false)}
              >
                <X size={19} aria-hidden="true" />
              </button>
              <div className="design-confirm-icon"><RotateCcw size={22} aria-hidden="true" /></div>
              <h2 id="design-reset-title">현재 순서도를 초기화할까요?</h2>
              <p id="design-reset-description">
                이 사건의 편집 중인 순서도만 시작 블록으로 되돌려요. 이전 문제 분석 기록과 저장된 실험 버전은 유지됩니다.
              </p>
              <div>
                <button type="button" onClick={() => setResetOpen(false)}>취소</button>
                <button type="button" className="is-destructive" onClick={resetFlowchart}>
                  순서도 초기화
                </button>
              </div>
            </section>
          </div>
        )}
      </main>
    </DesignNodeEditorContext.Provider>
  )
}
