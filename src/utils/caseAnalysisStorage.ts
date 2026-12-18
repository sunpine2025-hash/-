import { analysisInfoCards } from '../data/analysisInfoCards'
import type { CaseStudy } from '../types/case'
import type {
  AbstractionRationales,
  AnalysisInfoCard,
  AnalysisStep,
  CaseAnalysisDraft,
  DecisionCondition,
  InformationCategory,
} from '../types/analysis'
import { scopedStorageKey } from './demoMode'

const storagePrefix = 're-talk:case-analysis:v1:'

const analysisSteps: AnalysisStep[] = [
  'problem-definition',
  'core-information',
  'decision-conditions',
]
const informationCategories: InformationCategory[] = [
  'unclassified',
  'core',
  'additional',
  'exclude',
]
const categoryColors = new Set(informationCategories)

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function shuffle<T>(values: T[]): T[] {
  const shuffled = [...values]
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1))
    ;[shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]]
  }
  return shuffled
}

export function createEmptyCaseAnalysis(
  caseItem: Pick<CaseStudy, 'id' | 'title'>,
): CaseAnalysisDraft {
  const cards = analysisInfoCards[caseItem.id] ?? []
  return {
    caseId: caseItem.id,
    caseTitle: caseItem.title,
    currentState: '',
    goalState: '',
    witnessRole: '',
    infoCards: shuffle(cards).map((text, index) => ({
      id: `${caseItem.id}-info-${index + 1}`,
      text,
      origin: 'scenario',
      category: 'unclassified',
    })),
    rationales: {
      coreCriteria: '',
      excludedImpact: '',
      additionalNeeds: '',
    },
    conditions: [],
    checkedSafetyPrincipleIds: [],
    safetyConfirmed: false,
    currentStep: 'problem-definition',
    progressStep: 'problem-analysis',
    analysisComplete: false,
    updatedAt: null,
  }
}

function isInfoCard(value: unknown): value is AnalysisInfoCard {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.text === 'string' &&
    (value.origin === 'scenario' || value.origin === 'student') &&
    typeof value.category === 'string' &&
    categoryColors.has(value.category as InformationCategory)
  )
}

function isRationales(value: unknown): value is AbstractionRationales {
  return (
    isRecord(value) &&
    typeof value.coreCriteria === 'string' &&
    typeof value.excludedImpact === 'string' &&
    typeof value.additionalNeeds === 'string'
  )
}

function isCondition(value: unknown): value is DecisionCondition {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.infoCardId === 'string' &&
    typeof value.condition === 'string' &&
    (value.reasoning === undefined || typeof value.reasoning === 'string') &&
    typeof value.yesAction === 'string' &&
    typeof value.noAction === 'string' &&
    typeof value.uncertainAction === 'string'
  )
}

function normalizeDraft(
  value: unknown,
  caseItem: Pick<CaseStudy, 'id' | 'title'>,
): CaseAnalysisDraft | null {
  if (!isRecord(value) || value.caseId !== caseItem.id) return null
  if (
    typeof value.currentState !== 'string' ||
    typeof value.goalState !== 'string' ||
    typeof value.witnessRole !== 'string' ||
    !Array.isArray(value.infoCards) ||
    !value.infoCards.every(isInfoCard) ||
    new Set(value.infoCards.map((card) => card.id)).size !== value.infoCards.length ||
    !isRationales(value.rationales) ||
    !Array.isArray(value.conditions) ||
    !value.conditions.every(isCondition) ||
    !Array.isArray(value.checkedSafetyPrincipleIds) ||
    !value.checkedSafetyPrincipleIds.every((id) => typeof id === 'string') ||
    typeof value.safetyConfirmed !== 'boolean' ||
    !analysisSteps.includes(value.currentStep as AnalysisStep) ||
    typeof value.analysisComplete !== 'boolean'
  ) {
    return null
  }

  return {
    caseId: caseItem.id,
    caseTitle: typeof value.caseTitle === 'string' ? value.caseTitle : caseItem.title,
    currentState: value.currentState,
    goalState: value.goalState,
    witnessRole: value.witnessRole,
    infoCards: value.infoCards,
    rationales: value.rationales,
    conditions: value.conditions,
    checkedSafetyPrincipleIds: value.checkedSafetyPrincipleIds,
    safetyConfirmed: value.safetyConfirmed,
    currentStep: value.currentStep as AnalysisStep,
    progressStep: value.progressStep === 'design' ? 'design' : 'problem-analysis',
    analysisComplete: value.analysisComplete,
    updatedAt: typeof value.updatedAt === 'string' ? value.updatedAt : null,
  }
}

export function readCaseAnalysis(caseItem: Pick<CaseStudy, 'id' | 'title'>) {
  try {
    const saved = window.localStorage.getItem(
      scopedStorageKey(`${storagePrefix}${caseItem.id}`),
    )
    if (!saved) {
      return {
        draft: createEmptyCaseAnalysis(caseItem),
        exists: false,
        error: null,
      }
    }

    const draft = normalizeDraft(JSON.parse(saved) as unknown, caseItem)
    if (!draft) {
      return {
        draft: createEmptyCaseAnalysis(caseItem),
        exists: true,
        error: '저장된 문제 분석 기록을 읽을 수 없어요. 내용을 다시 작성해 주세요.',
      }
    }

    return { draft, exists: true, error: null }
  } catch {
    return {
      draft: createEmptyCaseAnalysis(caseItem),
      exists: false,
      error: '문제 분석 기록을 불러오지 못했습니다. 브라우저 저장 공간을 확인해 주세요.',
    }
  }
}

export function loadCaseAnalysis(caseItem: Pick<CaseStudy, 'id' | 'title'>) {
  const result = readCaseAnalysis(caseItem)
  if (result.exists || result.error) return result
  const error = saveCaseAnalysis(result.draft)
  return { ...result, exists: !error, error }
}

export function saveCaseAnalysis(draft: CaseAnalysisDraft): string | null {
  try {
    window.localStorage.setItem(
      scopedStorageKey(`${storagePrefix}${draft.caseId}`),
      JSON.stringify(draft),
    )
    return null
  } catch {
    return '문제 분석 기록을 자동 저장할 수 없습니다. 브라우저 저장 공간을 확인해 주세요.'
  }
}
