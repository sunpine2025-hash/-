import type { CaseStudy, InvestigationDraft, LearningStep } from '../types/case'
import { scopedStorageKey } from './demoMode'

const storagePrefix = 're-talk:case-notes:v1:'

export type CaseProgressStatus = 'not-started' | 'in-progress' | 'exploration-complete' | 'unavailable'

const learningSteps: LearningStep[] = [
  'case-exploration',
  'problem-analysis',
  'design',
  'lab',
  'report',
]

export function createEmptyDraft(caseId: string, caseTitle: string): InvestigationDraft {
  return {
    caseId,
    caseTitle,
    selectedMessageIds: [],
    problem: '',
    affectedPeople: '',
    furtherQuestion: '',
    activityMode: 'conversation',
    progressStep: 'case-exploration',
    updatedAt: null,
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function normalizeDraft(
  value: unknown,
  caseId: string,
  caseTitle: string,
): InvestigationDraft | null {
  if (!isRecord(value)) return null
  if (
    !Array.isArray(value.selectedMessageIds) ||
    !value.selectedMessageIds.every((id) => typeof id === 'string') ||
    typeof value.problem !== 'string' ||
    typeof value.affectedPeople !== 'string' ||
    typeof value.furtherQuestion !== 'string'
  ) {
    return null
  }

  if (typeof value.caseId === 'string' && value.caseId !== caseId) return null

  return {
    caseId,
    caseTitle: typeof value.caseTitle === 'string' ? value.caseTitle : caseTitle,
    selectedMessageIds: value.selectedMessageIds,
    problem: value.problem,
    affectedPeople: value.affectedPeople,
    furtherQuestion: value.furtherQuestion,
    activityMode: value.activityMode === 'observation' ? 'observation' : 'conversation',
    progressStep: learningSteps.includes(value.progressStep as LearningStep)
      ? (value.progressStep as LearningStep)
      : 'case-exploration',
    updatedAt:
      typeof value.updatedAt === 'string' || value.updatedAt === null
        ? value.updatedAt
        : null,
  }
}

export function loadCaseDraft(caseId: string, caseTitle: string) {
  try {
    const saved = window.localStorage.getItem(scopedStorageKey(`${storagePrefix}${caseId}`))
    if (!saved) {
      return {
        draft: createEmptyDraft(caseId, caseTitle),
        exists: false,
        error: null,
      }
    }

    const draft = normalizeDraft(JSON.parse(saved) as unknown, caseId, caseTitle)
    if (!draft) {
      return {
        draft: createEmptyDraft(caseId, caseTitle),
        exists: true,
        error: '저장된 탐구 노트를 읽을 수 없습니다. 초기화 후 다시 작성해 주세요.',
      }
    }

    return { draft, exists: true, error: null }
  } catch {
    return {
      draft: createEmptyDraft(caseId, caseTitle),
      exists: false,
      error: '탐구 노트를 불러오지 못했습니다. 브라우저 저장 공간을 확인해 주세요.',
    }
  }
}

export function saveCaseDraft(draft: InvestigationDraft): string | null {
  try {
    window.localStorage.setItem(
      scopedStorageKey(`${storagePrefix}${draft.caseId}`),
      JSON.stringify(draft),
    )
    return null
  } catch {
    return '이 브라우저에 자동 저장할 수 없습니다. 저장 공간 설정을 확인해 주세요.'
  }
}

export function clearCaseDraft(caseId: string): string | null {
  try {
    window.localStorage.removeItem(scopedStorageKey(`${storagePrefix}${caseId}`))
    return null
  } catch {
    return '탐구 노트를 초기화하지 못했습니다. 브라우저 저장 공간을 확인해 주세요.'
  }
}

export function getCaseProgressStatus(
  caseItem: Pick<CaseStudy, 'id' | 'title'>,
): CaseProgressStatus {
  const { draft, exists, error } = loadCaseDraft(caseItem.id, caseItem.title)
  if (error) return 'unavailable'
  if (!exists) return 'not-started'
  if (draft.progressStep !== 'case-exploration') return 'exploration-complete'
  return 'in-progress'
}
