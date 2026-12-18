export type CaseIllustration = 'excluded' | 'teasing' | 'photo' | 'shield'

export interface CaseStudy {
  id: string
  number: string
  title: string
  description: string
  color: 'lavender' | 'yellow' | 'mint' | 'pink'
  illustration: CaseIllustration
  riskSignal: string
  chatMessages: string[]
}
