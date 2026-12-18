import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Copy,
  Link2,
  Trash2,
} from 'lucide-react'
import type { DecisionCondition } from '../../types/analysis'
import type {
  AlgorithmCheck,
  AlgorithmValidationResult,
  DecisionBranch,
  DesignFlowEdge,
  DesignFlowNode,
  DesignNodeData,
} from '../../types/design'

interface DesignInspectorProps {
  nodes: DesignFlowNode[]
  edges: DesignFlowEdge[]
  selectedNode: DesignFlowNode | null
  selectedEdge: DesignFlowEdge | null
  conditions: DecisionCondition[]
  validation: AlgorithmValidationResult
  onUpdateNode: (nodeId: string, patch: Partial<DesignNodeData>) => void
  onDuplicateNode: (node: DesignFlowNode) => void
  onDeleteNode: (nodeId: string) => void
  onDeleteEdge: (edgeId: string) => void
  onImportBranchAction: (
    condition: DecisionCondition,
    branch: DecisionBranch,
  ) => void
  onSelectCheck: (check: AlgorithmCheck) => void
}

const typeNames: Record<DesignNodeData['blockType'], string> = {
  start: '시작 블록',
  action: '실행 블록',
  decision: '판단 블록',
  repeat: '반복 블록',
  help: '도움 요청 블록',
  support: '지원 블록',
  end: '종료 블록',
}

const branchLabels = [
  ['yes', '예'],
  ['no', '아니오'],
  ['uncertain', '판단 어려움'],
] as const

function nodeDescription(node: DesignFlowNode | undefined) {
  if (!node) return '블록을 찾을 수 없음'
  return `${typeNames[node.data.blockType]} · ${
    node.data.content.trim() || '내용 미작성'
  }`
}

function CheckIcon({ severity }: { severity: AlgorithmCheck['severity'] }) {
  if (severity === 'error') return <AlertCircle size={16} aria-hidden="true" />
  if (severity === 'warning') return <AlertTriangle size={16} aria-hidden="true" />
  return <CheckCircle2 size={16} aria-hidden="true" />
}

