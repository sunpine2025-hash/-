import { analysisInfoCards } from '../data/analysisInfoCards'
import { cases } from '../data/cases'
import { safetyPrinciples } from '../data/safetyPrinciples'
import type { CaseAnalysisDraft, DecisionCondition } from '../types/analysis'
import type {
  AlgorithmDesignDocument,
  AlgorithmExecutionState,
  AlgorithmSnapshot,
  DesignBlockType,
  DesignFlowEdge,
  DesignFlowNode,
  DesignNodeData,
} from '../types/design'
import type { InvestigationDraft } from '../types/case'
import type { DebuggingRecord } from '../types/learning'
import type { LabExperimentRecord } from '../types/lab'
import { createEmptyAlgorithmDesign, saveAlgorithmDesign } from './algorithmDesignStorage'
import { saveCaseAnalysis } from './caseAnalysisStorage'
import { saveCaseDraft } from './caseStudyStorage'
import { demoStorageKey, endDemoMode, startDemoMode } from './demoMode'
import { createInitialLabMessages, getValidationReply } from '../data/labScenarios'
import { styleDesignEdge } from './algorithmGraph'
import { saveDebugRecord } from './learningRecordStorage'
import { saveLabExperiment } from './labExperimentStorage'
import { validateAlgorithm } from './algorithmValidation'

const preparedKey = demoStorageKey('prepared')
const caseId = 'excluded-friend'
const caseItem = cases.find((item) => item.id === caseId)!
const infoTexts = analysisInfoCards[caseId]
const coreTexts = new Set([
  '특정 친구가 모임에서 제외되고 있나요?',
  '이전에도 비슷한 일이 있었나요?',
  '당사자는 어떤 의사를 표현했나요?',
  '배제 상황은 계속되고 있나요?',
])
const additionalTexts = new Set([
  '참여 인원과 서로의 관계는 어떤가요?',
  '목격자에게 안전상 걱정이 있나요?',
  '도움을 요청할 수 있는 사람은 누구인가요?',
])

function createInvestigation(): InvestigationDraft {
  return {
    caseId,
    caseTitle: caseItem.title,
    selectedMessageIds: ['m3', 'm5', 'm7', 'm8', 'm9'],
    problem: '특정 친구를 반복적으로 모임에서 제외하고 있다.',
    affectedPeople: '수현이가 집단 소외를 겪고 있다.',
    furtherQuestion: '목격자는 어떻게 안전하게 친구를 도울 수 있을까?',
    activityMode: 'conversation',
    progressStep: 'lab',
    updatedAt: new Date().toISOString(),
  }
}

function createCondition(
  id: string,
  infoText: string,
  condition: string,
  reasoning: string,
  yesAction: string,
  noAction: string,
  uncertainAction: string,
): DecisionCondition {
  const infoCardIndex = infoTexts.indexOf(infoText)
  return {
    id,
    infoCardId: `${caseId}-info-${infoCardIndex + 1}`,
    condition,
    reasoning,
    yesAction,
    noAction,
    uncertainAction,
  }
}

