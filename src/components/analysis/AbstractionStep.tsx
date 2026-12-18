import { useState } from 'react'
import type { DragEvent, FormEvent } from 'react'
import { ArrowRight, Info, Plus } from 'lucide-react'
import type {
  AnalysisInfoCard,
  CaseAnalysisDraft,
  InformationCategory,
} from '../../types/analysis'
import { AutoResizeTextarea } from '../common/AutoResizeTextarea'

const categoryDetails: {
  id: InformationCategory
  title: string
  description: string
  className: string
}[] = [
  {
    id: 'core',
    title: '핵심 정보',
    description: '문제 해결에 직접 필요한 정보',
    className: 'is-core',
  },
  {
    id: 'additional',
    title: '추가 확인 정보',
    description: '판단하기 위해 더 알아야 하는 정보',
    className: 'is-additional',
  },
  {
    id: 'exclude',
    title: '제외할 정보',
    description: '현재 문제 해결과 관련성이 낮은 정보',
    className: 'is-excluded',
  },
]

interface AbstractionStepProps {
  draft: CaseAnalysisDraft
  error: string
  onChange: (patch: Partial<CaseAnalysisDraft>) => void
}

function InfoCardButton({
  card,
  selected,
  onSelect,
  onDragStart,
  onDragEnd,
}: {
  card: AnalysisInfoCard
  selected: boolean
  onSelect: () => void
  onDragStart: (event: DragEvent<HTMLButtonElement>) => void
  onDragEnd: () => void
}) {
  return (
    <button
      className={`analysis-info-card${selected ? ' is-selected' : ''}${card.origin === 'student' ? ' is-student-card' : ''}`}
      type="button"
      draggable
      aria-pressed={selected}
      onClick={onSelect}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
    >
      <span>{card.text}</span>
      {card.origin === 'student' && <span className="analysis-info-origin">내가 추가</span>}
    </button>
  )
}