export function DesignInspector({
  nodes,
  edges,
  selectedNode,
  selectedEdge,
  conditions,
  validation,
  onUpdateNode,
  onDuplicateNode,
  onDeleteNode,
  onDeleteEdge,
  onImportBranchAction,
  onSelectCheck,
}: DesignInspectorProps) {
  const previousNodes = selectedNode
    ? edges
        .filter((edge) => edge.target === selectedNode.id)
        .map((edge) => nodes.find((node) => node.id === edge.source))
    : []
  const nextNodes = selectedNode
    ? edges
        .filter((edge) => edge.source === selectedNode.id)
        .map((edge) => nodes.find((node) => node.id === edge.target))
    : []
  const sourceCondition = selectedNode?.data.sourceConditionId
    ? conditions.find(
        (condition) => condition.id === selectedNode.data.sourceConditionId,
      )
    : undefined
  const issueCount = validation.checks.filter(
    (check) => check.severity === 'error',
  ).length
  const warningCount = validation.checks.filter(
    (check) => check.severity === 'warning',
  ).length

  return (
    <aside className="design-inspector" aria-label="블록 속성 및 설계 점검">
      <div className="design-panel-heading">
        <div>
          <p className="design-panel-kicker">INSPECTOR</p>
          <h2>{selectedNode ? '블록 속성' : selectedEdge ? '연결 속성' : '설계 점검'}</h2>
        </div>
        {selectedNode && (
          <span className={`design-block-type-pill is-${selectedNode.data.blockType}`}>
            {typeNames[selectedNode.data.blockType]}
          </span>
        )}
      </div>

      {selectedNode ? (
        <div className="design-inspector-content">
          <p className="design-selected-id">ID · {selectedNode.id}</p>
          {selectedNode.data.blockType === 'start' ? (
            <div className="design-fixed-message">
              시작 블록은 알고리즘마다 1개만 사용할 수 있으며 삭제할 수 없어요.
            </div>
          ) : selectedNode.data.safetyGate ? (
            <div className="design-fixed-message">
              공통 안전 확인 단계예요. 위험 신호나 안전 여부가 불확실할 때는 도움 요청 경로로 연결해 주세요.
            </div>
          ) : (
            <label className="design-inspector-field">
              <span>
                {selectedNode.data.blockType === 'decision'
                  ? '판단 조건'
                  : selectedNode.data.blockType === 'end'
                    ? '종료 이유'
                    : '블록 내용'}
              </span>
              <textarea
                rows={3}
                value={selectedNode.data.content}
                onChange={(event) =>
                  onUpdateNode(selectedNode.id, { content: event.target.value })
                }
                placeholder="학생이 직접 내용을 입력해 주세요."
                aria-label={`${typeNames[selectedNode.data.blockType]} 내용`}
              />
              {!selectedNode.data.content.trim() && (
                <small className="design-field-warning">내용을 작성하면 더 알아보기 쉬워요.</small>
              )}
            </label>
          )}

          {selectedNode.data.blockType === 'repeat' && (
            <>
              <label className="design-inspector-field">
                <span>다시 확인할 조건</span>
                <textarea
                  rows={2}
                  value={selectedNode.data.repeatCondition ?? ''}
                  onChange={(event) =>
                    onUpdateNode(selectedNode.id, {
                      repeatCondition: event.target.value,
                    })
                  }
                  placeholder="무엇을 다시 확인할지 적어 보세요."
                />
              </label>
              <label className="design-inspector-field">
                <span>최대 반복 횟수</span>
                <select
                  value={selectedNode.data.maxRepeat ?? 2}
                  onChange={(event) =>
                    onUpdateNode(selectedNode.id, {
                      maxRepeat: Number(event.target.value) as 1 | 2 | 3,
                    })
                  }
                >
                  <option value={1}>1회</option>
                  <option value={2}>2회</option>
                  <option value={3}>3회</option>
                </select>
              </label>
              <p className="design-inspector-note">
                상황 확인이나 안전한 대안 점검에 사용하고, 상대를 계속 설득하거나 대화를 강요하지 않아요.
              </p>
            </>
          )}

          {selectedNode.data.blockType === 'decision' && (
            <section className="design-branch-status" aria-label="판단 경로 연결 상태">
              <h3>분기 연결 상태</h3>
              {branchLabels.map(([branch, label]) => {
                const connected = edges.some(
                  (edge) =>
                    edge.source === selectedNode.id &&
                    edge.sourceHandle === branch,
                )
                return (
                  <p className={`is-${branch}`} key={branch}>
                    <span>{label}</span>
                    <strong>{connected ? '연결됨' : '연결되지 않음'}</strong>
                  </p>
                )
              })}
            </section>
          )}

          {selectedNode.data.blockType === 'repeat' && (
            <section className="design-branch-status" aria-label="반복 경로 연결 상태">
              <h3>반복·종료 경로</h3>
              {(['repeat', 'exit'] as const).map((branch) => (
                <p className={`is-${branch}`} key={branch}>
                  <span>{branch === 'repeat' ? '반복' : '종료'}</span>
                  <strong>
                    {edges.some(
                      (edge) =>
                        edge.source === selectedNode.id &&
                        edge.sourceHandle === branch,
                    )
                      ? '연결됨'
                      : '연결되지 않음'}
                  </strong>
                </p>
              ))}
            </section>
          )}

          {sourceCondition && (
            <section className="design-imported-actions">
              <h3>STEP 3에서 가져온 행동</h3>
              <p>{sourceCondition.condition || '원본 판단 조건'}</p>
              {branchLabels.map(([branch, label]) => {
                const action = sourceCondition[
                  branch === 'yes'
                    ? 'yesAction'
                    : branch === 'no'
                      ? 'noAction'
                      : 'uncertainAction'
                ]
                return action.trim() ? (
                  <button
                    type="button"
                    key={branch}
                    onClick={() => onImportBranchAction(sourceCondition, branch)}
                  >
                    <span>{label} 행동 가져오기</span>
                    <small>{action}</small>
                  </button>
                ) : null
              })}
            </section>
          )}

          <ConnectionList title="연결된 이전 단계" nodes={previousNodes} />
          <ConnectionList title="연결된 다음 단계" nodes={nextNodes} />

          <div className="design-inspector-actions">
            <button
              type="button"
              onClick={() => onDuplicateNode(selectedNode)}
            >
              <Copy size={15} aria-hidden="true" />
              블록 복제
            </button>
            {selectedNode.data.blockType !== 'start' && (
              <button
                type="button"
                className="is-delete"
                onClick={() => onDeleteNode(selectedNode.id)}
              >
                <Trash2 size={15} aria-hidden="true" />
                블록 삭제
              </button>
            )}
          </div>
        </div>
      ) : selectedEdge ? (
        <div className="design-inspector-content">
          <p className="design-selected-id">연결 ID · {selectedEdge.id}</p>
          <div className="design-connection-summary">
            <Link2 size={18} aria-hidden="true" />
            <span>{nodeDescription(nodes.find((node) => node.id === selectedEdge.source))}</span>
            <span aria-hidden="true">→</span>
            <span>{nodeDescription(nodes.find((node) => node.id === selectedEdge.target))}</span>
          </div>
          <p className="design-inspector-note">
            연결선을 다시 끌어 다른 블록에 연결하거나 삭제할 수 있어요.
          </p>
          <button
            type="button"
            className="design-delete-connection"
            onClick={() => onDeleteEdge(selectedEdge.id)}
          >
            <Trash2 size={15} aria-hidden="true" />
            연결선 삭제
          </button>
        </div>
      ) : (
        <div className="design-inspector-content">
          <div className="design-count-grid">
            <CountTile label="블록" value={nodes.length} />
            <CountTile label="연결선" value={edges.length} />
            <CountTile
              label="판단"
              value={nodes.filter((node) => node.data.blockType === 'decision').length}
            />
          </div>
          <div className="design-check-summary" role="status">
            <span className={issueCount ? 'has-issues' : 'is-ready'}>
              <AlertCircle size={15} aria-hidden="true" />
              오류 {issueCount}
            </span>
            <span className="has-warnings">
              <AlertTriangle size={15} aria-hidden="true" />
              경고 {warningCount}
            </span>
          </div>
          <p className="design-inspector-note">
            일반적인 누락은 경고로 알려드려요. 안전 확인과 도움 요청 경로가 없거나 순서도를 실행할 수 없을 때만 실험을 제한해요.
          </p>
          <div className="design-check-list">
            {validation.checks.map((check) => (
              <button
                type="button"
                className={`design-check-item is-${check.severity}`}
                key={check.id}
                onClick={() => onSelectCheck(check)}
                disabled={!check.nodeId}
              >
                <CheckIcon severity={check.severity} />
                <span>
                  <strong>{check.title}</strong>
                  <small>{check.message}</small>
                </span>
              </button>
            ))}
          </div>
          {validation.canRun && (
            <div className="design-ready-note">
              <CheckCircle2 size={16} aria-hidden="true" />
              실험용 초안으로 이동할 수 있어요. 경고 항목은 실험 중 직접 확인해 보세요.
            </div>
          )}
        </div>
      )}
    </aside>
  )
}

function CountTile({ label, value }: { label: string; value: number }) {
  return (
    <div className="design-count-tile">
      <strong>{value}</strong>
      <span>{label}</span>
    </div>
  )
}

function ConnectionList({
  title,
  nodes,
}: {
  title: string
  nodes: Array<DesignFlowNode | undefined>
}) {
  return (
    <section className="design-connection-list">
      <h3>{title}</h3>
      {nodes.length ? (
        <ul>
          {nodes.map((node, index) => (
            <li key={`${node?.id ?? 'missing'}-${index}`}>{nodeDescription(node)}</li>
          ))}
        </ul>
      ) : (
        <p>아직 연결된 블록이 없어요.</p>
      )}
    </section>
  )
}
