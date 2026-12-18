import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Check,
  Eye,
  FastForward,
  Pause,
  Play,
  RotateCcw,
  Square,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import type { CaseActivityMode, CaseStudy, ChatMessage } from '../../types/case'
import { CharacterAvatar } from '../common/CharacterAvatar'

interface ConversationPanelProps {
  caseItem: CaseStudy
  activityMode: CaseActivityMode
  selectedMessageIds: string[]
  onToggleMessage: (messageId: string) => void
  onActivityModeChange: (mode: CaseActivityMode) => void
}

function ChatBubble({
  message,
  selected,
  onToggle,
}: {
  message: ChatMessage
  selected: boolean
  onToggle: () => void
}) {
  return (
    <div className={`chat-message${selected ? ' is-selected' : ''}`}>
      <CharacterAvatar name={message.sender} variant={message.avatar} />
      <div className="chat-message-body">
        <div className="chat-message-meta">
          <span>{message.sender}</span>
          {message.time && <time>{message.time}</time>}
        </div>
        <button
          className="message-bubble"
          type="button"
          aria-pressed={selected}
          aria-label={`${message.sender}, ${message.text}${selected ? ', 단서 선택됨' : ', 단서 선택'}`}
          onClick={onToggle}
        >
          {message.photoPlaceholder && (
            <span className="photo-placeholder" role="img" aria-label="실제 사진이 아닌 가상 이미지">
              <svg viewBox="0 0 108 66" aria-hidden="true">
                <rect x="1" y="1" width="106" height="64" rx="9" fill="#E9F5F1" />
                <circle cx="78" cy="18" r="8" fill="#FFD978" />
                <path d="m8 55 27-27 17 17 15-12 33 22H8Z" fill="#8CCDB8" />
              </svg>
              <span>가상 이미지</span>
            </span>
          )}
          <span className="message-bubble-text">{message.text}</span>
          <span className={`message-selection-mark${selected ? ' is-selected' : ''}`} aria-hidden="true">
            {selected && <Check size={13} strokeWidth={3} />}
          </span>
        </button>
      </div>
    </div>
  )
}

