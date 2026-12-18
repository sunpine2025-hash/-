import { useContext } from 'react'
import {
  GitBranch,
  Heart,
  Play,
  Repeat,
  ShieldCheck,
  Square,
  UserRoundCheck,
} from 'lucide-react'
import { Handle, Position, type NodeProps } from '@xyflow/react'
import type { DesignFlowNode, DesignNodeData } from '../../types/design'
import { DesignNodeEditorContext } from './DesignNodeEditorContext'

const blockDetails = {
  start: { label: '시작', Icon: Play },
  action: { label: '실행', Icon: Square },
  decision: { label: '판단', Icon: GitBranch },
  repeat: { label: '반복', Icon: Repeat },
  help: { label: '도움 요청', Icon: UserRoundCheck },
  support: { label: '지원', Icon: Heart },
  end: { label: '종료', Icon: ShieldCheck },
} satisfies Record<
  DesignNodeData['blockType'],
  { label: string; Icon: typeof Play }
>

const branchDetails = {
  yes: { label: '예', className: 'is-yes', left: '22%' },
  no: { label: '아니오', className: 'is-no', left: '50%' },
  uncertain: {
    label: '판단 어려움',
    className: 'is-uncertain',
    left: '78%',
  },
} as const

export function DesignBlockNode({
  id,
  data,
  selected,
}: NodeProps<DesignFlowNode>) {
  const editor = useContext(DesignNodeEditorContext)
  const { label, Icon } = blockDetails[data.blockType]
  const isStart = data.blockType === 'start'
  const isEnd = data.blockType === 'end'
  const isDecision = data.blockType === 'decision'
  const isRepeat = data.blockType === 'repeat'
  const content =
    data.blockType === 'start'
      ? '시작'
      : data.safetyGate
        ? '위험 신호가 있거나 안전한지 확실하지 않은가요?'
        : data.content.trim() || '더블 클릭해 내용을 작성해 보세요.'

  return (
    <div
      className={[
        'design-flow-node',
        `design-flow-node--${data.blockType}`,
        data.safetyGate ? 'is-safety-gate' : '',
        selected ? 'is-selected' : '',
        editor?.highlightedNodeId === id ? 'is-check-target' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      onDoubleClick={() => editor?.focusNodeForEditing(id)}
      aria-label={`${label} 블록`}
    >
      {!isStart && (
        <Handle
          type="target"
          position={Position.Top}
          id="in"
          className="design-handle design-handle--target"
        />
      )}
      <div className="design-flow-node-heading">
        <span className="design-flow-node-icon">
          <Icon size={16} aria-hidden="true" />
        </span>
        <span>{data.safetyGate ? '안전 확인' : label}</span>
      </div>
      <div className="design-flow-node-content" title={content}>
        {content}
      </div>
      {isDecision && (
        <div className="design-flow-branches">
          {Object.entries(branchDetails).map(([id, branch]) => (
            <span className={`design-flow-branch ${branch.className}`} key={id}>
              {branch.label}
              <Handle
                type="source"
                position={Position.Bottom}
                id={id}
                className="design-handle design-handle--source"
                aria-label={`${branch.label} 분기 연결점`}
                style={{ left: branch.left }}
              />
            </span>
          ))}
        </div>
      )}
      {isRepeat && (
        <div className="design-flow-branches">
          <span className="design-flow-branch is-repeat">
            반복
            <Handle
              type="source"
              position={Position.Bottom}
              id="repeat"
              className="design-handle design-handle--source"
              aria-label="반복 경로 연결점"
              style={{ left: '30%' }}
            />
          </span>
          <span className="design-flow-branch is-exit">
            종료
            <Handle
              type="source"
              position={Position.Bottom}
              id="exit"
              className="design-handle design-handle--source"
              aria-label="종료 경로 연결점"
              style={{ left: '70%' }}
            />
          </span>
        </div>
      )}
      {!isDecision && !isRepeat && !isEnd && (
        <Handle
          type="source"
          position={Position.Bottom}
          id="out"
          className="design-handle design-handle--source"
        />
      )}
      {isEnd && (
        <span className="design-flow-terminal-mark" aria-hidden="true" />
      )}
      {data.blockType === 'repeat' && (
        <small className="design-flow-repeat-limit">
          최대 {data.maxRepeat ?? 2}회
        </small>
      )}
    </div>
  )
}
