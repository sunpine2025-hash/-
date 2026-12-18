import { useState } from 'react'
import { ArrowDown, Plus, ShieldCheck, Trash2 } from 'lucide-react'
import type { CaseAnalysisDraft, DecisionCondition } from '../../types/analysis'
import { safetyPrinciples } from '../../data/safetyPrinciples'
import { ConditionComposer } from '../common/GuidedWriting'
import { AutoResizeTextarea } from '../common/AutoResizeTextarea'

interface DecisionConditionsStepProps {
  draft: CaseAnalysisDraft
  error: string
  onChange: (patch: Partial<CaseAnalysisDraft>) => void
}

function createConditionId() {
  return `condition-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

export function DecisionConditionsStep({
  draft,
  error,
  onChange,
}: DecisionConditionsStepProps) {
  const coreCards = draft.infoCards.filter((card) => card.category === 'core')
  const coreCardIds = coreCards.map((card) => card.id)
  const [selectedCoreInfoId, setSelectedCoreInfoId] = useState(coreCardIds[0] ?? '')
  const activeCoreInfoId = coreCardIds.includes(selectedCoreInfoId)
    ? selectedCoreInfoId
    : (coreCardIds[0] ?? '')
  const activeCoreCard = coreCards.find((card) => card.id === activeCoreInfoId)
  const unlinkedConditions = draft.conditions.filter(
    (condition) => !coreCardIds.includes(condition.infoCardId),
  )

  function addCondition() {
    if (!activeCoreCard) return
    const newCondition: DecisionCondition = {
      id: createConditionId(),
      infoCardId: activeCoreCard.id,
      condition: '',
      yesAction: '',
      noAction: '',
      uncertainAction: '',
    }
    onChange({ conditions: [...draft.conditions, newCondition] })
  }

  function updateCondition(
    conditionId: string,
    patch: Partial<DecisionCondition>,
  ) {
    onChange({
      conditions: draft.conditions.map((condition) =>
        condition.id === conditionId ? { ...condition, ...patch } : condition,
      ),
    })
  }

  function removeCondition(conditionId: string) {
    onChange({
      conditions: draft.conditions.filter((condition) => condition.id !== conditionId),
    })
  }

  function toggleSafetyPrinciple(principleId: string, checked: boolean) {
    const nextIds = checked
      ? [...draft.checkedSafetyPrincipleIds, principleId]
      : draft.checkedSafetyPrincipleIds.filter((id) => id !== principleId)
    const allConfirmed = safetyPrinciples.every((principle) =>
      nextIds.includes(principle.id),
    )
    onChange({
      checkedSafetyPrincipleIds: nextIds,
      safetyConfirmed: allConfirmed,
    })
  }

  return (
    <section className="analysis-step-content" aria-labelledby="decision-conditions-title">
      <div className="analysis-section-heading">
        <div>
          <p className="analysis-step-kicker">03 · 판단 조건 만들기</p>
          <h2 id="decision-conditions-title">정보를 판단 조건으로 바꿔 보세요.</h2>
          <p>앞에서 선택한 핵심 정보를 바탕으로 예 또는 아니오로 판단할 수 있는 질문을 만들어 보세요.</p>
        </div>
      </div>

      <section className="analysis-core-picker" aria-labelledby="core-picker-title">
        <div className="analysis-zone-heading">
          <div>
            <h3 id="core-picker-title">선택한 핵심 요소</h3>
            <p>핵심 요소를 선택하면 그 정보와 연결된 조건을 작성할 수 있어요.</p>
          </div>
          <span>{coreCards.length}</span>
        </div>
        <div className="analysis-core-card-list">
          {coreCards.map((card) => (
            <button
              className={`analysis-core-card${card.id === activeCoreInfoId ? ' is-selected' : ''}`}
              type="button"
              key={card.id}
              aria-pressed={card.id === activeCoreInfoId}
              onClick={() => setSelectedCoreInfoId(card.id)}
            >
              {card.text}
            </button>
          ))}
          {coreCards.length === 0 && (
            <p className="analysis-empty-zone">이전 단계에서 핵심 정보를 먼저 선택해 주세요.</p>
          )}
        </div>
      </section>

      {activeCoreCard && (
        <div className="analysis-selected-core">
          <span>선택한 요소</span>
          <strong>{activeCoreCard.text}</strong>
          <ArrowDown size={20} aria-hidden="true" />
          <p>이 정보를 예 또는 아니오로 확인할 수 있는 질문으로 바꿔 보세요.</p>
          <button
            type="button"
            className="analysis-secondary-button"
            onClick={addCondition}
          >
            <Plus size={16} aria-hidden="true" />
            이 핵심 요소로 조건 추가
          </button>
        </div>
      )}

      {unlinkedConditions.length > 0 && (
        <p className="analysis-link-warning" role="status">
          핵심 정보 분류가 바뀌어 연결되지 않은 조건이 {unlinkedConditions.length}개 있어요.
          아래에서 현재 핵심 요소와 다시 연결해 주세요.
        </p>
      )}

      <section className="analysis-condition-list" aria-labelledby="conditions-list-title">
        <div className="analysis-zone-heading">
          <div>
            <h3 id="conditions-list-title">내가 만든 판단 조건</h3>
            <p>조건과 각 경우의 행동을 직접 작성하고 수정할 수 있어요.</p>
          </div>
          <span>{draft.conditions.length}개 · 2개 이상</span>
        </div>
        {draft.conditions.length > 0 ? (
          <div className="analysis-condition-stack">
            {draft.conditions.map((condition, index) => {
              const linkedCard = coreCards.find((card) => card.id === condition.infoCardId)
              return (
                <article className="analysis-condition-card" key={condition.id}>
                  <header className="analysis-condition-card-heading">
                    <span>조건 {index + 1}</span>
                    <button
                      type="button"
                      className="analysis-icon-button"
                      aria-label={`조건 ${index + 1} 삭제`}
                      onClick={() => removeCondition(condition.id)}
                    >
                      <Trash2 size={17} aria-hidden="true" />
                    </button>
                  </header>

                  <label className="analysis-field analysis-condition-info">
                    <span>연결할 핵심 요소</span>
                    <select
                      value={linkedCard ? condition.infoCardId : ''}
                      onChange={(event) =>
                        updateCondition(condition.id, { infoCardId: event.target.value })
                      }
                    >
                      <option value="">핵심 요소를 다시 선택하세요</option>
                      {coreCards.map((card) => (
                        <option value={card.id} key={card.id}>{card.text}</option>
                      ))}
                    </select>
                    {linkedCard && <small>{linkedCard.text}</small>}
                  </label>

                  <div className="analysis-condition-flow">
                    <div className="analysis-condition-question">
                      <span className="analysis-flow-label">판단 조건</span>
                      <ConditionComposer
                        value={condition.condition}
                        reasoning={condition.reasoning}
                        onChange={({ condition: nextCondition, reasoning }) =>
                          updateCondition(condition.id, {
                            condition: nextCondition,
                            reasoning,
                          })
                        }
                      />
                    </div>
                    <ArrowDown className="analysis-flow-arrow" size={18} aria-hidden="true" />
                    <div className="analysis-condition-actions">
                      <label className="analysis-condition-branch is-yes">
                        <span>예</span>
                        <AutoResizeTextarea
                          value={condition.yesAction}
                          onChange={(event) =>
                            updateCondition(condition.id, { yesAction: event.target.value })
                          }
                          rows={1}
                          aria-label={`조건 ${index + 1} 예일 때 행동`}
                          aria-required="true"
                        />
                      </label>
                      <label className="analysis-condition-branch is-no">
                        <span>아니오</span>
                        <AutoResizeTextarea
                          value={condition.noAction}
                          onChange={(event) =>
                            updateCondition(condition.id, { noAction: event.target.value })
                          }
                          rows={1}
                          aria-label={`조건 ${index + 1} 아니오일 때 행동`}
                          aria-required="true"
                        />
                      </label>
                    </div>
                    <label className="analysis-condition-branch is-uncertain">
                      <span>판단하기 어려울 때</span>
                      <AutoResizeTextarea
                        value={condition.uncertainAction}
                        onChange={(event) =>
                          updateCondition(condition.id, {
                            uncertainAction: event.target.value,
                          })
                        }
                        rows={1}
                        aria-label={`조건 ${index + 1} 판단하기 어려울 때 행동`}
                        aria-required="true"
                      />
                    </label>
                  </div>
                </article>
              )
            })}
          </div>
        ) : (
          <p className="analysis-empty-zone">핵심 요소를 선택하고 조건을 추가해 보세요.</p>
        )}
      </section>

      <aside className="analysis-safety-card" aria-labelledby="safety-principles-title">
        <div className="analysis-safety-heading">
          <span><ShieldCheck size={21} aria-hidden="true" /></span>
          <div>
            <h3 id="safety-principles-title">안전 원칙 확인</h3>
            <p>내 조건과 별도로, 활동 중 기억할 원칙을 확인해 주세요.</p>
          </div>
        </div>
        <div className="analysis-safety-list">
          {safetyPrinciples.map((principle) => (
            <label className="analysis-safety-item" key={principle.id}>
              <input
                type="checkbox"
                checked={draft.checkedSafetyPrincipleIds.includes(principle.id)}
                onChange={(event) =>
                  toggleSafetyPrinciple(principle.id, event.target.checked)
                }
              />
              <span>{principle.text}</span>
            </label>
          ))}
        </div>
        <p className="analysis-safety-reminder">
          안전한 행동을 정하기 어렵다면 무리해 직접 개입하기보다 안전을 확인하고 믿을 수 있는 어른의 도움을 생각해 보세요.
        </p>
      </aside>

      {error && <p className="analysis-validation-error" role="alert">{error}</p>}
    </section>
  )
}
