import { useEffect, useRef } from 'react'
import { ArrowRight, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { CaseStudy } from '../../types/case'
import type { CaseAnalysisDraft, SafetyPrinciple } from '../../types/analysis'

interface DesignReviewPanelProps {
  caseItem: CaseStudy
  analysis: CaseAnalysisDraft | null
  principles: SafetyPrinciple[]
  onClose: () => void
}

export function DesignReviewPanel({
  caseItem,
  analysis,
  principles,
  onClose,
}: DesignReviewPanelProps) {
  const panelRef = useRef<HTMLElement>(null)

  useEffect(() => {
    const previousFocus = document.activeElement
    panelRef.current?.focus()

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) {
        previousFocus.focus()
      }
    }
  }, [onClose])

  const coreCards =
    analysis?.infoCards.filter((card) => card.category === 'core') ?? []
  const additionalCards =
    analysis?.infoCards.filter((card) => card.category === 'additional') ?? []

  return (
    <div
      className="design-review-backdrop"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <aside
        className="design-review-panel"
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="design-review-title"
        tabIndex={-1}
      >
        <header className="design-review-header">
          <div>
            <p className="eyebrow">CASE {caseItem.number}</p>
            <h2 id="design-review-title">문제 분석 다시 보기</h2>
            <p>{caseItem.title}</p>
          </div>
          <button
            className="design-icon-button"
            type="button"
            aria-label="문제 분석 패널 닫기"
            onClick={onClose}
          >
            <X size={20} aria-hidden="true" />
          </button>
        </header>
        {analysis ? (
          <div className="design-review-content">
            <ReviewSection title="현재 상태" text={analysis.currentState} />
            <ReviewSection title="목표 상태" text={analysis.goalState} />
            <ReviewSection title="목격자의 역할" text={analysis.witnessRole} />
            <ReviewList title="핵심 정보" items={coreCards.map((card) => card.text)} />
            <ReviewList
              title="추가 확인 정보"
              items={additionalCards.map((card) => card.text)}
            />
            <section className="design-review-section">
              <h3>내가 만든 판단 조건</h3>
              {analysis.conditions.length ? (
                <ol className="design-review-condition-list">
                  {analysis.conditions.map((condition) => (
                    <li key={condition.id}>
                      <strong>{condition.condition || '조건 질문을 작성 중이에요.'}</strong>
                      <span>예: {condition.yesAction || '아직 작성되지 않았어요.'}</span>
                      <span>아니오: {condition.noAction || '아직 작성되지 않았어요.'}</span>
                      <span>판단 어려움: {condition.uncertainAction || '아직 작성되지 않았어요.'}</span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="design-review-empty">아직 작성한 판단 조건이 없어요.</p>
              )}
            </section>
            <ReviewList title="공통 안전 원칙" items={principles.map((item) => item.text)} />
          </div>
        ) : (
          <div className="design-review-missing">
            <p>아직 문제 분석 기록이 없어요.</p>
            <Link
              to="/analysis"
              state={{ caseId: caseItem.id, caseTitle: caseItem.title }}
            >
              문제 분석실로 이동
              <ArrowRight size={17} aria-hidden="true" />
            </Link>
          </div>
        )}
      </aside>
    </div>
  )
}

function ReviewSection({ title, text }: { title: string; text: string }) {
  return (
    <section className="design-review-section">
      <h3>{title}</h3>
      <p>{text.trim() || '아직 작성되지 않았어요.'}</p>
    </section>
  )
}

function ReviewList({ title, items }: { title: string; items: string[] }) {
  return (
    <section className="design-review-section">
      <h3>{title}</h3>
      {items.length ? (
        <ul>
          {items.map((item, index) => (
            <li key={`${title}-${index}`}>{item}</li>
          ))}
        </ul>
      ) : (
        <p className="design-review-empty">아직 선택한 항목이 없어요.</p>
      )}
    </section>
  )
}
