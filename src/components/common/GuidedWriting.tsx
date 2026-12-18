import { useId, useState } from 'react'
import type { DecisionCondition } from '../../types/analysis'
import {
  conditionTopics,
  type ConditionTopicId,
} from '../../data/guidedWriting'
import '../../styles/guided-writing.css'

type WritingMode = 'choose' | 'write'

interface GuidedTextEditorProps {
  label: string
  hint: string
  example: string
  value: string
  suggestions: string[]
  rows?: number
  onChange: (value: string) => void
}

export function GuidedTextEditor({
  label,
  hint,
  example,
  value,
  suggestions,
  rows = 2,
  onChange,
}: GuidedTextEditorProps) {
  const [mode, setMode] = useState<WritingMode>('choose')
  const inputId = useId()

  return (
    <div className="guided-writing">
      <div className="guided-writing-heading">
        <strong>{label}</strong>
        <div className="guided-writing-modes" role="group" aria-label={`${label} 작성 방식`}>
          <button
            type="button"
            className={mode === 'choose' ? 'is-selected' : ''}
            aria-pressed={mode === 'choose'}
            onClick={() => setMode('choose')}
          >
            선택해서 만들기
          </button>
          <button
            type="button"
            className={mode === 'write' ? 'is-selected' : ''}
            aria-pressed={mode === 'write'}
            onClick={() => setMode('write')}
          >
            직접 작성하기
          </button>
        </div>
      </div>
      <p className="guided-writing-hint">{hint}</p>
      {mode === 'choose' && suggestions.length > 0 && (
        <div className="guided-writing-options" aria-label={`${label} 선택지`}>
          {suggestions.map((suggestion) => (
            <button
              type="button"
              className={value === suggestion ? 'is-selected' : ''}
              aria-pressed={value === suggestion}
              key={suggestion}
              onClick={() => onChange(suggestion)}
            >
              {suggestion}
            </button>
          ))}
          <button
            className="is-custom"
            type="button"
            onClick={() => setMode('write')}
          >
            직접 작성하기
          </button>
        </div>
      )}
      <label className="guided-writing-preview" htmlFor={inputId}>
        <span>{mode === 'choose' ? '선택한 내용을 자유롭게 수정할 수 있어요.' : '내가 작성한 내용'}</span>
        <textarea
          id={inputId}
          value={value}
          rows={rows}
          onChange={(event) => onChange(event.target.value)}
          placeholder={`예: ${example}`}
        />
      </label>
    </div>
  )
}

export interface ConditionComposition {
  condition: string
  reasoning: string
  sourceConditionId?: string | null
}

interface ConditionComposerProps {
  value: string
  reasoning?: string
  savedConditions?: DecisionCondition[]
  onChange: (composition: ConditionComposition) => void
  onSelectSavedCondition?: (condition: DecisionCondition) => void
}

