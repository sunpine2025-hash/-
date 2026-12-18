export type CaseIllustration = 'excluded' | 'teasing' | 'photo' | 'shield'
export type CaseColor = 'lavender' | 'yellow' | 'mint' | 'pink'
export type AvatarVariant = 'blue' | 'coral' | 'mint' | 'violet' | 'gold' | 'pink'
export type LearningStep =
  | 'case-exploration'
  | 'problem-analysis'
  | 'design'
  | 'lab'
  | 'report'
export type CaseActivityMode = 'conversation' | 'observation'

export interface ChatMessage {
  id: string
  sender: string
  avatar: AvatarVariant
  time?: string
  text: string
  photoPlaceholder?: boolean
  source?: 'observation'
}

export interface CaseStudy {
  id: string
  number: string
  title: string
  description: string
  roomName: string
  observationSummary: string
  observationClues: ChatMessage[]
  witnessNote?: string
  color: CaseColor
  illustration: CaseIllustration
  riskSignal: string
  messages: ChatMessage[]
}

export interface InvestigationDraft {
  caseId: string
  caseTitle: string
  selectedMessageIds: string[]
  problem: string
  affectedPeople: string
  furtherQuestion: string
  activityMode: CaseActivityMode
  progressStep: LearningStep
  updatedAt: string | null
}
