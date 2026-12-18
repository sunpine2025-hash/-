import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import {
  Eye,
  Heart,
  LockKeyhole,
  Send,
  ShieldAlert,
  UserRoundCheck,
} from 'lucide-react'
import type { CaseStudy } from '../../types/case'
import type { LabChatMessage, LabMode } from '../../types/lab'
import { CharacterAvatar } from '../common/CharacterAvatar'

export type LabQuickAction = 'observe' | 'support' | 'help' | 'stop'

interface LabChatPanelProps {
  caseItem: CaseStudy
  roleName: string
  mode: LabMode
  messages: LabChatMessage[]
  activeAction: string | null
  canSend: boolean
  composerHint: string
  isThinking: boolean
  isActive: boolean
  onSend: (message: string) => boolean
  onQuickAction: (action: LabQuickAction) => void
  onStop: () => void
}

function displayTime(message: LabChatMessage) {
  if (message.displayTime) return message.displayTime
  return new Date(message.createdAt).toLocaleTimeString('ko-KR', {
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function LabChatPanel({
  caseItem,
  roleName,
  mode,
  messages,
  activeAction,
  canSend,
  composerHint,
  isThinking,
  isActive,
  onSend,
  onQuickAction,
  onStop,
}: LabChatPanelProps) {
  const [draft, setDraft] = useState('')
  const [isComposing, setIsComposing] = useState(false)
  const messageListRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const list = messageListRef.current
    if (list) list.scrollTo({ top: list.scrollHeight, behavior: 'smooth' })
  }, [isThinking, messages.length])

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const message = draft.trim()
    if (!message || !canSend || isThinking) return
    if (onSend(message)) setDraft('')
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (
      event.key === 'Enter' &&
      !event.shiftKey &&
      !isComposing &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault()
      event.currentTarget.form?.requestSubmit()
    }
  }

  return (
    <section className="lab-chat-card" aria-labelledby="lab-chat-title">
      <p className="lab-education-label">교육용 가상 대화입니다.</p>
      <header className="lab-chat-header">
        <span className="lab-room-mark" aria-hidden="true">R</span>
        <div className="lab-room-copy">
          <h2 id="lab-chat-title">{caseItem.roomName}</h2>
          <p>가상 친구 {roleName} · 목격자 역할</p>
        </div>
        <span className={`lab-mode-chip${mode === 'free' ? ' is-free' : ''}`}>
          {mode === 'free' ? '자유 탐구' : '고정 시나리오'}
        </span>
      </header>

      <div className="lab-current-action" aria-live="polite">
        <Eye size={16} aria-hidden="true" />
        <span>
          현재 알고리즘 행동: {activeAction ?? '실험을 시작하면 현재 단계가 표시돼요.'}
        </span>
      </div>

      <div
        className="lab-chat-messages"
        ref={messageListRef}
        role="log"
        aria-live="polite"
        aria-relevant="additions"
        aria-label={`${caseItem.roomName} 실험 대화`}
      >
        {messages.map((message) => {
          if (message.kind === 'system' || message.kind === 'action') {
            return (
              <div className="lab-chat-event" key={message.id}>
                {message.isPrivate && <LockKeyhole size={13} aria-hidden="true" />}
                <span>{message.content}</span>
              </div>
            )
          }

          const isStudent = message.kind === 'student'
          return (
            <article
              className={`lab-chat-message${isStudent ? ' is-student' : ''}`}
              key={message.id}
            >
              {!isStudent && message.avatar && (
                <CharacterAvatar name={message.sender} variant={message.avatar} />
              )}
              <div className="lab-chat-message-body">
                <div className="lab-chat-message-meta">
                  <strong>{isStudent ? '나 (목격자)' : message.sender}</strong>
                  <time>{displayTime(message)}</time>
                  {message.source === 'ollama' && (
                    <span className="lab-local-ai-tag">로컬 AI</span>
                  )}
                  {message.source === 'fallback' && (
                    <span className="lab-scripted-tag">시나리오</span>
                  )}
                </div>
                <p className="lab-chat-bubble">{message.content}</p>
              </div>
              {isStudent && (
                <CharacterAvatar name="목격자" variant="violet" />
              )}
            </article>
          )
        })}
        {isThinking && (
          <div className="lab-thinking" role="status" aria-live="polite">
            <span className="lab-thinking-dots" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            친구가 입력 중이에요...
          </div>
        )}
      </div>

      <div className="lab-quick-actions" aria-label="안전한 가상 행동">
        <button
          type="button"
          onClick={() => onQuickAction('observe')}
          disabled={!isActive || isThinking}
        >
          <Eye size={15} aria-hidden="true" /> 상황 관찰하기
        </button>
        <button
          type="button"
          onClick={() => onQuickAction('support')}
          disabled={!isActive || isThinking}
        >
          <Heart size={15} aria-hidden="true" /> 개인적으로 지지하기
        </button>
        <button
          type="button"
          onClick={() => onQuickAction('help')}
          disabled={!isActive || isThinking}
        >
          <UserRoundCheck size={15} aria-hidden="true" /> 도움 요청하기
        </button>
        <button
          type="button"
          className="lab-quick-stop"
          onClick={() => onQuickAction('stop')}
          disabled={!isActive || isThinking}
        >
          <ShieldAlert size={15} aria-hidden="true" /> 대화 중단
        </button>
      </div>

      <form className={`lab-chat-composer${canSend ? ' is-ready' : ''}`} onSubmit={submit}>
        <label className="sr-only" htmlFor="lab-message-input">
          가상 단체방에 보낼 메시지
        </label>
        <textarea
          id="lab-message-input"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={handleKeyDown}
          onCompositionStart={() => setIsComposing(true)}
          onCompositionEnd={() => setIsComposing(false)}
          aria-describedby="lab-composer-hint"
          placeholder={
            canSend
              ? '목격자로서 전할 말을 입력해 보세요.'
              : '알고리즘의 실행 블록에서 메시지를 보낼 수 있어요.'
          }
          maxLength={300}
          rows={2}
          disabled={!canSend || isThinking}
        />
        <button
          type="submit"
          className="lab-send-button"
          aria-label="메시지 전송"
          disabled={!draft.trim() || !canSend || isThinking}
        >
          <Send size={17} aria-hidden="true" />
          <span>전송</span>
        </button>
      </form>
      <p className={`lab-composer-hint${canSend ? ' is-ready' : ''}`} id="lab-composer-hint">
        {composerHint}
      </p>
      <div className="lab-chat-footer">
        <p>실제 이름·개인정보를 입력하지 마세요. 실제 사진이나 파일은 사용할 수 없어요.</p>
        <button type="button" className="lab-chat-stop" onClick={onStop} disabled={!isActive}>
          <ShieldAlert size={15} aria-hidden="true" />
          활동 중단
        </button>
      </div>
    </section>
  )
}