export function ConditionComposer({
  value,
  reasoning = '',
  savedConditions = [],
  onChange,
  onSelectSavedCondition,
}: ConditionComposerProps) {
  const [mode, setMode] = useState<WritingMode>('choose')
  const [topicId, setTopicId] = useState<ConditionTopicId | null>(null)
  const conditionId = useId()
  const reasoningId = useId()
  const activeTopic = conditionTopics.find((topic) => topic.id === topicId)
  const actionLikeWords = [
    '도와준다',
    '말한다',
    '요청한다',
    '기록한다',
    '찾아간다',
    '물어본다',
    '중단한다',
    '지원한다',
    '알린다',
  ]
  const looksLikeAction =
    actionLikeWords.some((word) => value.includes(word)) &&
    !/(인가|있는가|했는가|할 수 있는가|어떤가|무엇인가|\?)/.test(value)

  function chooseTopic(nextTopicId: ConditionTopicId) {
    setTopicId(nextTopicId)
    if (nextTopicId === 'other') setMode('write')
  }

  function chooseCondition(condition: string) {
    onChange({
      condition,
      reasoning,
      sourceConditionId: null,
    })
  }

  function chooseSavedCondition(condition: DecisionCondition) {
    setTopicId(null)
    onChange({
      condition: condition.condition,
      reasoning: condition.reasoning ?? reasoning,
      sourceConditionId: condition.id,
    })
    onSelectSavedCondition?.(condition)
  }

  return (
    <section className="guided-writing guided-condition-composer">
      <div className="guided-writing-heading">
        <strong>무엇을 확인하고 싶나요?</strong>
        <div className="guided-writing-modes" role="group" aria-label="판단 조건 작성 방식">
          <button
            type="button"
            className={mode === 'choose' ? 'is-selected' : ''}
            aria-pressed={mode === 'choose'}
            onClick={() => setMode('choose')}
          >
            선택해서 만들기
          </button>
          <button
            type="button"
            className={mode === 'write' ? 'is-selected' : ''}
            aria-pressed={mode === 'write'}
            onClick={() => setMode('write')}
          >
            직접 작성하기
          </button>
        </div>
      </div>
      <p className="guided-writing-hint">
        먼저 살펴볼 정보를 고르고, 조건과 행동의 연결은 직접 생각해 보세요.
      </p>

      {mode === 'choose' && savedConditions.length > 0 && (
        <section className="guided-saved-conditions" aria-label="문제 분석실에서 작성한 조건">
          <h4>문제 분석실에서 작성한 판단 조건</h4>
          <div className="guided-writing-options">
            {savedConditions.map((condition) => (
              <button
                type="button"
                key={condition.id}
                className={value === condition.condition ? 'is-selected' : ''}
                aria-pressed={value === condition.condition}
                onClick={() => chooseSavedCondition(condition)}
              >
                {condition.condition || '내용이 비어 있는 조건'}
              </button>
            ))}
          </div>
        </section>
      )}

      {mode === 'choose' && (
        <>
          <div className="guided-condition-topics" role="group" aria-label="확인할 정보 선택">
            {conditionTopics.map((topic) => (
              <button
                type="button"
                key={topic.id}
                className={topicId === topic.id ? 'is-selected' : ''}
                aria-pressed={topicId === topic.id}
                onClick={() => chooseTopic(topic.id)}
              >
                {topic.label}
              </button>
            ))}
          </div>
          {activeTopic && activeTopic.id !== 'other' && (
            <section className="guided-condition-options">
              <h4>어떤 점을 확인할까요?</h4>
              <div className="guided-writing-options">
                {activeTopic.suggestions.map((suggestion) => (
                  <button
                    type="button"
                    key={suggestion}
                    className={value === suggestion ? 'is-selected' : ''}
                    aria-pressed={value === suggestion}
                    onClick={() => chooseCondition(suggestion)}
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </section>
          )}
        </>
      )}

      <label className="guided-writing-preview" htmlFor={conditionId}>
        <span>{mode === 'choose' ? '선택한 조건 미리보기 · 자유롭게 수정할 수 있어요.' : '직접 작성한 판단 조건'}</span>
        {looksLikeAction && (
          <small className="guided-format-hint">
            이것은 행동에 가까워요. 어떤 상황인지 확인하는 질문으로 바꿔 볼까요?
          </small>
        )}
        <textarea
          id={conditionId}
          value={value}
          rows={2}
          onChange={(event) => onChange({ condition: event.target.value, reasoning })}
          placeholder="예: 놀리는 행동이 계속되고 있는가?"
        />
      </label>
      <label className="guided-writing-reason" htmlFor={reasoningId}>
        <span>이 조건이 중요하다고 생각한 이유는 무엇인가요?</span>
        <input
          id={reasoningId}
          value={reasoning}
          onChange={(event) => onChange({ condition: value, reasoning: event.target.value })}
          placeholder="짧게 이유를 적어 보세요."
        />
      </label>
    </section>
  )
}
