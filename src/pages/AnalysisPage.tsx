import { useCallback, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Eye, Save } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { AbstractionStep } from '../components/analysis/AbstractionStep'
import { AnalysisReviewPanel } from '../components/analysis/AnalysisReviewPanel'
import { AnalysisStepNavigation } from '../components/analysis/AnalysisStepNavigation'
import { DecisionConditionsStep } from '../components/analysis/DecisionConditionsStep'
import { ProblemDefinitionStep } from '../components/analysis/ProblemDefinitionStep'
import { CaseIllustrationView } from '../components/illustrations/CaseIllustrations'
import { safetyPrinciples } from '../data/safetyPrinciples'
import { cases } from '../data/cases'
import { useCaseAnalysis } from '../hooks/useCaseAnalysis'
import { loadCaseDraft } from '../utils/caseStudyStorage'
import type { CaseStudy, InvestigationDraft } from '../types/case'
import type {
  AnalysisRouteState,
  AnalysisStep,
} from '../types/analysis'
import '../styles/analysis.css'

const analysisStepOrder: AnalysisStep[] = [
  'problem-definition',
  'core-information',
  'decision-conditions',
]

export function AnalysisPage() {
  const location = useLocation()
  const routeState = location.state as AnalysisRouteState | null
  const caseId = routeState?.caseId ?? new URLSearchParams(location.search).get('caseId')
  const caseItem = cases.find((candidate) => candidate.id === caseId)

  if (!caseItem) {
    return <CaseSelectionPage />
  }

  return (
    <CaseAnalysisWorkspace
      key={caseItem.id}
      caseItem={caseItem}
      routeInvestigation={routeState?.investigation}
    />
  )
}

function CaseSelectionPage() {
  const navigate = useNavigate()

  return (
    <main className="page-container analysis-page">
      <header className="analysis-page-heading">
        <p className="eyebrow">RE:TALK <span aria-hidden="true">/</span> 침묵을 깨는 알고리즘</p>
        <h1>문제 분석실</h1>
        <p>사건에서 필요한 정보를 찾고 해결할 문제를 정의해 보세요.</p>
      </header>
      <section className="analysis-case-selection" aria-labelledby="analysis-case-selection-title">
        <div>
          <h2 id="analysis-case-selection-title">먼저 살펴볼 사건을 선택해 주세요.</h2>
          <p>선택한 사건의 탐구 기록을 이어서 작성할 수 있어요.</p>
        </div>
        <div className="analysis-case-choice-grid">
          {cases.map((caseItem) => (
            <button
              className={`analysis-case-choice case-card--${caseItem.color}`}
              type="button"
              key={caseItem.id}
              onClick={() =>
                navigate('/analysis', {
                  state: { caseId: caseItem.id, caseTitle: caseItem.title },
                })
              }
            >
              <span className="analysis-case-choice-copy">
                <span>CASE {caseItem.number}</span>
                <strong>{caseItem.title}</strong>
                <small>{caseItem.description}</small>
              </span>
              <CaseIllustrationView
                className="analysis-case-choice-illustration"
                type={caseItem.illustration}
              />
            </button>
          ))}
        </div>
      </section>
    </main>
  )
}

