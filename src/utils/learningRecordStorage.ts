import type {
  AssessmentCriterion,
  DebugErrorType,
  DebuggingRecord,
  ReflectionDraft,
  ReflectionQuestionId,
  TeacherEvaluation,
} from '../types/learning'
import { scopedStorageKey } from './demoMode'

const debugPrefix = 're-talk:debugging:v1:'
const reflectionPrefix = 're-talk:reflection:v1:'
const evaluationPrefix = 're-talk:teacher-evaluation:v1:'

const debugErrorTypes = new Set<DebugErrorType>([
  'missing-condition',
  'repeat-exit-missing',
  'ambiguous-action',
  'unhandled-exception',
  'help-path-missing',
  'none',
])
const reflectionQuestionIds: ReflectionQuestionId[] = [
  'change',
  'empathy',
  'transfer',
  'limits',
  'help',
]
const assessmentCriteria: AssessmentCriterion[] = [
  'problem-abstraction',
  'algorithm-design',
  'debugging',
  'empathetic-communication',
  'application-reflection',
]
const assessmentMaximums: Record<AssessmentCriterion, number> = {
  'problem-abstraction': 20,
  'algorithm-design': 30,
  debugging: 25,
  'empathetic-communication': 15,
  'application-reflection': 10,
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function emptyReflection(caseId: string): ReflectionDraft {
  return {
    caseId,
    answers: {
      change: '',
      empathy: '',
      transfer: '',
      limits: '',
      help: '',
    },
    updatedAt: null,
  }
}

function emptyEvaluation(caseId: string): TeacherEvaluation {
  return {
    caseId,
    scores: {
      'problem-abstraction': 0,
      'algorithm-design': 0,
      debugging: 0,
      'empathetic-communication': 0,
      'application-reflection': 0,
    },
    feedback: '',
    updatedAt: null,
  }
}

function isDebugRecord(value: unknown): value is DebuggingRecord {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.caseId === 'string' &&
    typeof value.algorithmId === 'string' &&
    typeof value.version === 'number' &&
    typeof value.experimentId === 'string' &&
    Array.isArray(value.errorTypes) &&
    value.errorTypes.every(
      (errorType) =>
        typeof errorType === 'string' &&
        debugErrorTypes.has(errorType as DebugErrorType),
    ) &&
    typeof value.expectedResult === 'string' &&
    typeof value.actualResult === 'string' &&
    typeof value.proposedChange === 'string' &&
    typeof value.reasoning === 'string' &&
    typeof value.updatedAt === 'string'
  )
}

export function loadDebugRecords(caseId: string) {
  try {
    const saved = window.localStorage.getItem(scopedStorageKey(`${debugPrefix}${caseId}`))
    if (!saved) return { records: [] as DebuggingRecord[], error: null }
    const parsed: unknown = JSON.parse(saved)
    if (!Array.isArray(parsed)) {
      return {
        records: [] as DebuggingRecord[],
        error: '디버깅 기록 형식이 올바르지 않아요.',
      }
    }
    return {
      records: parsed.filter(isDebugRecord).filter((record) => record.caseId === caseId),
      error: null,
    }
  } catch {
    return {
      records: [] as DebuggingRecord[],
      error: '디버깅 기록을 불러오지 못했어요. 브라우저 저장 공간을 확인해 주세요.',
    }
  }
}

export function saveDebugRecord(record: DebuggingRecord): string | null {
  try {
    const existing = loadDebugRecords(record.caseId)
    if (existing.error) return existing.error
    const next = [
      record,
      ...existing.records.filter((item) => item.experimentId !== record.experimentId),
    ]
    window.localStorage.setItem(
      scopedStorageKey(`${debugPrefix}${record.caseId}`),
      JSON.stringify(next),
    )
    return null
  } catch {
    return '디버깅 기록을 저장하지 못했어요. 브라우저 저장 공간을 확인해 주세요.'
  }
}

export function loadReflection(caseId: string) {
  try {
    const saved = window.localStorage.getItem(
      scopedStorageKey(`${reflectionPrefix}${caseId}`),
    )
    if (!saved) return { draft: emptyReflection(caseId), exists: false, error: null }
    const parsed: unknown = JSON.parse(saved)
    const answers = isRecord(parsed) ? parsed.answers : null
    if (
      !isRecord(parsed) ||
      parsed.caseId !== caseId ||
      !isRecord(answers) ||
      !reflectionQuestionIds.every(
        (id) => typeof answers[id] === 'string',
      )
    ) {
      return {
        draft: emptyReflection(caseId),
        exists: true,
        error: '성찰 기록 형식이 올바르지 않아요.',
      }
    }
    return {
      draft: {
        caseId,
        answers: Object.fromEntries(
          reflectionQuestionIds.map((id) => [id, answers[id]]),
        ) as ReflectionDraft['answers'],
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
      },
      exists: true,
      error: null,
    }
  } catch {
    return {
      draft: emptyReflection(caseId),
      exists: false,
      error: '성찰 기록을 불러오지 못했어요. 브라우저 저장 공간을 확인해 주세요.',
    }
  }
}

