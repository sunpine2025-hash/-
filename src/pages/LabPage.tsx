import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CircleHelp,
  FlaskConical,
  GitBranch,
  History,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  UserRoundCheck,
} from 'lucide-react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { LabChatPanel, type LabQuickAction } from '../components/lab/LabChatPanel'
import { LabFlowPreview } from '../components/lab/LabFlowPreview'
import { cases } from '../data/cases'
import { getLabRole, getValidationReply } from '../data/labScenarios'
import type {
  AlgorithmSnapshot,
  DecisionBranch,
  DesignFlowNode,
  RepeatBranch,
} from '../types/design'
import type { LabErrorType, LabExperimentRecord, LabMode } from '../types/lab'
import type { LabRouteState } from '../types/design'
import { advanceAlgorithmExecution, getAlgorithmNextEdge } from '../utils/algorithmRuntime'
import {
  createLabExperiment,
  isReusableExperimentStatus,
  loadLabExperiments,
  saveLabExperiment,
  clearLabExperiments,
  stopOpenLabExperiments,
} from '../utils/labExperimentStorage'
import { loadAlgorithmDesign } from '../utils/algorithmDesignStorage'
import { createInitialLabMessages } from '../data/labScenarios'
import { checkOllamaConnection, generateLocalReply, OllamaServiceError, validateStudentMessage } from '../services/ollamaService'
import { validateAlgorithm } from '../utils/algorithmValidation'
import '../styles/design.css'
import '../styles/lab.css'

function makeMessage(
  input: Omit<LabExperimentRecord['messages'][number], 'id' | 'createdAt'>,
) {
  return {
    ...input,
    id: `lab-message-${globalThis.crypto?.randomUUID?.() ?? Date.now()}`,
    createdAt: new Date().toISOString(),
  }
}

function messageForAction(content: string, isPrivate = true) {
  return makeMessage({
    kind: 'action',
    source: 'action',
    sender: '가상 행동 기록',
    content,
    isPrivate,
  })
}

function waitBriefly(signal: AbortSignal) {
  return new Promise<boolean>((resolve) => {
    if (signal.aborted) {
      resolve(false)
      return
    }
    const timer = window.setTimeout(() => {
      signal.removeEventListener('abort', abort)
      resolve(true)
    }, 500)
    const abort = () => {
      window.clearTimeout(timer)
      resolve(false)
    }
    signal.addEventListener('abort', abort, { once: true })
  })
}

function activeNodeFor(
  snapshot: AlgorithmSnapshot | null,
  record: LabExperimentRecord | null,
): DesignFlowNode | null {
  if (!snapshot || !record?.executionState.activeNodeId) return null
  return (
    snapshot.nodes.find((node) => node.id === record.executionState.activeNodeId) ??
    null
  )
}

function nodeLabel(node: DesignFlowNode | null) {
  if (!node) return null
  const labels: Record<DesignFlowNode['data']['blockType'], string> = {
    start: '시작',
    action: '실행',
    decision: '판단',
    repeat: '반복',
    help: '도움 요청',
    support: '지원',
    end: '종료',
  }
  return labels[node.data.blockType]
}

function nodeContent(node: DesignFlowNode | null) {
  if (!node) return ''
  if (node.data.safetyGate) {
    return '위험 신호가 있거나 안전한지 확실하지 않은가요?'
  }
  return node.data.content.trim()
}

function connectionLabel(status: 'checking' | 'connected' | 'failed', mode: LabMode) {
  if (status === 'checking') return 'AI 연결 확인 중'
  if (status === 'failed') return 'AI 연결 실패'
  return mode === 'free' ? '로컬 AI 연결됨' : '고정 시나리오 모드'
}

