import { useEffect, useRef } from 'react'
import { Eye, X } from 'lucide-react'
import type { CaseStudy, InvestigationDraft } from '../../types/case'

interface AnalysisReviewPanelProps {
  caseItem: CaseStudy
  investigation: InvestigationDraft
  onClose: () => void
}

function ReviewAnswer({ title, value }: { title: string; value: string }) {
  return (
    <section className="analysis-review-answer">
      <h3>{title}</h3>
      <p>{value.trim() || '아직 작성된 내용이 없어요.'}</p>
    </section>
  )
}

export function AnalysisReviewPanel({
  caseItem,
  investigation,
  onClose,
}: AnalysisReviewPanelProps) {
  const panelRef = useRef<HTMLElement>(null)
  const observationMode = investigation.activityMode === 'observation'
  const selectedIds = new Set(investigation.selectedMessageIds)
  const selectedMessages = observationMode
    ? caseItem.observationClues.filter((message) => selectedIds.has(message.id))
    : caseItem.messages.filter((message) => selectedIds.has(message.id))

  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    const previousFocus = document.activeElement
    document.body.style.overflow = 'hidden'
    const firstFocusable = panelRef.current?.querySelector<HTMLElement>(
      'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
    )
    if (firstFocusable) firstFocusable.focus()
    else panelRef.current?.focus()

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
      if (event.key !== 'Tab' || !panelRef.current) return

      const focusable = panelRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
      )
      const first = focusable.item(0)
      const last = focusable.item(focusable.length - 1)
      if (!first || !last) {
        event.preventDefault()
      } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) {
        previousFocus.focus()
      }
    }
  }, [onClose])

  return (
    <div
      className="analysis-review-backdrop"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <aside
        className="analysis-review-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="analysis-review-title"
        ref={panelRef}
        tabIndex={-1}
      >
        <header className="analysis-review-header">
          <div>
            <p className="analysis-step-kicker">CASE {caseItem.number}</p>
            <h2 id="analysis-review-title">사건 다시 보기</h2>
            <p>{caseItem.title}</p>
          </div>
          <button
            type="button"
            className="analysis-icon-button"
            aria-label="사건 다시 보기 닫기"
            onClick={onClose}
          >
            <X size={20} aria-hidden="true" />
          </button>
        </header>

        <div className="analysis-review-content">
          {observationMode ? (
            <section className="analysis-review-conversation" aria-labelledby="review-summary-title">
              <div className="analysis-review-subheading">
                <Eye size={17} aria-hidden="true" />
                <h3 id="review-summary-title">중립적인 상황 요약</h3>
              </div>
              <p>{caseItem.observationSummary}</p>
              {selectedMessages.length > 0 && (
                <ul className="analysis-review-selected">
                  {selectedMessages.map((message) => (
                    <li key={message.id}>{message.text}</li>
                  ))}
                </ul>
              )}
            </section>
          ) : (
            <section className="analysis-review-conversation" aria-labelledby="review-chat-title">
              <div className="analysis-review-subheading">
                <Eye size={17} aria-hidden="true" />
                <h3 id="review-chat-title">{caseItem.roomName}</h3>
              </div>
              <p className="analysis-review-mode-note">교육용 가상 대화입니다.</p>
              <ol className="analysis-review-message-list">
                {caseItem.messages.map((message) => (
                  <li
                    className={selectedIds.has(message.id) ? 'is-selected' : ''}
                    key={message.id}
                  >
                    <span className="analysis-review-message-meta">
                      {message.sender}{message.time ? ` · ${message.time}` : ''}
                    </span>
                    <span>
                      {message.photoPlaceholder ? '가상의 사진이 공유되었습니다.' : message.text}
                    </span>
                    {selectedIds.has(message.id) && <span className="analysis-review-selected-label">내가 선택한 단서</span>}
                  </li>
                ))}
              </ol>
              {selectedMessages.length === 0 && (
                <p className="analysis-review-empty">선택한 메시지가 없어요.</p>
              )}
            </section>
          )}

          <section className="analysis-review-notes" aria-labelledby="review-notes-title">
            <h3 id="review-notes-title">내 사건 탐구 노트</h3>
            <ReviewAnswer title="어떤 문제가 발생했나요?" value={investigation.problem} />
            <ReviewAnswer title="누가 어떤 어려움을 겪고 있나요?" value={investigation.affectedPeople} />
            <ReviewAnswer title="내가 탐구하고 싶은 문제" value={investigation.furtherQuestion} />
          </section>
          <p className="analysis-privacy-notice">
            실제 친구의 이름이나 개인정보는 입력하지 마세요.
          </p>
        </div>
      </aside>
    </div>
  )
}