export function saveReflection(draft: ReflectionDraft): string | null {
  try {
    window.localStorage.setItem(
      scopedStorageKey(`${reflectionPrefix}${draft.caseId}`),
      JSON.stringify(draft),
    )
    return null
  } catch {
    return '성찰 기록을 저장하지 못했어요. 브라우저 저장 공간을 확인해 주세요.'
  }
}

export function loadTeacherEvaluation(caseId: string) {
  try {
    const saved = window.localStorage.getItem(
      scopedStorageKey(`${evaluationPrefix}${caseId}`),
    )
    if (!saved) {
      return { evaluation: emptyEvaluation(caseId), exists: false, error: null }
    }
    const parsed: unknown = JSON.parse(saved)
    const scores = isRecord(parsed) ? parsed.scores : null
    if (
      !isRecord(parsed) ||
      parsed.caseId !== caseId ||
      !isRecord(scores) ||
      !assessmentCriteria.every((criterion) => {
        const score = scores[criterion]
        return (
          typeof score === 'number' &&
          Number.isFinite(score) &&
          score >= 0 &&
          score <= assessmentMaximums[criterion]
        )
      }) ||
      typeof parsed.feedback !== 'string'
    ) {
      return {
        evaluation: emptyEvaluation(caseId),
        exists: true,
        error: '평가 기록 형식이 올바르지 않아요.',
      }
    }
    return {
      evaluation: {
        caseId,
        scores: Object.fromEntries(
          assessmentCriteria.map((criterion) => [
            criterion,
            scores[criterion],
          ]),
        ) as TeacherEvaluation['scores'],
        feedback: parsed.feedback,
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
      },
      exists: true,
      error: null,
    }
  } catch {
    return {
      evaluation: emptyEvaluation(caseId),
      exists: false,
      error: '평가 기록을 불러오지 못했어요. 브라우저 저장 공간을 확인해 주세요.',
    }
  }
}

export function saveTeacherEvaluation(evaluation: TeacherEvaluation): string | null {
  for (const criterion of assessmentCriteria) {
    const score = evaluation.scores[criterion]
    if (
      !Number.isInteger(score) ||
      score < 0 ||
      score > assessmentMaximums[criterion]
    ) {
      return '평가 점수는 항목별 기준 범위 안에서 입력해 주세요.'
    }
  }
  try {
    window.localStorage.setItem(
      scopedStorageKey(`${evaluationPrefix}${evaluation.caseId}`),
      JSON.stringify(evaluation),
    )
    return null
  } catch {
    return '평가 기록을 저장하지 못했어요. 브라우저 저장 공간을 확인해 주세요.'
  }
}

export const reflectionQuestions: {
  id: ReflectionQuestionId
  prompt: string
}[] = [
  { id: 'change', prompt: '처음과 비교해 나의 대응 방법은 어떻게 달라졌나요?' },
  { id: 'empathy', prompt: '피해 친구의 안전과 감정을 어떻게 고려했나요?' },
  { id: 'transfer', prompt: '새로운 사이버폭력 상황에서도 적용할 수 있나요?' },
  { id: 'limits', prompt: '알고리즘만으로 해결할 수 없는 상황은 무엇인가요?' },
  { id: 'help', prompt: '언제 선생님이나 어른의 도움이 필요할까요?' },
]

export const teacherAssessmentCriteria: {
  id: AssessmentCriterion
  label: string
  maximum: number
  description: string
}[] = [
  {
    id: 'problem-abstraction',
    label: '문제 정의 및 추상화',
    maximum: 20,
    description: '현재·목표 상태와 필요한 정보의 구분을 살펴요.',
  },
  {
    id: 'algorithm-design',
    label: '알고리즘 설계',
    maximum: 30,
    description: '순서, 조건 분기, 반복과 안전 경로의 구성을 살펴요.',
  },
  {
    id: 'debugging',
    label: '디버깅 능력',
    maximum: 25,
    description: '실행 결과를 근거로 문제를 찾고 수정 이유를 설명했는지 살펴요.',
  },
  {
    id: 'empathetic-communication',
    label: '공감적 의사소통',
    maximum: 15,
    description: '피해 학생의 의사와 안전을 존중하는 표현을 살펴요.',
  },
  {
    id: 'application-reflection',
    label: '적용 및 성찰',
    maximum: 10,
    description: '다른 상황에 적용하고 도움 요청 시점을 성찰했는지 살펴요.',
  },
]
