import { useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowRight, RotateCcw, Save, X } from 'lucide-react'
import type { CaseStudy, InvestigationDraft } from '../../types/case'
import { AutoResizeTextarea } from '../common/AutoResizeTextarea'

interface InvestigationNotebookProps {
  caseItem: CaseStudy
  draft: InvestigationDraft
  storageError: string | null
  onDraftChange: (patch: Partial<InvestigationDraft>) => void
  onSave: () => { draft: InvestigationDraft; error: string | null }
  onReset: () => void
  onRemoveMessage: (messageId: string) => void
  onContinue: (draft: InvestigationDraft) => void
}

export function InvestigationNotebook({
  caseItem,
  draft,
  storageError,
  onDraftChange,
  onSave,
  onReset,
  onRemoveMessage,
  onContinue,
}: InvestigationNotebookProps) {
  const [formError, setFormError] = useState('')
  const [saveNotice, setSaveNotice] = useState('')
  const selectableClues = [...caseItem.messages, ...caseItem.observationClues]
  const selectedMessages = selectableClues.filter((message) =>
    draft.selectedMessageIds.includes(message.id),
  )

  function continueToAnalysis(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const missing: string[] = []
    if (selectedMessages.length === 0) missing.push('핵심 메시지 선택')
    if (!draft.problem.trim()) missing.push('발생한 문제')
    if (!draft.affectedPeople.trim()) missing.push('어려움을 겪는 사람')
    if (!draft.furtherQuestion.trim()) missing.push('더 알아보고 싶은 점')

    if (missing.length > 0) {
      setFormError(`다음 항목을 먼저 작성해 주세요: ${missing.join(', ')}.`)
      return
    }

    setFormError('')
    onContinue(draft)
  }

  function saveTemporaryDraft() {
    const result = onSave()
    setSaveNotice(result.error ? '' : '임시 저장했어요.')
  }

  function confirmReset() {
    const confirmed = window.confirm(
      `CASE ${caseItem.number} 탐구 노트와 선택한 단서를 초기화할까요?`,
    )
    if (!confirmed) return

    onReset()
    setFormError('')
    setSaveNotice('탐구 노트를 초기화했어요.')
  }

  return (
    <section className="investigation-notebook" aria-labelledby="notebook-title">
      <div className="notebook-heading">
        <div>
          <p className="notebook-kicker">STEP 01 · 사건 탐구</p>
          <h2 id="notebook-title">사건 탐구 노트</h2>
        </div>
        <div className="notebook-heading-actions">
          <span className="selected-count">{selectedMessages.length}개 선택</span>
          <button
            className="reset-draft-button"
            type="button"
            onClick={confirmReset}
            aria-label="이 사건 탐구 노트 초기화"
          >
            <RotateCcw size={15} aria-hidden="true" />
            초기화
          </button>
        </div>
      </div>
      <p className="notebook-intro">
        대화를 관찰하고 중요하다고 생각하는 부분을 직접 찾아보세요.
      </p>

      <form onSubmit={continueToAnalysis} noValidate>
        <section className="notebook-section" aria-labelledby="clues-title">
          <div className="notebook-section-heading">
            <h3 id="clues-title">내가 발견한 단서</h3>
            <span>{selectedMessages.length}</span>
          </div>
          {selectedMessages.length > 0 ? (
            <ul className="selected-message-list">
              {selectedMessages.map((message) => (
                <li className="selected-message" key={message.id}>
                  <div>
                    <span className="selected-message-sender">
                      {message.source === 'observation'
                        ? '관찰 요약'
                        : `${message.sender} · ${message.time}`}
                    </span>
                    <p>{message.photoPlaceholder ? '가상의 사진이 공유됨' : message.text}</p>
                  </div>
                  <button
                    type="button"
                    className="remove-selected-message"
                    aria-label={`${message.sender}의 선택 메시지 삭제`}
                    onClick={() =>
                      onRemoveMessage(message.id)
                    }
                  >
                    <X size={16} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="empty-selection">왼쪽 대화에서 중요하다고 생각하는 부분을 눌러 표시해 보세요.</p>
          )}
        </section>

        <label className="notebook-field">
          <span>어떤 문제가 발생했나요? <span className="required-mark">필수</span></span>
          <AutoResizeTextarea
            value={draft.problem}
            onChange={(event) => onDraftChange({ problem: event.target.value })}
            aria-required="true"
            placeholder="문제를 직접 적어 보세요."
            rows={1}
          />
        </label>

        <label className="notebook-field">
          <span>누가 어떤 어려움을 겪고 있나요? <span className="required-mark">필수</span></span>
          <AutoResizeTextarea
            value={draft.affectedPeople}
            onChange={(event) => onDraftChange({ affectedPeople: event.target.value })}
            aria-required="true"
            placeholder="어려움을 겪는 사람을 살펴보세요."
            rows={1}
          />
        </label>

        <label className="notebook-field">
          <span>내가 탐구하고 싶은 문제 <span className="required-mark">필수</span></span>
          <AutoResizeTextarea
            value={draft.furtherQuestion}
            onChange={(event) => onDraftChange({ furtherQuestion: event.target.value })}
            aria-required="true"
            placeholder="더 알아보고 싶은 질문을 적어 보세요."
            rows={1}
          />
        </label>

        <p className="privacy-notice">
          실제 친구의 이름이나 개인정보는 입력하지 마세요. 작성 내용은 이 기기의 브라우저에 자동 저장됩니다.
        </p>
        {storageError && <p className="storage-error" role="status">{storageError}</p>}
        {formError && <p className="form-error" role="alert">{formError}</p>}
        {saveNotice && <p className="save-notice" role="status">{saveNotice}</p>}
        <p className="form-requirements">
          단서를 하나 이상 선택하고 세 가지 질문을 모두 작성하면 다음 단계로 갈 수 있어요.
        </p>
        <div className="notebook-actions">
          <button
            className="secondary-button"
            type="button"
            onClick={saveTemporaryDraft}
          >
            <Save size={17} aria-hidden="true" />
            임시 저장
          </button>
          <button className="primary-button" type="submit">
            문제 분석으로 이동
            <ArrowRight size={19} aria-hidden="true" />
          </button>
        </div>
      </form>
    </section>
  )
}