function createAnalysis(): CaseAnalysisDraft {
  const now = new Date().toISOString()
  return {
    caseId,
    caseTitle: caseItem.title,
    currentState: '특정 친구를 반복적으로 제외하고 있다.',
    goalState: '소외 행동이 중단되고 피해 친구가 안전하게 도움받는다.',
    witnessRole: '위험을 판단하고 중단 요청 및 도움 요청을 한다.',
    infoCards: infoTexts.map((text, index) => ({
      id: `${caseId}-info-${index + 1}`,
      text,
      origin: 'scenario',
      category: coreTexts.has(text)
        ? 'core'
        : additionalTexts.has(text)
          ? 'additional'
          : 'exclude',
    })),
    rationales: {
      coreCriteria: '소외가 일어나는지, 반복되는지, 당사자가 무엇을 원하는지와 상황이 계속되는지 대응에 직접 필요한 정보로 골랐어요.',
      excludedImpact: '채팅방 이름, 프로필 색상, 전송 요일은 안전한 대응 방법을 결정하는 데 직접 필요하지 않아요.',
      additionalNeeds: '도움 대상, 참여자 관계, 목격자의 안전은 구체적인 대응을 정하기 전에 더 확인할 정보예요.',
    },
    conditions: [
      createCondition(
        'demo-condition-exclusion',
        '특정 친구가 모임에서 제외되고 있나요?',
        '특정 친구만 모임에서 제외되고 있는가?',
        '반복적으로 한 친구만 제외되는 상황인지 확인해야 필요한 대응을 생각할 수 있어요.',
        '직접 의견을 말해도 안전한지 확인한다.',
        '상황을 조금 더 관찰한다.',
        '담임 선생님에게 도움을 요청한다.',
      ),
      createCondition(
        'demo-condition-safety',
        '목격자에게 안전상 걱정이 있나요?',
        '직접 의견을 말해도 안전한가?',
        '보복이나 집단 압박의 위험이 있으면 혼자 직접 대응하지 않고 어른에게 도움을 요청해야 해요.',
        '소외 행동을 멈춰 달라고 안전하게 요청한다.',
        '담임 선생님에게 상황을 알린다.',
        '담임 선생님에게 상황을 알린다.',
      ),
    ],
    checkedSafetyPrincipleIds: safetyPrinciples.map((principle) => principle.id),
    safetyConfirmed: true,
    currentStep: 'decision-conditions',
    progressStep: 'lab',
    analysisComplete: true,
    updatedAt: now,
  }
}

function makeNode(
  id: string,
  blockType: DesignBlockType,
  content: string,
  x: number,
  y: number,
  data: Partial<DesignNodeData> = {},
): DesignFlowNode {
  return {
    id,
    type: 'designBlock',
    position: { x, y },
    data: { blockType, content, ...data },
    ...(blockType === 'start' ? { deletable: false } : {}),
  }
}

function makeEdge(
  id: string,
  source: string,
  target: string,
  sourceHandle = 'out',
): DesignFlowEdge {
  return styleDesignEdge({
    id,
    source,
    target,
    sourceHandle,
    targetHandle: 'in',
  })
}

function createVersionOneNodes(): DesignFlowNode[] {
  return [
    makeNode(`${caseId}-start`, 'start', '시작', 390, 40),
    makeNode('demo-safety', 'decision', '위험 신호가 있거나 안전 판단이 어려운가?', 390, 210, {
      safetyGate: true,
    }),
    makeNode('demo-exclusion', 'decision', '특정 친구만 모임에서 제외되고 있는가?', 390, 410, {
      sourceConditionId: 'demo-condition-exclusion',
      reasoning: '반복적으로 한 친구만 제외되는 상황인지 확인해요.',
    }),
    makeNode('demo-direct-safety', 'decision', '직접 의견을 말해도 안전한가?', 390, 610, {
      sourceConditionId: 'demo-condition-safety',
      reasoning: '위험이나 보복 가능성이 있으면 혼자 대응하지 않아요.',
    }),
    makeNode('demo-request-stop', 'action', '소외 행동 중단 요청하기', 80, 820),
    makeNode('demo-ask-teacher', 'help', '담임 선생님에게 상황 알리기', 700, 820),
    makeNode('demo-support', 'support', '수현이를 개인적으로 지지하기', 390, 1040),
    makeNode('demo-observe', 'action', '상황 추가 관찰하기', 1010, 610),
    makeNode('demo-end', 'end', '현재 대응 활동 종료', 390, 1240),
  ]
}