export function LabPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const routeState = location.state as LabRouteState | null
  const caseId = routeState?.caseId ?? searchParams.get('caseId')
  const caseItem = cases.find((candidate) => candidate.id === caseId) ?? null
  const routeSnapshot =
    routeState &&
    routeState.caseId === caseItem?.id &&
    routeState.snapshot?.caseId === caseItem?.id
      ? routeState.snapshot
      : null
  const loadedDesign = useMemo(
    () => (caseItem ? loadAlgorithmDesign(caseItem) : null),
    [caseItem],
  )
  const snapshots = useMemo(() => {
    const saved = [...(loadedDesign?.document.snapshots ?? [])]
    if (routeSnapshot && !saved.some((snapshot) => snapshot.id === routeSnapshot.id)) {
      saved.push(routeSnapshot)
    }
    return saved.sort((left, right) => left.version - right.version)
  }, [loadedDesign, routeSnapshot])
  const requestedVersion = Number(searchParams.get('version'))
  const selectedSnapshot =
    snapshots.find((snapshot) => snapshot.version === requestedVersion) ??
    (routeSnapshot &&
    !searchParams.has('version') &&
    snapshots.some((snapshot) => snapshot.id === routeSnapshot.id)
      ? routeSnapshot
      : snapshots.at(-1) ?? null)
  const [connectionStatus, setConnectionStatus] = useState<
    'checking' | 'connected' | 'failed'
  >('checking')
  const [connectionMessage, setConnectionMessage] = useState('')
  const [mode, setMode] = useState<LabMode>('validation')
  const [recordOverride, setRecordOverride] = useState<{
    snapshotId: string
    record: LabExperimentRecord | null
  } | null>(null)
  const experimentRef = useRef<LabExperimentRecord | null>(null)
  const activeRequestRef = useRef<AbortController | null>(null)
  const [isThinking, setIsThinking] = useState(false)
  const [storageError, setStorageError] = useState('')
  const [inputError, setInputError] = useState('')
  const [historyRevision, setHistoryRevision] = useState(0)
  const [statusNotice, setStatusNotice] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    void checkOllamaConnection(controller.signal)
      .then((available) => {
        if (controller.signal.aborted) return
        if (available) {
          setConnectionStatus('connected')
          return
        }
        setConnectionStatus('failed')
        setMode('validation')
        setConnectionMessage(
          'qwen3:1.7b 모델을 찾지 못해 고정 시나리오 모드로 사용할 수 있어요.',
        )
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        setConnectionStatus('failed')
        setMode('validation')
        setConnectionMessage(
          error instanceof OllamaServiceError
            ? `${error.message} 고정 시나리오 모드로 사용할 수 있어요.`
            : '로컬 AI에 연결할 수 없어 고정 시나리오 모드로 전환했어요.',
        )
      })
    return () => controller.abort()
  }, [caseItem?.id])

  useEffect(
    () => () => {
      activeRequestRef.current?.abort()
      activeRequestRef.current = null
    },
    [],
  )

  const selectedCaseId = caseItem?.id ?? null
  const selectedAlgorithmId = selectedSnapshot?.algorithmId ?? null
  const selectedAlgorithmVersion = selectedSnapshot?.version ?? null
  const history = useMemo(() => {
    if (
      !selectedCaseId ||
      !selectedAlgorithmId ||
      selectedAlgorithmVersion === null
    ) {
      return { records: [], error: null }
    }
    return loadLabExperiments(
      selectedCaseId,
      selectedAlgorithmId,
      selectedAlgorithmVersion,
    )
    // localStorage is external state; refresh its snapshot after each saved record.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [
    selectedAlgorithmId,
    selectedAlgorithmVersion,
    selectedCaseId,
    historyRevision,
  ])
  const loadedExperiment =
    history.records.find(
      (record) =>
        isReusableExperimentStatus(record.status) && record.endedAt === null,
    ) ??
    history.records[0] ??
    null
  const restoredExperiment =
    loadedExperiment?.status === 'running' && loadedExperiment.endedAt === null
      ? {
          ...loadedExperiment,
          status: 'paused' as const,
          executionState: {
            ...loadedExperiment.executionState,
            status: 'paused' as const,
            safePauseReason: '이전 실험을 불러왔어요. 현재 단계부터 계속할 수 있어요.',
          },
        }
      : loadedExperiment
  const experiment =
    recordOverride &&
    selectedSnapshot &&
    recordOverride.snapshotId === selectedSnapshot.id
      ? recordOverride.record
      : restoredExperiment

  useEffect(() => {
    experimentRef.current = experiment
  }, [experiment])

  const visibleStorageError = history.error ?? storageError
  const currentNode = activeNodeFor(selectedSnapshot, experiment)
  const validation = useMemo(
    () =>
      selectedSnapshot
        ? validateAlgorithm(selectedSnapshot.nodes, selectedSnapshot.edges)
        : null,
    [selectedSnapshot],
  )
  const isRunning = experiment?.status === 'running' && !experiment.endedAt
  const isActive = isRunning && Boolean(currentNode)
  const role = caseItem ? getLabRole(caseItem.id) : null
  const chatMessages = experiment?.messages ?? (
    caseItem ? createInitialLabMessages(caseItem) : []
  )
  const activeAction = currentNode
    ? `${nodeLabel(currentNode)}${nodeContent(currentNode) ? ` · ${nodeContent(currentNode)}` : ''}`
    : null
  const actionGuidance: Record<string, string> = {
    start: '알고리즘 실행을 시작하세요.',
    decision: '상황을 확인하고 조건을 선택하세요.',
    action: '가상 단톡방에 메시지를 입력해 보세요.',
    help: '도움을 요청할 대상을 선택하세요.',
    support: '피해 친구의 의사를 존중하는 가상 지원 행동을 선택하세요.',
    repeat: '반복 조건을 확인하고 경로를 선택하세요.',
    end: '실험 결과를 확인하세요.',
  }
  const canSendMessage =
    Boolean(isActive && currentNode?.data.blockType === 'action') &&
    (mode === 'validation' || connectionStatus === 'connected')
  const composerHint = canSendMessage
    ? '현재 실행 블록에서만 가상 단톡방에 메시지를 보낼 수 있어요.'
    : currentNode?.data.blockType === 'action' && mode === 'free' && connectionStatus !== 'connected'
      ? '로컬 AI 연결이 확인되지 않아 메시지 전송을 사용할 수 없어요. 검증 모드로 전환해 주세요.'
      : currentNode && currentNode.data.blockType !== 'action'
        ? `${nodeLabel(currentNode)} 단계에서는 메시지를 보내지 않아요. 해당 단계의 선택을 먼저 완료하세요.`
        : '실험을 시작하고 메시지 입력이 가능한 실행 블록에 도달하면 입력창이 활성화돼요.'

  function persist(next: LabExperimentRecord) {
    experimentRef.current = next
    if (selectedSnapshot) {
      setRecordOverride({ snapshotId: selectedSnapshot.id, record: next })
    }
    const error = saveLabExperiment(next)
    setStorageError(error ?? '')
    setHistoryRevision((revision) => revision + 1)
  }

  function changeVersion(value: string) {
    if (!caseItem) return
    const next = new URLSearchParams(searchParams)
    next.set('caseId', caseItem.id)
    next.set('version', value)
    setSearchParams(next)
  }

  function startNewExperiment() {
    if (!caseItem || !selectedSnapshot || !validation?.canRun) return
    activeRequestRef.current?.abort()
    activeRequestRef.current = null
    setIsThinking(false)
    setInputError('')
    setStatusNotice('')
    const next = createLabExperiment(
      caseItem,
      selectedSnapshot,
      mode,
      createInitialLabMessages(caseItem),
    )
    if (!next.executionState.activeNodeId) {
      setStorageError('시작 블록을 찾지 못해 실험을 시작할 수 없어요.')
      return
    }
    const stopError = stopOpenLabExperiments(
      caseItem.id,
      selectedSnapshot.algorithmId,
    )
    if (stopError) {
      setStorageError(stopError)
      return
    }
    persist(next)
  }

  function resumeExperiment() {
    const latest = experimentRef.current
    if (
      !latest ||
      latest.status !== 'paused' ||
      latest.errorType !== null ||
      latest.executionState.activeNodeId === null
    ) {
      return
    }
    persist({
      ...latest,
      status: 'running',
      executionState: {
        ...latest.executionState,
        status: 'running',
        safePauseReason: null,
        updatedAt: new Date().toISOString(),
      },
      updatedAt: new Date().toISOString(),
    })
  }

  function transition(
    branch?: DecisionBranch | RepeatBranch,
    action?: LabExperimentRecord['actions'][number],
  ) {
    const latest = experimentRef.current
    if (!latest || !selectedSnapshot || latest.status !== 'running') return
    const nodeId = latest.executionState.activeNodeId
    const current = selectedSnapshot.nodes.find((node) => node.id === nodeId)
    if (!current) {
      const now = new Date().toISOString()
      persist({
        ...latest,
        status: 'paused',
        errorNodeId: nodeId,
        errorType: 'missing-path',
        executionState: {
          ...latest.executionState,
          status: 'paused',
          safePauseReason: '현재 블록을 찾을 수 없어 실험을 멈췄어요.',
          updatedAt: now,
        },
        messages: [
          ...latest.messages,
          messageForAction('알고리즘이 멈췄어요. 현재 블록을 찾을 수 없습니다.', false),
        ],
        updatedAt: now,
      })
      return
    }

    const nextEdge = getAlgorithmNextEdge(
      selectedSnapshot,
      current.id,
      branch,
      latest.executionState.repeatCounts,
    )
    const nextState = advanceAlgorithmExecution(
      latest.executionState,
      selectedSnapshot,
      branch,
    )
    const now = new Date().toISOString()
    const selectedBranches =
      branch && ['decision', 'repeat'].includes(current.data.blockType)
        ? [...latest.selectedBranches, { nodeId: current.id, branch, createdAt: now }]
        : latest.selectedBranches
    const actions = action ? [...latest.actions, action] : latest.actions

    if (nextState.status === 'paused') {
      const safetyRouteMissing = Boolean(
        current.data.safetyGate && branch !== 'no',
      )
      const errorType: LabErrorType = safetyRouteMissing
        ? 'safety-route'
        : 'missing-path'
      const errorMessage = safetyRouteMissing
        ? '안전 도움 경로가 연결되지 않아 진행을 멈췄어요. 직접 개입하지 말고 알고리즘을 다시 살펴보세요.'
        : '현재 상황에 연결된 다음 단계가 없습니다. 내가 설계한 순서도를 다시 살펴보세요.'
      const next = {
        ...latest,
        status: 'paused' as const,
        executionState: nextState,
        selectedBranches,
        actions,
        errorNodeId: current.id,
        errorType,
        safetyStopped: latest.safetyStopped || safetyRouteMissing,
        messages: [...latest.messages, messageForAction(errorMessage, false)],
        updatedAt: now,
      }
      persist(next)
      return
    }

    let messages = latest.messages
    if (action) {
      messages = [
        ...messages,
        messageForAction(action.content, action.isPrivate),
      ]
    }
    if (nextState.status === 'completed') {
      messages = [
        ...messages,
        messageForAction('실험이 종료되었어요. 선택한 경로와 실행 기록을 확인해 보세요.', false),
      ]
      persist({
        ...latest,
        status: 'completed',
        endedAt: now,
        endReason: 'completed',
        executionState: nextState,
        selectedBranches,
        traversedEdgeIds: nextEdge
          ? [...latest.traversedEdgeIds, nextEdge.id]
          : latest.traversedEdgeIds,
        actions,
        messages,
        errorNodeId: null,
        errorType: null,
        updatedAt: now,
      })
      return
    }

    persist({
      ...latest,
      executionState: nextState,
      selectedBranches,
      traversedEdgeIds: nextEdge
        ? [...latest.traversedEdgeIds, nextEdge.id]
        : latest.traversedEdgeIds,
      actions,
      messages,
      errorNodeId: null,
      errorType: null,
      updatedAt: now,
    })
  }

  function stopExperiment() {
    activeRequestRef.current?.abort()
    activeRequestRef.current = null
    setIsThinking(false)
    const latest = experimentRef.current
    if (!latest || latest.endedAt) return
    const now = new Date().toISOString()
    const action = {
      nodeId: latest.executionState.activeNodeId,
      action: 'stop' as const,
      content: '활동 중단을 선택했어요. 실제 신고나 외부 메시지는 전송되지 않았어요.',
      createdAt: now,
      isPrivate: true,
    }
    persist({
      ...latest,
      status: 'stopped',
      endedAt: now,
      endReason: 'safety-stop',
      safetyStopped: true,
      executionState: {
        ...latest.executionState,
        status: 'stopped',
        safePauseReason: '학생이 안전을 위해 실험을 중단했어요.',
        updatedAt: now,
      },
      actions: [...latest.actions, action],
      messages: [
        ...latest.messages,
        messageForAction(action.content, true),
      ],
      updatedAt: now,
    })
  }

  function finishIncompleteExperiment() {
    const latest = experimentRef.current
    if (!latest || latest.status !== 'paused') return
    const now = new Date().toISOString()
    const safetyStopped = latest.safetyStopped || latest.errorType === 'safety-route'
    persist({
      ...latest,
      status: 'stopped',
      endedAt: now,
      endReason: safetyStopped ? 'safety-stop' : 'missing-path',
      safetyStopped,
      executionState: {
        ...latest.executionState,
        status: 'stopped',
        updatedAt: now,
      },
      messages: [
        ...latest.messages,
        messageForAction('이 실험은 완료 처리되지 않았어요.', false),
      ],
      updatedAt: now,
    })
  }

  function recordAction(
    action: LabQuickAction,
    content: string,
    isPrivate = true,
  ) {
    const latest = experimentRef.current
    if (!latest || latest.status !== 'running') return
    const now = new Date().toISOString()
    const studentAction: LabExperimentRecord['actions'][number] = {
      nodeId: latest.executionState.activeNodeId,
      action,
      content,
      createdAt: now,
      isPrivate,
    }
    const actionMessage = messageForAction(content, isPrivate)
    const matchesNode =
      (action === 'observe' && currentNode?.data.blockType === 'action') ||
      (action === 'support' && currentNode?.data.blockType === 'support') ||
      (action === 'help' && currentNode?.data.blockType === 'help')

    if (matchesNode) {
      transition(undefined, studentAction)
      return
    }
    persist({
      ...latest,
      actions: [...latest.actions, studentAction],
      messages: [...latest.messages, actionMessage],
      updatedAt: now,
    })
  }

  function handleQuickAction(action: LabQuickAction) {
    if (action === 'stop') {
      stopExperiment()
      return
    }
    if (action === 'help' && currentNode?.data.blockType !== 'help') {
      stopExperiment()
      return
    }
    const contentByAction: Record<Exclude<LabQuickAction, 'stop'>, string> = {
      observe: '상황을 조금 더 관찰하는 가상 행동을 기록했어요.',
      support: '피해 학생의 의사를 존중하는 개인적인 지지 행동을 선택했어요.',
      help: '교사나 믿을 수 있는 어른에게 도움을 요청하는 가상 행동을 선택했어요. 실제 전송은 없어요.',
    }
    recordAction(action, contentByAction[action], true)
  }

  function sendStudentMessage(message: string) {
    const validationMessage = validateStudentMessage(message)
    if (validationMessage) {
      setInputError(validationMessage)
      return false
    }
    const latest = experimentRef.current
    if (
      !latest ||
      latest.status !== 'running' ||
      currentNode?.data.blockType !== 'action' ||
      activeRequestRef.current
    ) {
      return false
    }

    const controller = new AbortController()
    activeRequestRef.current = controller
    setInputError('')
    setIsThinking(true)
    const studentMessage = makeMessage({
      kind: 'student',
      source: 'action',
      sender: '나 (목격자)',
      avatar: 'violet',
      content: message,
    })
    const action = {
      nodeId: currentNode.id,
      action: 'message' as const,
      content: message,
      createdAt: studentMessage.createdAt,
      isPrivate: false,
    }
    persist({
      ...latest,
      messages: [...latest.messages, studentMessage],
      actions: [...latest.actions, action],
      updatedAt: studentMessage.createdAt,
    })

    const experimentId = latest.id
    const responseIndex = latest.actions.filter(
      (entry) => entry.action === 'message',
    ).length
    const selectedMode = mode

    void (async () => {
      let reply: string
      let source: 'ollama' | 'fallback' = 'fallback'
      try {
        if (selectedMode === 'free') {
          if (connectionStatus !== 'connected') {
            throw new OllamaServiceError(
              '로컬 AI 연결이 확인되지 않았어요.',
              'unavailable',
            )
          }
          reply = await generateLocalReply(
            {
              caseId: caseItem?.id ?? '',
              caseTitle: caseItem?.title ?? '',
              roomName: caseItem?.roomName ?? '',
              riskSignal: caseItem?.riskSignal ?? '',
              activeStep: activeAction ?? '학생의 실행 행동',
              recentMessages: latest.messages,
              studentMessage: message,
            },
            controller.signal,
          )
          source = 'ollama'
        } else {
          const canShowTyping = await waitBriefly(controller.signal)
          if (!canShowTyping) return
          reply = getValidationReply(caseItem?.id ?? '', responseIndex)
        }
      } catch (error) {
        if (controller.signal.aborted) return
        if (
          error instanceof OllamaServiceError &&
          ['unavailable', 'timeout'].includes(error.kind)
        ) {
          setConnectionStatus('failed')
          setMode('validation')
          setConnectionMessage(
            '로컬 AI 연결이 끊겨 고정 시나리오 모드로 전환했어요.',
          )
        } else {
          setMode('validation')
          setStatusNotice(
            'AI 응답이 안전 기준을 통과하지 못해 사전 작성된 중립 응답으로 바꿨어요.',
          )
        }
        reply = getValidationReply(caseItem?.id ?? '', responseIndex)
      }

      if (
        controller.signal.aborted ||
        experimentRef.current?.id !== experimentId
      ) {
        return
      }
      const current = experimentRef.current
      const friend = role
      if (!current || !friend) return
      const friendMessage = makeMessage({
        kind: 'character',
        source,
        sender: friend.name,
        avatar: friend.avatar,
        content: reply,
      })
      const next = {
        ...current,
        localAiUsed: current.localAiUsed || source === 'ollama',
        messages: [...current.messages, friendMessage],
        updatedAt: friendMessage.createdAt,
      }
      persist(next)
      transition()
    })()
      .catch(() => {
        if (!controller.signal.aborted) {
          setStatusNotice('대화 응답을 처리하지 못했어요. 고정 시나리오 모드를 이용해 주세요.')
        }
      })
      .finally(() => {
        if (activeRequestRef.current === controller) {
          activeRequestRef.current = null
          setIsThinking(false)
        }
      })
    return true
  }

  function resetExperimentHistory() {
    if (!caseItem || !selectedSnapshot) return
    const confirmed = window.confirm(
      '이 사건의 모든 실험 기록을 초기화할까요? 저장된 알고리즘과 이전 학습 데이터는 유지됩니다.',
    )
    if (!confirmed) return
    activeRequestRef.current?.abort()
    activeRequestRef.current = null
    setIsThinking(false)
    const error = clearLabExperiments(caseItem.id, selectedSnapshot.algorithmId)
    setStorageError(error ?? '')
    if (!error) {
      experimentRef.current = null
      setRecordOverride({
        snapshotId: selectedSnapshot.id,
        record: null,
      })
      setHistoryRevision((revision) => revision + 1)
    }
  }

  function openDesign(forkVersion = false) {
    if (!caseItem) {
      navigate('/design')
      return
    }
    navigate('/design', {
      state: {
        caseId: caseItem.id,
        caseTitle: caseItem.title,
        ...(forkVersion && selectedSnapshot
          ? { forkFromVersion: selectedSnapshot.version }
          : {}),
      },
    })
  }

  if (!caseItem) {
    return (
      <main className="lab-page">
        <section className="lab-empty-state">
          <FlaskConical size={26} aria-hidden="true" />
          <h1>사건을 먼저 선택해 주세요.</h1>
          <p>사건 탐구실에서 사건을 선택한 뒤 설계한 알고리즘을 불러올 수 있어요.</p>
          <Link className="lab-primary-link" to="/">
            사건 탐구실로 이동 <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </section>
      </main>
    )
  }

  if (!selectedSnapshot || !validation) {
    return (
      <main className="lab-page">
        <Link className="lab-back-link" to="/design" state={{ caseId, caseTitle: caseItem.title }}>
          <ArrowLeft size={16} aria-hidden="true" /> 알고리즘 설계실로 이동
        </Link>
        <section className="lab-empty-state">
          <FlaskConical size={26} aria-hidden="true" />
          <h1>저장된 알고리즘이 없어요.</h1>
          <p>이 사건의 순서도를 설계실에서 만들고 실험용 버전으로 저장해 주세요.</p>
          <button type="button" className="lab-primary-link" onClick={() => openDesign()}>
            알고리즘 설계실로 이동 <ArrowRight size={16} aria-hidden="true" />
          </button>
        </section>
      </main>
    )
  }

  const decisionBranches: Array<{ value: DecisionBranch; label: string }> = [
    { value: 'yes', label: '예' },
    { value: 'no', label: '아니오' },
    { value: 'uncertain', label: '판단하기 어려워요' },
  ]
  const repeatBranches: Array<{ value: RepeatBranch; label: string }> = [
    { value: 'repeat', label: '조건을 다시 확인하기' },
    { value: 'exit', label: '반복을 마치고 다음 단계로' },
  ]
  const currentRepeatCount =
    currentNode && experiment
      ? experiment.executionState.repeatCounts[currentNode.id] ?? 0
      : 0
  const statusText = connectionLabel(connectionStatus, mode)
  const activeHistory = history.records.slice(0, 5)

  return (
    <main className="lab-page">
      <div className="lab-page-heading">
        <div>
          <p className="eyebrow">RE:TALK / 침묵을 깨는 알고리즘</p>
          <h1>AI 실험실</h1>
          <p>내가 설계한 알고리즘을 가상 단톡방에서 직접 실행하고 점검해 보세요.</p>
        </div>
        <div className="lab-case-summary">
          <span>CASE {caseItem.number}</span>
          <strong>{caseItem.title}</strong>
          <span className="lab-version-badge">V{selectedSnapshot.version}</span>
        </div>
      </div>

      <div className={`lab-connection-status is-${connectionStatus}`} role="status" aria-live="polite">
        <span className="lab-connection-indicator" aria-hidden="true" />
        <strong>{statusText}</strong>
        {connectionStatus === 'connected' && (
          <span>qwen3:1.7b · 로컬 기기</span>
        )}
      </div>
      {connectionMessage && (
        <p className="lab-connection-message" role="status">{connectionMessage}</p>
      )}

      <section className="lab-mode-selector" aria-label="실험 모드 선택">
        <div>
          <p className="lab-panel-kicker">실험 방식</p>
          <h2>어떤 방식으로 실행할까요?</h2>
        </div>
        <div className="lab-mode-options">
          <button
            type="button"
            className={mode === 'validation' ? 'is-selected' : ''}
            aria-pressed={mode === 'validation'}
            disabled={Boolean(isRunning)}
            onClick={() => setMode('validation')}
          >
            <ShieldCheck size={17} aria-hidden="true" />
            검증 모드
            <small>고정된 안전 시나리오</small>
          </button>
          <button
            type="button"
            className={mode === 'free' ? 'is-selected' : ''}
            aria-pressed={mode === 'free'}
            disabled={Boolean(isRunning) || connectionStatus !== 'connected'}
            onClick={() => setMode('free')}
            title={
              connectionStatus === 'connected'
                ? '로컬 Ollama로 자유 탐구'
                : '로컬 AI 연결이 확인되어야 사용할 수 있어요.'
            }
          >
            <CircleHelp size={17} aria-hidden="true" />
            자유 탐구 모드
            <small>실제 로컬 Ollama 사용</small>
          </button>
        </div>
      </section>

      {statusNotice && (
        <p className="lab-status-notice" role="status">{statusNotice}</p>
      )}
      {visibleStorageError && (
        <p className="lab-status-notice is-error" role="alert">{visibleStorageError}</p>
      )}
      {inputError && (
        <p className="lab-status-notice is-error" role="alert">{inputError}</p>
      )}

      <section className="lab-workspace" aria-label="알고리즘 실험">
        <div className="lab-execution-column">
          <section className="lab-execution-card" aria-labelledby="lab-execution-title">
            <header className="lab-section-heading">
              <div>
                <p className="lab-panel-kicker">ALGORITHM RUN</p>
                <h2 id="lab-execution-title">알고리즘 실행</h2>
              </div>
              <label className="lab-version-select">
                <span>저장 버전</span>
                <select
                  aria-label="알고리즘 버전 선택"
                  value={selectedSnapshot.version}
                  disabled={Boolean(isRunning)}
                  onChange={(event) => changeVersion(event.target.value)}
                >
                  {snapshots.map((snapshot) => (
                    <option key={snapshot.id} value={snapshot.version}>
                      V{snapshot.version}
                    </option>
                  ))}
                </select>
              </label>
            </header>

            <div className="lab-graph-meta">
              <span>{selectedSnapshot.nodes.length}개 블록</span>
              <span>{selectedSnapshot.edges.length}개 연결선</span>
              <span>{experiment?.traversedEdgeIds.length ?? 0}개 경로 실행</span>
            </div>
            <LabFlowPreview snapshot={selectedSnapshot} experiment={experiment} />

            <div className="lab-flow-legend" aria-label="순서도 상태 표시">
              <span><i className="is-current" /> 현재 실행</span>
              <span><i className="is-complete"><Check size={10} /></i> 실행 완료</span>
              <span><i className="is-warning" /> 경로 누락</span>
              {experiment?.safetyStopped && <span><i className="is-safe-stop" /> 안전 중단</span>}
            </div>

            <div className="lab-current-step" aria-live="polite">
              <div className="lab-step-heading">
                <span className="lab-step-icon">
                  {currentNode?.data.blockType === 'decision' ? (
                    <GitBranch size={18} aria-hidden="true" />
                  ) : currentNode?.data.blockType === 'help' ? (
                    <UserRoundCheck size={18} aria-hidden="true" />
                  ) : (
                    <Play size={18} aria-hidden="true" />
                  )}
                </span>
                <div>
                  <p>{nodeLabel(currentNode) ?? '실험 대기'}</p>
                  <h3>{nodeContent(currentNode) || '실험을 시작하고 순서도를 따라가 보세요.'}</h3>
                  <p className="lab-step-instruction">
                    {currentNode ? actionGuidance[currentNode.data.blockType] : '알고리즘 실행을 시작하세요.'}
                  </p>
                </div>
              </div>

              {experiment?.errorType && experiment.status === 'paused' ? (
                <div className={`lab-run-error${experiment.errorType === 'safety-route' ? ' is-safety' : ''}`} role="alert">
                  <AlertTriangle size={18} aria-hidden="true" />
                  <div>
                    <strong>{experiment.errorType === 'safety-route' ? '안전 경로를 확인해 주세요.' : '알고리즘이 멈췄어요.'}</strong>
                    <p>
                      {experiment.errorType === 'safety-route'
                        ? '안전 관련 분기에 연결된 도움 요청 경로가 없습니다.'
                        : '현재 상황에 연결된 다음 단계가 없습니다. 내가 설계한 순서도를 다시 살펴보세요.'}
                    </p>
                    <div className="lab-error-actions">
                      <button type="button" onClick={() => setStatusNotice(`실행 기록 ${experiment.executionState.visitedNodeIds.length}개 단계 · 경로 ${experiment.traversedEdgeIds.length}개를 확인했어요.`)}>
                        <History size={14} aria-hidden="true" /> 실행 기록 확인
                      </button>
                      <button type="button" onClick={() => openDesign(true)}>
                        알고리즘 수정하기 <ArrowRight size={14} aria-hidden="true" />
                      </button>
                      <button type="button" onClick={finishIncompleteExperiment}>
                        실험 종료
                      </button>
                    </div>
                  </div>
                </div>
              ) : experiment?.status === 'completed' ? (
                <div className="lab-run-complete" role="status">
                  <Check size={18} aria-hidden="true" />
                  <div>
                    <strong>실험을 완료했어요.</strong>
                    <p>
                      {experiment.executionState.visitedNodeIds.length}개 블록과{' '}
                      {experiment.traversedEdgeIds.length}개 경로를 따라 실행했어요.
                    </p>
                    <Link
                      className="lab-debug-link"
                      to={`/debug?caseId=${encodeURIComponent(caseItem.id)}&version=${experiment.version}&experimentId=${encodeURIComponent(experiment.id)}`}
                    >
                      알고리즘 점검하기 <ArrowRight size={14} aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              ) : experiment?.status === 'stopped' ? (
                <div className="lab-run-paused" role="status">
                  <ShieldAlert size={18} aria-hidden="true" />
                  <span>
                    {experiment.safetyStopped
                      ? '안전을 위해 실험을 중단했어요. 실제 신고나 외부 메시지는 전송되지 않았어요.'
                      : '실험이 종료되었어요. 완료된 사건 수에는 반영되지 않아요.'}
                  </span>
                  <Link
                    className="lab-debug-link"
                    to={`/debug?caseId=${encodeURIComponent(caseItem.id)}&version=${experiment.version}&experimentId=${encodeURIComponent(experiment.id)}`}
                  >
                    알고리즘 점검하기 <ArrowRight size={14} aria-hidden="true" />
                  </Link>
                </div>
              ) : experiment?.status === 'paused' ? (
                <div className="lab-run-paused" role="status">
                  <Pause size={18} aria-hidden="true" />
                  <span>{experiment.executionState.safePauseReason ?? '실험이 일시 중단되었어요.'}</span>
                  <button type="button" onClick={resumeExperiment}>계속하기</button>
                </div>
              ) : currentNode?.data.blockType === 'decision' ? (
                <div className="lab-choice-grid" aria-label="판단 결과 선택">
                  {decisionBranches.map((branch) => (
                    <button
                      type="button"
                      key={branch.value}
                      className={`lab-branch-choice is-${branch.value}`}
                      onClick={() => transition(branch.value)}
                      disabled={!isRunning}
                    >
                      {branch.label}
                    </button>
                  ))}
                </div>
              ) : currentNode?.data.blockType === 'repeat' ? (
                <div className="lab-repeat-controls">
                  <p>
                    반복 확인: {currentNode.data.repeatCondition?.trim() || '반복 조건이 작성되지 않았어요.'}
                    {' · '}멈추는 조건: {currentNode.data.repeatExitCondition?.trim() || '아직 작성되지 않았어요.'}
                    {' · '}최대 {currentNode.data.maxRepeat ?? 1}회 · 현재 {currentRepeatCount}회
                  </p>
                  <div className="lab-choice-grid">
                    {repeatBranches.map((branch) => (
                      <button
                        type="button"
                        key={branch.value}
                        className={`lab-branch-choice is-${branch.value}`}
                        onClick={() => transition(branch.value)}
                        disabled={!isRunning}
                      >
                        {branch.label}
                      </button>
                    ))}
                  </div>
                  <small>같은 사람에게 계속 설득을 요구하지 말고 상황 확인이나 안전한 대안 점검에만 반복을 사용해요.</small>
                </div>
              ) : currentNode?.data.blockType === 'start' ? (
                <button
                  type="button"
                  className="lab-primary-button"
                  onClick={() => transition()}
                  disabled={!isRunning}
                >
                  <Play size={16} aria-hidden="true" /> 실험 시작
                </button>
              ) : currentNode?.data.blockType === 'help' ? (
                <div className="lab-help-note">
                  <p>교육용 모의 행동이에요. 실제 신고나 메시지 전송은 하지 않습니다.</p>
                  <button type="button" className="lab-primary-button" onClick={() => handleQuickAction('help')}>
                    <UserRoundCheck size={16} aria-hidden="true" /> 가상 도움 요청 실행
                  </button>
                </div>
              ) : currentNode?.data.blockType === 'support' ? (
                <button
                  type="button"
                  className="lab-primary-button"
                  onClick={() => handleQuickAction('support')}
                  disabled={!isRunning}
                >
                  <Check size={16} aria-hidden="true" /> 가상 지지 행동 실행
                </button>
              ) : currentNode?.data.blockType === 'end' ? (
                <button
                  type="button"
                  className="lab-primary-button"
                  onClick={() => transition()}
                  disabled={!isRunning}
                >
                  <Check size={16} aria-hidden="true" /> 실험 완료
                </button>
              ) : !experiment ? (
                <button
                  type="button"
                  className="lab-primary-button"
                  onClick={startNewExperiment}
                  disabled={!validation.canRun}
                >
                  <Play size={16} aria-hidden="true" /> 실험 시작
                </button>
              ) : null}

              {experiment?.status !== 'running' && experiment?.status !== 'paused' && (
                <button
                  type="button"
                  className="lab-secondary-button"
                  onClick={startNewExperiment}
                  disabled={!validation.canRun}
                >
                  <RotateCcw size={15} aria-hidden="true" /> 다시 실행
                </button>
              )}
              {experiment && (
                <p className="lab-run-meta">
                  실행 ID {experiment.id.slice(-8)} · {experiment.localAiUsed ? '로컬 AI 응답 포함' : '로컬 AI 응답 없음'}
                </p>
              )}
            </div>

            {!validation.canRun && (
              <div className="lab-blocking-checks" role="alert">
                <AlertTriangle size={17} aria-hidden="true" />
                <div>
                  <strong>안전 점검을 통과해야 실험을 시작할 수 있어요.</strong>
                  {validation.checks
                    .filter((check) => check.severity === 'error')
                    .map((check) => <p key={check.id}>{check.message}</p>)}
                </div>
              </div>
            )}
          </section>
        </div>

        <LabChatPanel
          caseItem={caseItem}
          roleName={role?.name ?? '가상 친구'}
          mode={mode}
          messages={chatMessages}
          activeAction={activeAction}
          canSend={canSendMessage}
          composerHint={composerHint}
          isThinking={isThinking}
          isActive={Boolean(isActive)}
          onSend={sendStudentMessage}
          onQuickAction={handleQuickAction}
          onStop={stopExperiment}
        />
      </section>

      <section className="lab-history-card" aria-labelledby="lab-history-title">
        <header>
          <div>
            <p className="lab-panel-kicker">RUN HISTORY</p>
            <h2 id="lab-history-title">실행 기록</h2>
          </div>
          <button type="button" className="lab-clear-history" onClick={resetExperimentHistory}>
            이 사건 기록 초기화
          </button>
        </header>
        {activeHistory.length ? (
          <ol className="lab-history-list">
            {activeHistory.map((item) => (
              <li key={item.id}>
                <span className={`lab-history-state is-${item.status}`}>
                  {item.status === 'completed'
                    ? '완료'
                    : item.safetyStopped
                      ? '안전 중단'
                      : item.status === 'paused'
                        ? '경로 점검'
                        : item.status === 'running'
                          ? '진행 중'
                          : '종료'}
                </span>
                <strong>V{item.version} · {item.mode === 'free' ? '자유 탐구' : '검증 모드'}</strong>
                <span>{item.executionState.visitedNodeIds.length}개 블록 · {item.traversedEdgeIds.length}개 경로</span>
                <time>{new Date(item.startedAt).toLocaleString('ko-KR')}</time>
              </li>
            ))}
          </ol>
        ) : (
          <p className="lab-history-empty">아직 저장된 실험 기록이 없어요.</p>
        )}
        {history.error && <p className="lab-status-notice is-error">{history.error}</p>}
      </section>

      <footer className="lab-page-footer">
        <p>
          <ShieldCheck size={17} aria-hidden="true" />
          실제 피해 경험이나 개인정보를 입력하지 마세요. 위험하거나 판단하기 어렵다면 언제든 실험을 멈추고 믿을 수 있는 어른에게 도움을 요청할 수 있어요.
        </p>
        <div>
          <button
            type="button"
            className="lab-stop-button"
            onClick={stopExperiment}
            disabled={!experiment || Boolean(experiment.endedAt)}
          >
            <ShieldAlert size={15} aria-hidden="true" /> 활동 중단
          </button>
          <button
            type="button"
            className="lab-secondary-button"
            onClick={startNewExperiment}
            disabled={!validation.canRun}
          >
            <RotateCcw size={15} aria-hidden="true" /> 다시 실행
          </button>
          <button type="button" className="lab-secondary-button" onClick={() => openDesign()}>
            <ArrowLeft size={15} aria-hidden="true" /> 설계실로 돌아가기
          </button>
        </div>
      </footer>
    </main>
  )
}
