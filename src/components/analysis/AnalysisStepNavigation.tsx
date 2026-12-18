import { Check, ClipboardList, GitBranch, Layers } from 'lucide-react'
import type { AnalysisStep } from '../../types/analysis'

const steps: { id: AnalysisStep; label: string; Icon: typeof ClipboardList }[] = [
  { id: 'problem-definition', label: '문제 정의', Icon: ClipboardList },
  { id: 'core-information', label: '핵심 요소 추출', Icon: Layers },
  { id: 'decision-conditions', label: '판단 조건 만들기', Icon: GitBranch },
]

interface AnalysisStepNavigationProps {
  currentStep: AnalysisStep
  completed: Record<AnalysisStep, boolean>
  canVisit: Record<AnalysisStep, boolean>
  onSelect: (step: AnalysisStep) => void
}

export function AnalysisStepNavigation({
  currentStep,
  completed,
  canVisit,
  onSelect,
}: AnalysisStepNavigationProps) {
  return (
    <nav className="analysis-step-navigation" aria-label="문제 분석 단계">
      {steps.map(({ id, label, Icon }, index) => {
        const isCurrent = currentStep === id
        const isComplete = completed[id]

        return (
          <button
            className={`analysis-step-tab${isCurrent ? ' is-current' : ''}${isComplete ? ' is-complete' : ''}`}
            type="button"
            key={id}
            aria-current={isCurrent ? 'step' : undefined}
            disabled={!canVisit[id] && !isCurrent}
            onClick={() => onSelect(id)}
          >
            <span className="analysis-step-index">
              {isComplete ? <Check size={16} aria-hidden="true" /> : <Icon size={16} aria-hidden="true" />}
            </span>
            <span className="analysis-step-label">
              <span className="analysis-step-number">0{index + 1}</span>
              <span>{label}</span>
            </span>
          </button>
        )
      })}
    </nav>
  )
}