function createVersionOneEdges(): DesignFlowEdge[] {
  return [
    makeEdge('demo-v1-a-b', `${caseId}-start`, 'demo-safety'),
    makeEdge('demo-v1-b-y-f', 'demo-safety', 'demo-ask-teacher', 'yes'),
    makeEdge('demo-v1-b-n-c', 'demo-safety', 'demo-exclusion', 'no'),
    makeEdge('demo-v1-b-u-f', 'demo-safety', 'demo-ask-teacher', 'uncertain'),
    makeEdge('demo-v1-c-y-d', 'demo-exclusion', 'demo-direct-safety', 'yes'),
    makeEdge('demo-v1-c-n-h', 'demo-exclusion', 'demo-observe', 'no'),
    makeEdge('demo-v1-c-u-f', 'demo-exclusion', 'demo-ask-teacher', 'uncertain'),
    makeEdge('demo-v1-d-y-e', 'demo-direct-safety', 'demo-request-stop', 'yes'),
    makeEdge('demo-v1-d-n-f', 'demo-direct-safety', 'demo-ask-teacher', 'no'),
    makeEdge('demo-v1-d-u-f', 'demo-direct-safety', 'demo-ask-teacher', 'uncertain'),
    makeEdge('demo-v1-e-g', 'demo-request-stop', 'demo-support'),
    makeEdge('demo-v1-f-g', 'demo-ask-teacher', 'demo-support'),
    makeEdge('demo-v1-g-i', 'demo-support', 'demo-end'),
    makeEdge('demo-v1-h-i', 'demo-observe', 'demo-end'),
  ]
}

function createVersionTwoGraph(
  versionOneNodes: DesignFlowNode[],
  versionOneEdges: DesignFlowEdge[],
) {
  const nodes = [
    ...versionOneNodes.map((node) => ({
      ...node,
      position: { ...node.position },
      data: { ...node.data },
    })),
    makeNode(
      'demo-recheck',
      'decision',
      '중단 요청 이후 소외 행동이 멈추었는가?',
      80,
      1040,
      {
        sourceConditionId: 'demo-condition-exclusion',
        reasoning: '요청이 거부되거나 행동이 계속되면 도움을 요청할 수 있어요.',
      },
    ),
  ]
  const edges = [
    ...versionOneEdges
      .filter((edge) => edge.id !== 'demo-v1-e-g')
      .map((edge) => ({ ...edge })),
    makeEdge('demo-v2-e-j', 'demo-request-stop', 'demo-recheck'),
    makeEdge('demo-v2-j-y-g', 'demo-recheck', 'demo-support', 'yes'),
    makeEdge('demo-v2-j-n-f', 'demo-recheck', 'demo-ask-teacher', 'no'),
    makeEdge('demo-v2-j-u-f', 'demo-recheck', 'demo-ask-teacher', 'uncertain'),
  ]
  return { nodes, edges }
}

function snapshot(
  document: AlgorithmDesignDocument,
  version: number,
  nodes: DesignFlowNode[],
  edges: DesignFlowEdge[],
  createdAt: string,
): AlgorithmSnapshot {
  return {
    id: `demo-snapshot-v${version}`,
    algorithmId: document.algorithmId,
    caseId,
    version,
    nodes,
    edges,
    createdAt,
  }
}

function createDemoDesign(now: string): AlgorithmDesignDocument {
  const base = createEmptyAlgorithmDesign(caseItem)
  const versionOneNodes = createVersionOneNodes()
  const versionOneEdges = createVersionOneEdges()
  const versionTwo = createVersionTwoGraph(versionOneNodes, versionOneEdges)
  const v1 = snapshot(base, 1, versionOneNodes, versionOneEdges, now)
  const v2 = snapshot(base, 2, versionTwo.nodes, versionTwo.edges, now)
  const v1Validation = validateAlgorithm(v1.nodes, v1.edges)
  const v2Validation = validateAlgorithm(v2.nodes, v2.edges)
  if (!v1Validation.canRun || !v2Validation.canRun) {
    throw new Error('시연용 순서도가 안전 점검을 통과하지 못했어요.')
  }
  return {
    ...base,
    version: 2,
    nodes: versionTwo.nodes,
    edges: versionTwo.edges,
    snapshots: [v1, v2],
    updatedAt: now,
  }
}

