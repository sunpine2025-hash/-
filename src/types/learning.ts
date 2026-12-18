export type DebugErrorType =
  | 'missing-condition'
  | 'repeat-exit-missing'
  | 'ambiguous-action'
  | 'unhandled-exception'
  | 'help-path-missing'
  | 'none'

export interface DebuggingRecord {
  id: string
  caseId: string
  algorithmId: string
  version: number
  experimentId: string
  errorTypes: DebugErrorType[]
  expectedResult: string
  actualResult: string
  proposedChange: string
  reasoning: string
  updatedAt: string
}

export type ReflectionQuestionId =
  | 'change'
  | 'empathy'
  | 'transfer'
  | 'limits'
  | 'help'

export interface ReflectionDraft {
  caseId: string
  answers: Record<ReflectionQuestionId, string>
  updatedAt: string | null
}

export type AssessmentCriterion =
  | 'problem-abstraction'
  | 'algorithm-design'
  | 'debugging'
  | 'empathetic-communication'
  | 'application-reflection'

export interface TeacherEvaluation {
  caseId: string
  scores: Record<AssessmentCriterion, number>
  feedback: string
  updatedAt: string | null
}