export function AbstractionStep({
  draft,
  error,
  onChange,
}: AbstractionStepProps) {
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null)
  const [draggingCardId, setDraggingCardId] = useState<string | null>(null)
  const [dragOverCategory, setDragOverCategory] =
    useState<InformationCategory | null>(null)
  const [newCardText, setNewCardText] = useState('')
  const [localError, setLocalError] = useState('')
  const unclassifiedCards = draft.infoCards.filter(
    (card) => card.category === 'unclassified',
  )
  const selectedCard = draft.infoCards.find((card) => card.id === selectedCardId)
  const classifiedCount = draft.infoCards.length - unclassifiedCards.length

  function updateCategory(cardId: string, category: InformationCategory) {
    onChange({
      infoCards: draft.infoCards.map((card) =>
        card.id === cardId ? { ...card, category } : card,
      ),
    })
    setLocalError('')
  }

  function classifySelected(category: InformationCategory) {
    if (!selectedCard) return
    updateCategory(selectedCard.id, category)
  }

  function startDragging(
    cardId: string,
    event: DragEvent<HTMLButtonElement>,
  ) {
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', cardId)
    setDraggingCardId(cardId)
    setSelectedCardId(cardId)
  }

  function dropCard(event: DragEvent<HTMLElement>, category: InformationCategory) {
    event.preventDefault()
    const cardId = event.dataTransfer.getData('text/plain') || draggingCardId
    if (cardId && draft.infoCards.some((card) => card.id === cardId)) {
      updateCategory(cardId, category)
      setSelectedCardId(cardId)
    }
    setDraggingCardId(null)
    setDragOverCategory(null)
  }

  function addCard(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const text = newCardText.trim()
    if (!text) {
      setLocalError('추가할 정보 내용을 입력해 주세요.')
      return
    }

    const id = `student-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
    const card: AnalysisInfoCard = {
      id,
      text,
      origin: 'student',
      category: 'unclassified',
    }
    onChange({ infoCards: [...draft.infoCards, card] })
    setNewCardText('')
    setSelectedCardId(id)
    setLocalError('')
  }

  function rationaleHint(category: InformationCategory) {
    const count = draft.infoCards.filter((card) => card.category === category).length
    return count === 0
      ? '이 영역에 넣은 정보가 없다면 비워 둔 이유를 설명해 보세요.'
      : ''
  }

  const activeError = localError || error

  return (
    <section className="analysis-step-content" aria-labelledby="abstraction-title">
      <div className="analysis-section-heading analysis-section-heading--split">
        <div>
          <p className="analysis-step-kicker">02 · 핵심 요소 추출</p>
          <h2 id="abstraction-title">핵심 요소를 찾아라!</h2>
          <p>문제 해결에 필요한 정보를 구분해 보세요.</p>
        </div>
        <div className="analysis-progress-meter" aria-label={`${classifiedCount}개 중 ${draft.infoCards.length}개 분류 완료`}>
          <span>{classifiedCount}개 분류 완료</span>
          <progress value={classifiedCount} max={Math.max(draft.infoCards.length, 1)} />
          <small>{draft.infoCards.length}개 정보 카드</small>
        </div>
      </div>

      <section
        className={`analysis-card-pool${dragOverCategory === 'unclassified' ? ' is-drop-target' : ''}`}
        aria-labelledby="unclassified-title"
        onDragOver={(event) => {
          event.preventDefault()
          setDragOverCategory('unclassified')
        }}
        onDrop={(event) => dropCard(event, 'unclassified')}
      >
        <div className="analysis-zone-heading">
          <div>
            <h3 id="unclassified-title">분류하지 않은 정보</h3>
            <p>카드를 눌러 선택한 뒤, 분류할 영역의 버튼을 누르거나 끌어 옮겨 보세요.</p>
          </div>
          <span>{unclassifiedCards.length}</span>
        </div>
        <div className="analysis-info-card-list">
          {unclassifiedCards.map((card) => (
            <InfoCardButton
              key={card.id}
              card={card}
              selected={card.id === selectedCardId}
              onSelect={() => setSelectedCardId(card.id === selectedCardId ? null : card.id)}
              onDragStart={(event) => startDragging(card.id, event)}
              onDragEnd={() => {
                setDraggingCardId(null)
                setDragOverCategory(null)
              }}
            />
          ))}
          {unclassifiedCards.length === 0 && (
            <p className="analysis-empty-zone">모든 정보 카드가 분류되었어요.</p>
          )}
        </div>
        {selectedCard && selectedCard.category !== 'unclassified' && (
          <button
            className="analysis-zone-action"
            type="button"
            onClick={() => classifySelected('unclassified')}
          >
            선택한 카드를 미분류 영역으로 되돌리기
          </button>
        )}
      </section>

      <div className="analysis-category-grid">
        {categoryDetails.map((category) => {
          const cards = draft.infoCards.filter((card) => card.category === category.id)
          return (
            <section
              className={`analysis-category-zone ${category.className}${dragOverCategory === category.id ? ' is-drop-target' : ''}`}
              key={category.id}
              aria-labelledby={`category-${category.id}`}
              onDragOver={(event) => {
                event.preventDefault()
                setDragOverCategory(category.id)
              }}
              onDrop={(event) => dropCard(event, category.id)}
            >
              <div className="analysis-zone-heading">
                <div>
                  <h3 id={`category-${category.id}`}>{category.title}</h3>
                  <p>{category.description}</p>
                </div>
                <span>{cards.length}</span>
              </div>
              <div className="analysis-info-card-list">
                {cards.map((card) => (
                  <InfoCardButton
                    key={card.id}
                    card={card}
                    selected={card.id === selectedCardId}
                    onSelect={() => setSelectedCardId(card.id === selectedCardId ? null : card.id)}
                    onDragStart={(event) => startDragging(card.id, event)}
                    onDragEnd={() => {
                      setDraggingCardId(null)
                      setDragOverCategory(null)
                    }}
                  />
                ))}
                {cards.length === 0 && (
                  <p className="analysis-empty-zone">아직 이 영역에 분류한 정보가 없어요.</p>
                )}
              </div>
              <button
                className="analysis-zone-action"
                type="button"
                disabled={!selectedCard || selectedCard.category === category.id}
                onClick={() => classifySelected(category.id)}
              >
                {selectedCard?.category === category.id
                  ? '선택한 정보가 이 영역에 있어요'
                  : '선택한 정보를 이 영역으로 분류'}
              </button>
            </section>
          )
        })}
      </div>

      <form className="analysis-add-card-form" onSubmit={addCard}>
        <label className="analysis-field">
          <span>새로운 정보 카드 추가</span>
          <input
            value={newCardText}
            onChange={(event) => setNewCardText(event.target.value)}
            maxLength={140}
            placeholder="추가로 살펴보고 싶은 정보를 적어 보세요."
          />
        </label>
        <button type="submit" className="analysis-secondary-button">
          <Plus size={16} aria-hidden="true" />
          카드 추가
        </button>
      </form>

      <section className="analysis-rationales" aria-labelledby="rationales-title">
        <div className="analysis-rationales-heading">
          <Info size={18} aria-hidden="true" />
          <div>
            <h3 id="rationales-title">내 분류의 판단 근거</h3>
            <p>정답을 찾기보다, 어떤 기준으로 판단했는지 돌아보세요.</p>
          </div>
        </div>
        <label className="analysis-field">
          <span>어떤 기준으로 핵심 정보를 선택했나요?</span>
          <AutoResizeTextarea
            value={draft.rationales.coreCriteria}
            onChange={(event) =>
              onChange({
                rationales: { ...draft.rationales, coreCriteria: event.target.value },
              })
            }
            rows={1}
          />
        </label>
        <label className="analysis-field">
          <span>제외한 정보가 문제 해결에 미치는 영향은 무엇인가요?</span>
          <AutoResizeTextarea
            value={draft.rationales.excludedImpact}
            onChange={(event) =>
              onChange({
                rationales: { ...draft.rationales, excludedImpact: event.target.value },
              })
            }
            rows={1}
          />
          {rationaleHint('exclude') && (
            <small className="analysis-field-hint">{rationaleHint('exclude')}</small>
          )}
        </label>
        <label className="analysis-field">
          <span>추가로 확인해야 할 정보가 있다면 왜 필요한가요?</span>
          <AutoResizeTextarea
            value={draft.rationales.additionalNeeds}
            onChange={(event) =>
              onChange({
                rationales: { ...draft.rationales, additionalNeeds: event.target.value },
              })
            }
            rows={1}
          />
          {rationaleHint('additional') && (
            <small className="analysis-field-hint">{rationaleHint('additional')}</small>
          )}
        </label>
      </section>

      {activeError && <p className="analysis-validation-error" role="alert">{activeError}</p>}
      <p className="analysis-privacy-notice">
        실제 친구의 이름이나 개인정보는 입력하지 마세요.
      </p>
      <p className="analysis-step-hint">
        모든 카드를 분류하고 핵심 정보 한 개 이상과 판단 근거를 작성하면 다음 단계로 갈 수 있어요.
        <ArrowRight size={15} aria-hidden="true" />
      </p>
    </section>
  )
}