export function ConversationPanel({
  caseItem,
  activityMode,
  selectedMessageIds,
  onToggleMessage,
  onActivityModeChange,
}: ConversationPanelProps) {
  const [visibleCount, setVisibleCount] = useState(1)
  const [isPaused, setIsPaused] = useState(false)
  const [stopDialogOpen, setStopDialogOpen] = useState(false)
  const messageListRef = useRef<HTMLDivElement>(null)
  const stopDialogRef = useRef<HTMLDialogElement>(null)
  const observationMode = activityMode === 'observation'
  const participants = useMemo(
    () => new Set(caseItem.messages.map((message) => message.sender)).size,
    [caseItem.messages],
  )
  const isComplete = visibleCount >= caseItem.messages.length

  useEffect(() => {
    if (isPaused || isComplete || observationMode || stopDialogOpen) return

    const timer = window.setTimeout(() => {
      setVisibleCount((count) => Math.min(count + 1, caseItem.messages.length))
    }, 1000)

    return () => window.clearTimeout(timer)
  }, [
    caseItem.messages.length,
    isComplete,
    isPaused,
    observationMode,
    stopDialogOpen,
    visibleCount,
  ])

  useEffect(() => {
    const list = messageListRef.current
    if (list) list.scrollTo({ top: list.scrollHeight, behavior: 'smooth' })
  }, [visibleCount, observationMode])

  useEffect(() => {
    const dialog = stopDialogRef.current
    if (!dialog) return

    if (stopDialogOpen && !dialog.open) dialog.showModal()
    if (!stopDialogOpen && dialog.open) dialog.close()
  }, [stopDialogOpen])

  function replay() {
    onActivityModeChange('conversation')
    setIsPaused(false)
    setVisibleCount(1)
  }

  function showAll() {
    setIsPaused(true)
    setVisibleCount(caseItem.messages.length)
  }

  function stopActivity() {
    setIsPaused(true)
    setStopDialogOpen(true)
  }

  function switchToObservation() {
    onActivityModeChange('observation')
    setIsPaused(true)
    setStopDialogOpen(false)
  }

  function continueActivity() {
    setStopDialogOpen(false)
    setIsPaused(false)
  }

  return (
    <section className="conversation-panel" aria-labelledby="conversation-title">
      {stopDialogOpen ? (
        <div className="conversation-hidden" aria-hidden="true">
          대화를 잠시 가렸어요.
        </div>
      ) : (
        <>
          <p className="chat-education-label">교육용 가상 대화입니다.</p>
          <header className="conversation-header">
            <div className="conversation-room-icon" aria-hidden="true">R</div>
            <div className="conversation-room-details">
              <h2 id="conversation-title">{caseItem.roomName}</h2>
              <p>{participants}명 참여 · 가상 단체 채팅방</p>
            </div>
            <span className="observer-badge">
              <Eye size={15} aria-hidden="true" /> 목격자
            </span>
          </header>

          <div className="conversation-controls" aria-label="대화 재생 설정">
            {observationMode ? (
              <button
                type="button"
                className="conversation-control"
                onClick={() => onActivityModeChange('conversation')}
              >
                <Play size={16} aria-hidden="true" />
                가상 대화 보기
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className="conversation-control"
                  onClick={() => setIsPaused((paused) => !paused)}
                  aria-label={isPaused ? '대화 다시 재생' : '대화 일시 정지'}
                >
                  {isPaused ? <Play size={16} aria-hidden="true" /> : <Pause size={16} aria-hidden="true" />}
                  {isPaused ? '재생' : '일시정지'}
                </button>
                <button type="button" className="conversation-control" onClick={replay}>
                  <RotateCcw size={16} aria-hidden="true" />
                  다시 재생
                </button>
                <button
                  type="button"
                  className="conversation-control"
                  onClick={showAll}
                  disabled={isComplete}
                >
                  <FastForward size={16} aria-hidden="true" />
                  전체 보기
                </button>
              </>
            )}
          </div>

          <p className="observer-instruction">
            {observationMode
              ? '상황 요약을 읽고 탐구에 필요한 단서를 눌러 보세요.'
              : '대화를 관찰하고 중요하다고 생각하는 메시지를 눌러 표시해 보세요.'}
          </p>

          {observationMode ? (
            <div className="observation-summary">
              <div className="observation-summary-heading">
                <Eye size={18} aria-hidden="true" />
                <h3>중립적인 상황 요약</h3>
              </div>
              <p>{caseItem.observationSummary}</p>
              <div className="observation-clues" aria-label="요약에서 찾은 단서">
                {caseItem.observationClues.map((clue) => {
                  const selected = selectedMessageIds.includes(clue.id)
                  return (
                    <button
                      className={`observation-clue${selected ? ' is-selected' : ''}`}
                      key={clue.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => onToggleMessage(clue.id)}
                    >
                      <span>{clue.text}</span>
                      <span className="message-selection-mark" aria-hidden="true">
                        {selected && <Check size={13} strokeWidth={3} />}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          ) : (
            <div
              className="conversation-messages"
              ref={messageListRef}
              role="log"
              aria-live="polite"
              aria-relevant="additions"
              aria-label={`${caseItem.roomName} 대화`}
            >
              {caseItem.messages.slice(0, visibleCount).map((message) => (
                <ChatBubble
                  key={message.id}
                  message={message}
                  selected={selectedMessageIds.includes(message.id)}
                  onToggle={() => onToggleMessage(message.id)}
                />
              ))}
              {caseItem.witnessNote && isComplete && (
                <aside className="witness-situation">
                  <Eye size={17} aria-hidden="true" />
                  <p>{caseItem.witnessNote}</p>
                </aside>
              )}
              {!isComplete && (
                <p className="conversation-progress" aria-live="off">
                  대화가 순서대로 나타나요 · {visibleCount}/{caseItem.messages.length}
                </p>
              )}
            </div>
          )}

          <footer className="conversation-footer">
            <span>직접 메시지를 보내지 않는 관찰 활동이에요.</span>
            <button className="stop-experience" type="button" onClick={stopActivity}>
              <Square size={14} fill="currentColor" aria-hidden="true" />
              활동 중단
            </button>
          </footer>
        </>
      )}

      <dialog
        ref={stopDialogRef}
        className="activity-stop-dialog"
        aria-labelledby="activity-stop-title"
        onCancel={(event) => {
          event.preventDefault()
          continueActivity()
        }}
      >
        <div className="stop-dialog-icon" aria-hidden="true">
          <Eye size={22} />
        </div>
        <h2 id="activity-stop-title">활동을 잠시 멈췄어요</h2>
        <p>대화는 가려져 있어요. 원하는 방식으로 계속해도 괜찮아요.</p>
        <div className="stop-dialog-actions">
          <Link className="stop-dialog-choice stop-dialog-choice--primary" to="/">
            사건 목록으로 돌아가기
          </Link>
          <button
            className="stop-dialog-choice"
            type="button"
            onClick={switchToObservation}
          >
            관찰 활동으로 전환하기
          </button>
          <button
            className="stop-dialog-choice stop-dialog-choice--quiet"
            type="button"
            onClick={continueActivity}
          >
            활동 계속하기
          </button>
        </div>
      </dialog>
    </section>
  )
}
