import { ArrowLeft } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ConversationPanel } from '../components/cases/ConversationPanel'
import { InvestigationNotebook } from '../components/cases/InvestigationNotebook'
import { CaseIllustrationView } from '../components/illustrations/CaseIllustrations'
import { cases } from '../data/cases'
import { useInvestigationDraft } from '../hooks/useInvestigationDraft'
import type { LearningStep } from '../types/case'

const learningSteps: { id: LearningStep; label: string }[] = [
  { id: 'case-exploration', label: '사건 탐구' },
  { id: 'problem-analysis', label: '문제 분석' },
  { id: 'design', label: '설계실' },
  { id: 'lab', label: '실험실' },
  { id: 'report', label: '성장 기록' },
]

export function CasePage() {
  const { id = '' } = useParams()
  return <CaseStudyPage key={id} id={id} />
}

function CaseStudyPage({ id }: { id: string }) {
  const caseItem = cases.find((item) => item.id === id)
  const navigate = useNavigate()
  const { draft, storageError, updateDraft, saveDraft, resetDraft } =
    useInvestigationDraft({
      id: caseItem?.id ?? id,
      title: caseItem?.title ?? '사건 탐구',
    })

  if (!caseItem) {
    return (
      <main className="page-container subpage">
        <Link className="back-link" to="/">
          <ArrowLeft size={18} aria-hidden="true" />
          사건 목록
        </Link>
        <h1>사건을 찾을 수 없어요</h1>
      </main>
    )
  }

  const activeCase = caseItem

  function toggleMessage(messageId: string) {
    const selected = new Set(draft.selectedMessageIds)
    if (selected.has(messageId)) selected.delete(messageId)
    else selected.add(messageId)
    updateDraft({ selectedMessageIds: [...selected] })
  }

  function removeMessage(messageId: string) {
    updateDraft({
      selectedMessageIds: draft.selectedMessageIds.filter((id) => id !== messageId),
    })
  }

  function continueToAnalysis() {
    const saved = saveDraft({ progressStep: 'problem-analysis' })
    navigate('/analysis', {
      state: {
        caseId: activeCase.id,
        caseTitle: activeCase.title,
        investigation: saved.draft,
      },
    })
  }

  return (
    <main className="page-container case-page">
      <Link className="back-link" to="/">
        <ArrowLeft size={18} aria-hidden="true" />
        사건 목록
      </Link>

      <section className="case-detail-heading" aria-labelledby="case-title">
        <div>
          <p className="case-detail-number">CASE {activeCase.number}</p>
          <h1 id="case-title">{activeCase.title}</h1>
          <p className="case-detail-description">{activeCase.description}</p>
          <p className="case-role-note">목격자의 시선으로 살펴보세요.</p>
        </div>
        <CaseIllustrationView
          className="case-heading-illustration"
          type={activeCase.illustration}
        />
      </section>

      <nav className="learning-stepper" aria-label="학습 진행 단계">
        <ol>
          {learningSteps.map((step, index) => (
            <li
              key={step.id}
              className={draft.progressStep === step.id ? 'is-current' : ''}
              aria-current={draft.progressStep === step.id ? 'step' : undefined}
            >
              <span className="step-number">{index + 1}</span>
              <span>{step.label}</span>
            </li>
          ))}
        </ol>
      </nav>

      <div className="case-workspace">
        <ConversationPanel
          key={activeCase.id}
          caseItem={activeCase}
          activityMode={draft.activityMode}
          selectedMessageIds={draft.selectedMessageIds}
          onToggleMessage={toggleMessage}
          onActivityModeChange={(activityMode) => updateDraft({ activityMode })}
        />
        <InvestigationNotebook
          key={activeCase.id}
          caseItem={activeCase}
          draft={draft}
          storageError={storageError}
          onDraftChange={updateDraft}
          onRemoveMessage={removeMessage}
          onSave={() => saveDraft()}
          onReset={resetDraft}
          onContinue={continueToAnalysis}
        />
      </div>
    </main>
  )
}
