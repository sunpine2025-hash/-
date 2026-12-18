import type { InvestigationDraft, LearningStep } from './case'

export type AnalysisStep =
  | 'problem-definition'
  | 'core-information'
  | 'decision-conditions'

export type InformationCategory =
  | 'unclassified'
  | 'core'
  | 'additional'
  | 'exclude'

export interface AnalysisInfoCard {
  id: string
  text: string
  origin: 'scenario' | 'student'
  category: InformationCategory
}

export interface AbstractionRationales {
  coreCriteria: string
  excludedImpact: string
  additionalNeeds: string
}

export interface DecisionCondition {
  id: string
  infoCardId: string
  condition: string
  reasoning?: string
  yesAction: string
  noAction: string
  uncertainAction: string
}

export interface CaseAnalysisDraft {
  caseId: string
  caseTitle: string
  currentState: string
  goalState: string
  witnessRole: string
  infoCards: AnalysisInfoCard[]
  rationales: AbstractionRationales
  conditions: DecisionCondition[]
  checkedSafetyPrincipleIds: string[]
  safetyConfirmed: boolean
  currentStep: AnalysisStep
  progressStep: LearningStep
  analysisComplete: boolean
  updatedAt: string | null
}

export interface SafetyPrinciple {
  id: string
  text: string
}

export interface AnalysisRouteState {
  caseId?: string
  caseTitle?: string
  investigation?: InvestigationDraft
  analysis?: CaseAnalysisDraft
  safetyPrinciples?: SafetyPrinciple[]
}
