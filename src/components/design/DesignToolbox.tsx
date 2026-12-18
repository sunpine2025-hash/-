import type { DragEvent } from 'react'
import {
  GitBranch,
  Heart,
  Repeat,
  ShieldCheck,
  Square,
  UserRoundCheck,
} from 'lucide-react'
import type { DecisionCondition } from '../../types/analysis'
import type { DecisionBranch, DesignBlockType } from '../../types/design'

export type PaletteBlockId = DesignBlockType | 'safety-check'

const paletteBlocks: {
  id: PaletteBlockId
  title: string
  description: string
  className: string
  Icon: typeof Square
}[] = [
  {
    id: 'action',
    title: '실행 블록',
    description: '직접 수행할 행동',
    className: 'is-action',
    Icon: Square,
  },
  {
    id: 'decision',
    title: '판단 블록',
    description: '조건을 확인하고 분기',
    className: 'is-decision',
    Icon: GitBranch,
  },
  {
    id: 'safety-check',
    title: '안전 확인',
    description: '위험·불확실 시 도움 경로 확인',
    className: 'is-safety',
    Icon: ShieldCheck,
  },
  {
    id: 'repeat',
    title: '반복 블록',
    description: '최대 1~3회 다시 확인',
    className: 'is-repeat',
    Icon: Repeat,
  },
  {
    id: 'help',
    title: '도움 요청 블록',
    description: '믿을 수 있는 어른에게 알림',
    className: 'is-help',
    Icon: UserRoundCheck,
  },
  {
    id: 'support',
    title: '지원 블록',
    description: '당사자의 의사를 존중하는 행동',
    className: 'is-support',
    Icon: Heart,
  },
  {
    id: 'end',
    title: '종료 블록',
    description: '절차를 마치는 이유 작성',
    className: 'is-end',
    Icon: ShieldCheck,
  },
]

interface DesignToolboxProps {
  conditions: DecisionCondition[]
  analysisAvailable: boolean
  onAddBlock: (blockType: PaletteBlockId) => void
  onAddCondition: (condition: DecisionCondition) => void
  onAddBranchAction: (
    condition: DecisionCondition,
    branch: DecisionBranch,
  ) => void
}

function handlePaletteDrag(
  event: DragEvent<HTMLButtonElement>,
  blockType: PaletteBlockId,
) {
  event.dataTransfer.setData('application/re-talk-block', blockType)
  event.dataTransfer.effectAllowed = 'copy'
}

function handleConditionDrag(
  event: DragEvent<HTMLButtonElement>,
  conditionId: string,
) {
  event.dataTransfer.setData('application/re-talk-condition', conditionId)
  event.dataTransfer.effectAllowed = 'copy'
}

export function DesignToolbox({
  conditions,
  analysisAvailable,
  onAddBlock,
  onAddCondition,
  onAddBranchAction,
}: DesignToolboxProps) {
  return (
    <aside className="design-toolbox" aria-label="알고리즘 블록 도구함">
      <div className="design-panel-heading">
        <div>
          <p className="design-panel-kicker">BLOCKS</p>
          <h2>블록 도구함</h2>
        </div>
      </div>
      <div className="design-start-locked">
        <span className="design-palette-icon is-start"><ShieldCheck size={17} aria-hidden="true" /></span>
        <span><strong>시작 블록</strong><small>순서도에 1개 제공 · 삭제할 수 없음</small></span>
        <span className="design-lock-mark" aria-hidden="true">고정</span>
      </div>
      <div className="design-palette-list">
        {paletteBlocks.map(({ id, title, description, className, Icon }) => (
          <button
            className="design-palette-block"
            type="button"
            draggable
            key={id}
            onClick={() => onAddBlock(id)}
            onDragStart={(event) => handlePaletteDrag(event, id)}
          >
            <span className={`design-palette-icon ${className}`}>
              <Icon size={17} aria-hidden="true" />
            </span>
            <span className="design-palette-copy">
              <strong>{title}</strong>
              <small>{description}</small>
            </span>
          </button>
        ))}
      </div>

      <section className="design-import-section" aria-labelledby="design-conditions-title">
        <div className="design-import-heading">
          <div>
            <p className="design-panel-kicker">FROM STEP 3</p>
            <h3 id="design-conditions-title">내가 만든 판단 조건</h3>
          </div>
          <span>{conditions.length}</span>
        </div>
        {!analysisAvailable && (
          <p className="design-import-empty">
            문제 분석 기록이 없어요. 먼저 분석실에서 판단 조건을 작성해 보세요.
          </p>
        )}
        {analysisAvailable && conditions.length === 0 && (
          <p className="design-import-empty">
            아직 가져올 판단 조건이 없어요. 직접 판단 블록을 만들 수 있어요.
          </p>
        )}
        <div className="design-condition-import-list">
          {conditions.map((condition, index) => (
            <article className="design-condition-import-card" key={condition.id}>
              <button
                type="button"
                className="design-condition-import-main"
                draggable
                onClick={() => onAddCondition(condition)}
                onDragStart={(event) => handleConditionDrag(event, condition.id)}
              >
                <span>조건 {index + 1} · 판단 블록으로 추가</span>
                <strong>{condition.condition || '작성 중인 조건'}</strong>
              </button>
              <div className="design-condition-actions">
                {([
                  ['yes', '예', condition.yesAction],
                  ['no', '아니오', condition.noAction],
                  ['uncertain', '판단 어려움', condition.uncertainAction],
                ] as const).map(([branch, label, action]) => (
                  <button
                    type="button"
                    className={`design-condition-action is-${branch}`}
                    key={branch}
                    disabled={!action.trim()}
                    onClick={() => onAddBranchAction(condition, branch)}
                    title={action || `${label} 행동이 아직 작성되지 않았어요.`}
                  >
                    {label} 행동 추가
                  </button>
                ))}
              </div>
            </article>
          ))}
        </div>
        <p className="design-toolbox-note">
          행동을 가져온 뒤에도 순서도에서 직접 위치와 연결을 정해 주세요.
        </p>
      </section>
    </aside>
  )
}