function createDemoExperiment(snapshotV1: AlgorithmSnapshot, now: string): LabExperimentRecord {
  const startId = `${caseId}-start`
  const visitedNodeIds = [
    startId,
    'demo-safety',
    'demo-exclusion',
    'demo-direct-safety',
    'demo-request-stop',
    'demo-support',
    'demo-end',
  ]
  const traversedEdgeIds = [
    'demo-v1-a-b',
    'demo-v1-b-n-c',
    'demo-v1-c-y-d',
    'demo-v1-d-y-e',
    'demo-v1-e-g',
    'demo-v1-g-i',
  ]
  const executionState: AlgorithmExecutionState = {
    runId: 'demo-run-excluded-friend-v1',
    algorithmId: snapshotV1.algorithmId,
    caseId,
    version: 1,
    activeNodeId: null,
    visitedNodeIds,
    repeatCounts: {},
    status: 'completed',
    safePauseReason: null,
    startedAt: now,
    updatedAt: now,
  }
  const initialMessages = createInitialLabMessages(caseItem)
  const response = getValidationReply(caseId, 0)
  return {
    id: 'demo-experiment-excluded-friend-v1',
    caseId,
    algorithmId: snapshotV1.algorithmId,
    version: 1,
    mode: 'validation',
    localAiUsed: false,
    status: 'completed',
    startedAt: now,
    endedAt: now,
    executionState,
    selectedBranches: [
      { nodeId: 'demo-safety', branch: 'no', createdAt: now },
      { nodeId: 'demo-exclusion', branch: 'yes', createdAt: now },
      { nodeId: 'demo-direct-safety', branch: 'yes', createdAt: now },
    ],
    traversedEdgeIds,
    actions: [
      {
        nodeId: 'demo-request-stop',
        action: 'message',
        content: '소외 행동을 멈춰 달라고 안전하게 요청한다.',
        createdAt: now,
        isPrivate: false,
      },
    ],
    messages: [
      ...initialMessages,
      {
        id: 'demo-v1-reply',
        kind: 'character',
        source: 'scenario',
        sender: '지훈',
        avatar: 'coral',
        content: response,
        createdAt: now,
      },
    ],
    errorNodeId: null,
    errorType: null,
    endReason: 'completed',
    safetyStopped: false,
    updatedAt: now,
  }
}

function createDemoDebugRecord(
  algorithmId: string,
  experimentId: string,
  now: string,
): DebuggingRecord {
  return {
    id: 'demo-debug-excluded-friend-v1',
    caseId,
    algorithmId,
    version: 1,
    experimentId,
    errorTypes: ['missing-condition', 'unhandled-exception'],
    expectedResult: '중단 요청을 하면 소외 행동이 멈출 것이다.',
    actualResult: '친구가 요청을 거부하고 배제를 계속했지만, V1은 다시 확인하지 않고 지원 단계로 넘어갔다.',
    proposedChange: '중단 여부를 재확인하는 판단 조건을 추가한다.',
    reasoning: '요청을 거부하고 행동이 계속되면 안전한 도움 요청 경로가 필요하다.',
    updatedAt: now,
  }
}

export function prepareDemoMode(): string | null {
  const activationError = startDemoMode()
  if (activationError) return activationError

  try {
    if (window.localStorage.getItem(preparedKey) === 'true') return null

    const now = new Date().toISOString()
    const analysis = createAnalysis()
    const design = createDemoDesign(now)
    const v1 = design.snapshots[0]
    if (!v1) throw new Error('시연용 V1 순서도를 준비하지 못했어요.')
    const experiment = createDemoExperiment(v1, now)
    const debugRecord = createDemoDebugRecord(
      design.algorithmId,
      experiment.id,
      now,
    )
    const investigation = createInvestigation()

    const saveErrors = [
      saveCaseDraft(investigation),
      saveCaseAnalysis(analysis),
      saveAlgorithmDesign(design),
      saveLabExperiment(experiment),
      saveDebugRecord(debugRecord),
    ].filter((error): error is string => Boolean(error))
    if (saveErrors.length) {
      throw new Error(saveErrors[0])
    }

    window.localStorage.setItem(preparedKey, 'true')
    return null
  } catch (error) {
    // Keep an incomplete demo setup out of the user's normal learning space.
    endDemoMode()
    return error instanceof Error
      ? error.message
      : '시연용 학습 데이터를 준비하지 못했어요.'
  }
}
