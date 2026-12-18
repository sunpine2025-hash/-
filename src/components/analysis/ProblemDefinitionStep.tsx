import { ArrowRight, Flag, MapPin, PencilLine } from 'lucide-react'
import type { InvestigationDraft } from '../../types/case'
import type { CaseAnalysisDraft } from '../../types/analysis'
import { AutoResizeTextarea } from '../common/AutoResizeTextarea'

interface ProblemDefinitionStepProps {
  draft: CaseAnalysisDraft
  investigation: InvestigationDraft
  error: string
  onChange: (patch: Partial<CaseAnalysisDraft>) => void
}

export function ProblemDefinitionStep({
  draft,
  investigation,
  error,
  onChange,
}: ProblemDefinitionStepProps) {
  function importProblem() {
    onChange({ currentState: investigation.problem })
  }

  return (
    <section className="analysis-step-content" aria-labelledby="problem-definition-title">
      <div className="analysis-section-heading">
        <div>
          <p className="analysis-step-kicker">01 · 문제 정의</p>
          <h2 id="problem-definition-title">문제의 현재와 목표를 살펴봐요</h2>
          <p>사건에서 바꾸고 싶은 점을 직접 정리해 보세요.</p>
        </div>
      </div>

      <div className="analysis-state-grid">
        <article className="analysis-state-card analysis-state-card--current">
          <div className="analysis-state-card-heading">
            <span className="analysis-state-icon"><MapPin size={20} aria-hidden="true" /></span>
            <h3>현재 상태</h3>
          </div>
          <label className="analysis-field">
            <span>지금 어떤 문제가 발생하고 있나요?</span>
            <AutoResizeTextarea
              value={draft.currentState}
              onChange={(event) => onChange({ currentState: event.target.value })}
              rows={2}
              aria-required="true"
            />
          </label>
          <button
            className="analysis-import-button"
            type="button"
            onClick={importProblem}
            disabled={!investigation.problem.trim()}
          >
            <PencilLine size={15} aria-hidden="true" />
            사건 탐구 노트의 문제 가져오기
          </button>
          {!investigation.problem.trim() && (
            <p className="analysis-field-hint">이전 단계에 작성한 문제가 있으면 가져와서 수정할 수 있어요.</p>
          )}
        </article>

        <div className="analysis-state-transition" aria-hidden="true">
          <ArrowRight size={24} />
        </div>

        <article className="analysis-state-card analysis-state-card--goal">
          <div className="analysis-state-card-heading">
            <span className="analysis-state-icon"><Flag size={20} aria-hidden="true" /></span>
            <h3>목표 상태</h3>
          </div>
          <label className="analysis-field">
            <span>문제가 개선되었다면 어떤 모습일까요?</span>
            <AutoResizeTextarea
              value={draft.goalState}
              onChange={(event) => onChange({ goalState: event.target.value })}
              rows={2}
              aria-required="true"
            />
          </label>
        </article>
      </div>

      <article className="analysis-witness-card">
        <div className="analysis-witness-heading">
          <span className="analysis-state-icon"><PencilLine size={19} aria-hidden="true" /></span>
          <label className="analysis-field">
            <span>목격자인 나는 어떤 역할을 할 수 있을까요?</span>
            <AutoResizeTextarea
              value={draft.witnessRole}
              onChange={(event) => onChange({ witnessRole: event.target.value })}
              rows={2}
              aria-required="true"
            />
          </label>
        </div>
      </article>

      {error && <p className="analysis-validation-error" role="alert">{error}</p>}
    </section>
  )
}