function CaseAnalysisWorkspace({
  caseItem,
  routeInvestigation,
}: {
  caseItem: CaseStudy
  routeInvestigation?: InvestigationDraft
}) {
  const navigate = useNavigate()
  const { draft, storageError, updateDraft, setCurrentStep, saveDraft, completeAnalysis } =
    useCaseAnalysis(caseItem)
  const [stepError, setStepError] = useState('')
  const [saveNotice, setSaveNotice] = useState('')
  const [reviewOpen, setReviewOpen] = useState(false)
  const closeReview = useCallback(() => setReviewOpen(false), [])
  const reviewButtonRef = useRef<HTMLButtonElement>(null)
  const [investigation] = useState(() => {
    const stored = loadCaseDraft(caseItem.id, caseItem.title)
    if (stored.exists && !stored.error) return stored.draft
    if (routeInvestigation?.caseId === caseItem.id) return routeInvestigation
    return stored.draft
  })

  const definitionComplete = Boolean(
    draft.currentState.trim() && draft.goalState.trim() && draft.witnessRole.trim(),
  )
  const coreCards = draft.infoCards.filter((card) => card.category === 'core')
  const coreCardIds = new Set(coreCards.map((card) => card.id))
  const unclassifiedCount = draft.infoCards.filter(
    (card) => card.category === 'unclassified',
  ).length
  const abstractionComplete = Boolean(
    unclassifiedCount === 0 &&
      coreCards.length > 0 &&
      draft.rationales.coreCriteria.trim() &&
      draft.rationales.excludedImpact.trim() &&
      draft.rationales.additionalNeeds.trim(),
  )
  const conditionsComplete = Boolean(
    draft.conditions.length >= 2 &&
      draft.conditions.every(
        (condition) =>
          coreCardIds.has(condition.infoCardId) &&
          condition.condition.trim() &&
          condition.yesAction.trim() &&
          condition.noAction.trim() &&
          condition.uncertainAction.trim(),
      ) &&
      safetyPrinciples.every((principle) =>
        draft.checkedSafetyPrincipleIds.includes(principle.id),
      ),
  )
  const completed = {
    'problem-definition': definitionComplete,
    'core-information': abstractionComplete,
    'decision-conditions': draft.analysisComplete && conditionsComplete,
  }
  const canVisit = {
    'problem-definition': true,
    'core-information': definitionComplete,
    'decision-conditions': definitionComplete && abstractionComplete,
  }

  function chooseStep(step: AnalysisStep) {
    if (!canVisit[step]) {
      setStepError(
        step === 'core-information'
          ? '현재 상태, 목표 상태, 목격자의 역할을 먼저 작성해 주세요.'
          : '핵심 정보를 분류하고 판단 근거를 작성한 뒤 이동해 주세요.',
      )
      return
    }

    setStepError('')
    setCurrentStep(step)
  }

  function proceed() {
    setSaveNotice('')
    if (draft.currentStep === 'problem-definition') {
      if (!definitionComplete) {
        setStepError('현재 상태, 목표 상태, 목격자의 역할을 모두 작성해 주세요.')
        return
      }
      setStepError('')
      setCurrentStep('core-information')
      return
    }

    if (draft.currentStep === 'core-information') {
      if (unclassifiedCount > 0) {
        setStepError(`분류하지 않은 정보 카드 ${unclassifiedCount}개를 먼저 분류해 주세요.`)
        return
      }
      if (coreCards.length === 0) {
        setStepError('핵심 정보로 분류한 카드를 한 개 이상 선택해 주세요.')
        return
      }
      if (
        !draft.rationales.coreCriteria.trim() ||
        !draft.rationales.excludedImpact.trim() ||
        !draft.rationales.additionalNeeds.trim()
      ) {
        setStepError('세 가지 판단 근거를 작성해 주세요. 해당 영역이 비어 있다면 그 이유를 적을 수 있어요.')
        return
      }
      setStepError('')
      setCurrentStep('decision-conditions')
      return
    }

    if (!conditionsComplete) {
      const missing: string[] = []
      if (draft.conditions.length < 2) missing.push('판단 조건 2개 이상')
      if (draft.conditions.some((condition) => !coreCardIds.has(condition.infoCardId))) {
        missing.push('각 조건을 현재 핵심 요소와 연결')
      }
      if (
        draft.conditions.some(
          (condition) =>
            !condition.condition.trim() ||
            !condition.yesAction.trim() ||
            !condition.noAction.trim() ||
            !condition.uncertainAction.trim(),
        )
      ) {
        missing.push('각 조건과 예·아니오·판단 어려움의 행동')
      }
      if (!safetyPrinciples.every((principle) =>
        draft.checkedSafetyPrincipleIds.includes(principle.id),
      )) {
        missing.push('안전 원칙 확인')
      }
      setStepError(`다음 항목을 먼저 작성해 주세요: ${missing.join(', ')}.`)
      return
    }

    const saved = completeAnalysis()
    if (saved.error) {
      setStepError(saved.error)
      return
    }
    setStepError('')
    navigate('/design', {
      state: {
        caseId: caseItem.id,
        caseTitle: caseItem.title,
        analysis: saved.draft,
        safetyPrinciples,
      },
    })
  }

  function goBack() {
    const currentIndex = analysisStepOrder.indexOf(draft.currentStep)
    if (currentIndex > 0) {
      setStepError('')
      setCurrentStep(analysisStepOrder[currentIndex - 1])
    }
  }

  function saveTemporaryDraft() {
    const result = saveDraft()
    setSaveNotice(result.error ? '' : '문제 분석 기록을 임시 저장했어요.')
    setStepError(result.error ?? '')
  }

  return (
    <main className="page-container analysis-page">
      <Link className="back-link analysis-back-link" to={`/cases/${caseItem.id}`}>
        <ArrowLeft size={17} aria-hidden="true" />
        사건 탐구로 돌아가기
      </Link>

      <header className="analysis-page-heading analysis-page-heading--case">
        <div>
          <p className="eyebrow">RE:TALK <span aria-hidden="true">/</span> 침묵을 깨는 알고리즘</p>
          <h1>문제 분석실</h1>
          <p>사건에서 필요한 정보를 찾고 해결할 문제를 정의해 보세요.</p>
        </div>
        <div className="analysis-case-summary">
          <div className="analysis-case-summary-copy">
            <span>CASE {caseItem.number}</span>
            <strong>{caseItem.title}</strong>
          </div>
          <CaseIllustrationView
            className="analysis-case-summary-illustration"
            type={caseItem.illustration}
          />
          <button
            className="analysis-review-trigger"
            ref={reviewButtonRef}
            type="button"
            onClick={() => setReviewOpen(true)}
          >
            <Eye size={16} aria-hidden="true" />
            사건 다시 보기
          </button>
        </div>
      </header>

      <AnalysisStepNavigation
        currentStep={draft.currentStep}
        completed={completed}
        canVisit={canVisit}
        onSelect={chooseStep}
      />

      <div className="analysis-workspace">
        {draft.currentStep === 'problem-definition' && (
          <ProblemDefinitionStep
            draft={draft}
            investigation={investigation}
            error={stepError}
            onChange={(patch) => {
              setSaveNotice('')
              setStepError('')
              updateDraft(patch)
            }}
          />
        )}
        {draft.currentStep === 'core-information' && (
          <AbstractionStep
            draft={draft}
            error={stepError}
            onChange={(patch) => {
              setSaveNotice('')
              setStepError('')
              updateDraft(patch)
            }}
          />
        )}
        {draft.currentStep === 'decision-conditions' && (
          <DecisionConditionsStep
            draft={draft}
            error={stepError}
            onChange={(patch) => {
              setSaveNotice('')
              setStepError('')
              updateDraft(patch)
            }}
          />
        )}
        {storageError && <p className="analysis-storage-error" role="alert">{storageError}</p>}
        {saveNotice && <p className="analysis-save-notice" role="status">{saveNotice}</p>}
      </div>

      <footer className="analysis-page-actions">
        {draft.currentStep !== analysisStepOrder[0] ? (
          <button className="analysis-secondary-button" type="button" onClick={goBack}>
            <ArrowLeft size={16} aria-hidden="true" />
            이전 단계
          </button>
        ) : <span aria-hidden="true" />}
        <div className="analysis-page-actions-right">
          <button className="analysis-secondary-button" type="button" onClick={saveTemporaryDraft}>
            <Save size={16} aria-hidden="true" />
            임시 저장
          </button>
          <button className="analysis-primary-button" type="button" onClick={proceed}>
            {draft.currentStep === 'decision-conditions'
              ? '알고리즘 설계실로 이동'
              : '다음 단계'}
            <ArrowRight size={18} aria-hidden="true" />
          </button>
        </div>
      </footer>

      {reviewOpen && (
        <AnalysisReviewPanel
          caseItem={caseItem}
          investigation={investigation}
          onClose={closeReview}
        />
      )}
    </main>
  )
}
