import type { CaseStudy, InvestigationDraft } from '../types/case'
import type { CaseAnalysisDraft } from '../types/analysis'
import type { AlgorithmDesignDocument, AlgorithmSnapshot } from '../types/design'
import type { DebuggingRecord } from '../types/learning'
import type { LabExperimentRecord } from '../types/lab'
import { loadCaseDraft } from './caseStudyStorage'
import { readCaseAnalysis } from './caseAnalysisStorage'
import { readAlgorithmDesign } from './algorithmDesignStorage'
import { loadAllLabExperiments } from './labExperimentStorage'
import { loadDebugRecords } from './learningRecordStorage'
import { validateAlgorithm } from './algorithmValidation'

export interface CaseLearningData {
  caseItem: CaseStudy
  investigation: InvestigationDraft | null
  analysis: CaseAnalysisDraft | null
  document: AlgorithmDesignDocument | null
  experiments: LabExperimentRecord[]
  debuggingRecords: DebuggingRecord[]
  errors: string[]
}

export function readCaseLearningData(caseItem: CaseStudy): CaseLearningData {
  const investigationResult = loadCaseDraft(caseItem.id, caseItem.title)
  const analysisResult = readCaseAnalysis(caseItem)
  const designResult = readAlgorithmDesign(caseItem)
  const experimentResult = loadAllLabExperiments(
    caseItem.id,
    designResult.document?.algorithmId,
  )
  const debuggingResult = loadDebugRecords(caseItem.id)
  const errors = [
    investigationResult.error,
    analysisResult.error,
    designResult.error,
    experimentResult.error,
    debuggingResult.error,
  ].filter((error): error is string => Boolean(error))

  return {
    caseItem,
    investigation: investigationResult.exists ? investigationResult.draft : null,
    analysis: analysisResult.exists ? analysisResult.draft : null,
    document: designResult.document,
    experiments: experimentResult.records,
    debuggingRecords: debuggingResult.records,
    errors,
  }
}

export function hasInvestigationActivity(draft: InvestigationDraft | null) {
  return Boolean(
    draft &&
      (draft.selectedMessageIds.length > 0 ||
        draft.problem.trim() ||
        draft.affectedPeople.trim() ||
        draft.furtherQuestion.trim() ||
        draft.progressStep !== 'case-exploration'),
  )
}

export function hasAnalysisActivity(draft: CaseAnalysisDraft | null) {
  return Boolean(
    draft &&
      (draft.updatedAt ||
        draft.currentState.trim() ||
        draft.goalState.trim() ||
        draft.witnessRole.trim() ||
        draft.infoCards.some((card) => card.category !== 'unclassified') ||
        draft.conditions.some((condition) => condition.condition.trim())),
  )
}

export function hasCompletedExperiment(record: LabExperimentRecord) {
  return record.status === 'completed' && record.endReason === 'completed'
}

export function snapshotForVersion(
  document: AlgorithmDesignDocument | null,
  version: number,
): AlgorithmSnapshot | null {
  return document?.snapshots.find((snapshot) => snapshot.version === version) ?? null
}

export interface TeacherReviewFlag {
  id: string
  label: string
  detail: string
}

export function getTeacherReviewFlags(data: CaseLearningData): TeacherReviewFlag[] {
  const graph = data.document?.snapshots.at(-1) ?? data.document
  if (!graph) {
    return data.experiments.some((record) =>
      record.actions.some((action) => action.action === 'help'),
    )
      ? [
          {
            id: 'help-requested',
            label: '학생이 도움을 요청한 기록',
            detail: '실험 중 가상 도움 요청 행동을 선택했어요.',
          },
        ]
      : []
  }
  const validation = validateAlgorithm(graph.nodes, graph.edges)
  const flags: TeacherReviewFlag[] = []
  if (
    validation.checks.some((check) =>
      ['safety-help-path', 'safety-gate-missing', 'safety-gate-unreachable'].includes(
        check.id,
      ),
    )
  ) {
    flags.push({
      id: 'no-help-path',
      label: '도움 요청 경로가 없는 설계',
      detail: '위험·불확실 상황에서 도움 요청으로 이어지는 경로를 확인해 주세요.',
    })
  }
  const repeatNodes = graph.nodes.filter((node) => node.data.blockType === 'repeat')
  if (
    repeatNodes.some(
      (node) =>
        !node.data.repeatCondition?.trim() ||
        !graph.edges.some(
          (edge) => edge.source === node.id && edge.sourceHandle === 'exit',
        ),
    )
  ) {
    flags.push({
      id: 'repeat-exit',
      label: '반복 종료 조건 부족',
      detail: '반복 조건과 반복을 마치는 경로가 있는지 확인해 주세요.',
    })
  }
  if (
    graph.nodes.some(
      (node) =>
        node.data.blockType === 'decision' &&
        !graph.edges.some(
          (edge) => edge.source === node.id && edge.sourceHandle === 'uncertain',
        ),
    )
  ) {
    flags.push({
      id: 'uncertain-branch',
      label: '판단 어려움 분기 누락',
      detail: '판단하기 어려울 때 이어지는 안전한 경로를 확인해 주세요.',
    })
  }
  if (
    data.experiments.some((record) =>
      record.actions.some((action) => action.action === 'help'),
    )
  ) {
    flags.push({
      id: 'help-requested',
      label: '학생이 도움을 요청한 기록',
      detail: '실험 중 가상 도움 요청 행동을 선택했어요.',
    })
  }
  return flags
}
