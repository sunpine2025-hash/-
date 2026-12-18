import { useEffect, useMemo, useState } from 'react'
import {
  ArrowLeftRight,
  ArrowRight,
  Check,
  CircleAlert,
  GitBranch,
  Save,
  ShieldAlert,
} from 'lucide-react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { cases } from '../data/cases'
import type { AlgorithmSnapshot, DesignFlowNode } from '../types/design'
import type { DebugErrorType, DebuggingRecord } from '../types/learning'
import type { LabExperimentRecord } from '../types/lab'
import { readCaseLearningData, snapshotForVersion } from '../utils/learningProgress'
import { saveDebugRecord } from '../utils/learningRecordStorage'
import { validateAlgorithm } from '../utils/algorithmValidation'
import '../styles/progress.css'

const errorOptions: { id: DebugErrorType; label: string }[] = [
  { id: 'missing-condition', label: '조건 누락' },
  { id: 'repeat-exit-missing', label: '종료 조건 없는 반복' },
  { id: 'ambiguous-action', label: '모호한 행동' },
  { id: 'unhandled-exception', label: '예외 상황 미처리' },
  { id: 'help-path-missing', label: '안전한 도움 요청 경로 부족' },
  { id: 'none', label: '발견한 오류 없음' },
]

function nodeName(node: DesignFlowNode | undefined) {
  if (!node) return '확인할 수 없는 블록'
  const labels = {
    start: '시작',
    action: '실행',
    decision: '판단',
    repeat: '반복',
    help: '도움 요청',
    support: '지원',
    end: '종료',
  } satisfies Record<DesignFlowNode['data']['blockType'], string>
  return `${labels[node.data.blockType]}${node.data.content.trim() ? `: ${node.data.content.trim()}` : ''}`
}

function getStructuralFindings(snapshot: AlgorithmSnapshot | null) {
  if (!snapshot) return []
  const findings = new Set<DebugErrorType>()
  for (const node of snapshot.nodes) {
    if (
      node.data.blockType !== 'start' &&
      !node.data.safetyGate &&
      !node.data.content.trim()
    ) {
      findings.add('ambiguous-action')
    }
    if (node.data.blockType === 'decision') {
      for (const branch of ['yes', 'no', 'uncertain']) {
        if (
          !snapshot.edges.some(
            (edge) => edge.source === node.id && edge.sourceHandle === branch,
          )
        ) {
          findings.add('missing-condition')
          if (branch === 'uncertain') findings.add('unhandled-exception')
        }
      }
    }
    if (
      node.data.blockType === 'repeat' &&
      (!node.data.repeatCondition?.trim() ||
        !snapshot.edges.some(
          (edge) => edge.source === node.id && edge.sourceHandle === 'exit',
        ))
    ) {
      findings.add('repeat-exit-missing')
    }
  }
  if (
    validateAlgorithm(snapshot.nodes, snapshot.edges).checks.some(
      (check) => check.id === 'safety-help-path',
    )
  ) {
    findings.add('help-path-missing')
  }
  return [...findings]
}

function formatEndReason(record: LabExperimentRecord) {
  if (record.safetyStopped) return '안전을 위해 중단'
  const labels: Record<string, string> = {
    completed: '알고리즘 종료 지점에 도달',
    'user-stop': '학생이 실험 종료를 선택',
    'missing-path': '연결 경로 누락으로 일시 중단',
    'safety-stop': '안전 중단',
  }
  return labels[record.endReason ?? ''] ?? '종료 사유가 기록되지 않음'
}

function experimentPath(record: LabExperimentRecord, snapshot: AlgorithmSnapshot | null) {
  const ids = record.executionState.visitedNodeIds
  const names = ids.map((id) => nodeName(snapshot?.nodes.find((node) => node.id === id)))
  const active = record.executionState.activeNodeId
  if (active && !ids.includes(active)) {
    names.push(nodeName(snapshot?.nodes.find((node) => node.id === active)))
  }
  return names
}

function makeEmptyDebugRecord(
  caseId: string,
  algorithmId: string,
  experiment: LabExperimentRecord,
): DebuggingRecord {
  return {
    id: `debug-${experiment.id}`,
    caseId,
    algorithmId,
    version: experiment.version,
    experimentId: experiment.id,
    errorTypes: [],
    expectedResult: '',
    actualResult: '',
    proposedChange: '',
    reasoning: '',
    updatedAt: new Date().toISOString(),
  }
}

export function DebugPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedCaseId = searchParams.get('caseId')
  const caseItem = cases.find((item) => item.id === requestedCaseId) ?? cases[0]
  const data = useMemo(
    () => readCaseLearningData(caseItem),
    [caseItem],
  )
  const experimentId = searchParams.get('experimentId')
  const requestedVersion = Number(searchParams.get('version'))
  const experiment = experimentId
    ? data.experiments.find((record) => record.id === experimentId) ?? null
    : requestedVersion
      ? data.experiments.find((record) => record.version === requestedVersion) ?? null
      : data.experiments[0] ?? null
  const activeVersion = experiment?.version || requestedVersion || 0
  const activeSnapshot = snapshotForVersion(data.document, activeVersion)
  const storedDebugRecord = experiment
    ? data.debuggingRecords.find((record) => record.experimentId === experiment.id) ?? null
    : null
  const [editorState, setEditorState] = useState<{
    experimentId: string | null
    record: DebuggingRecord | null
  }>({ experimentId: null, record: null })
  const debugRecord =
    editorState.experimentId === experiment?.id
      ? editorState.record
      : experiment
        ? storedDebugRecord ??
          makeEmptyDebugRecord(caseItem.id, experiment.algorithmId, experiment)
        : null
  const [saveMessage, setSaveMessage] = useState('')

  useEffect(() => {
    if (!experiment || !debugRecord) return
    const hasContent =
      debugRecord.errorTypes.length > 0 ||
      Boolean(
        debugRecord.expectedResult.trim() ||
          debugRecord.actualResult.trim() ||
          debugRecord.proposedChange.trim() ||
          debugRecord.reasoning.trim(),
      )
    if (!hasContent) return
    const timeout = window.setTimeout(() => {
      const error = saveDebugRecord({
        ...debugRecord,
        updatedAt: new Date().toISOString(),
      })
      setSaveMessage(error ?? '디버깅 기록을 저장했어요.')
    }, 350)
    return () => window.clearTimeout(timeout)
  }, [debugRecord, experiment])

  const versions = data.document?.snapshots.map((snapshot) => snapshot.version) ?? []
  const defaultCompareTo = versions.includes(activeVersion)
    ? activeVersion
    : versions.at(-1) ?? 0
  const defaultCompareFrom =
    versions[Math.max(0, versions.indexOf(defaultCompareTo) - 1)] ??
    defaultCompareTo
  const [compareState, setCompareState] = useState({
    caseId: caseItem.id,
    activeVersion,
    from: defaultCompareFrom,
    to: defaultCompareTo,
  })
  const compareStateMatches =
    compareState.caseId === caseItem.id &&
    compareState.activeVersion === activeVersion
  const compareFrom = compareStateMatches ? compareState.from : defaultCompareFrom
  const compareTo = compareStateMatches ? compareState.to : defaultCompareTo

  const comparisonBase = snapshotForVersion(data.document, compareFrom)
  const comparisonTarget = snapshotForVersion(data.document, compareTo)
  const comparison = (() => {
    if (!comparisonBase || !comparisonTarget || compareFrom === compareTo) return null
    const baseNodes = new Map(comparisonBase.nodes.map((node) => [node.id, node]))
    const targetNodes = new Map(comparisonTarget.nodes.map((node) => [node.id, node]))
    const addedNodes = comparisonTarget.nodes.filter((node) => !baseNodes.has(node.id))
    const removedNodes = comparisonBase.nodes.filter((node) => !targetNodes.has(node.id))
    const changedNodes = comparisonTarget.nodes.flatMap((node) => {
      const before = baseNodes.get(node.id)
      if (
        before &&
        JSON.stringify({ position: before.position, data: before.data }) !==
          JSON.stringify({ position: node.position, data: node.data })
      ) {
        return [{ before, after: node }]
      }
      return []
    })
    const edgeKey = (edge: AlgorithmSnapshot['edges'][number]) =>
      `${edge.source}:${edge.sourceHandle ?? 'out'}:${edge.target}:${edge.targetHandle ?? 'in'}`
    const baseEdges = new Set(comparisonBase.edges.map(edgeKey))
    const targetEdges = new Set(comparisonTarget.edges.map(edgeKey))
    return {
      addedNodes,
      removedNodes,
      changedNodes,
      addedEdges: comparisonTarget.edges.filter((edge) => !baseEdges.has(edgeKey(edge))),
      removedEdges: comparisonBase.edges.filter((edge) => !targetEdges.has(edgeKey(edge))),
    }
  })()

  const issueTypes = getStructuralFindings(activeSnapshot)
  const untraversedEdges =
    experiment && activeSnapshot
      ? activeSnapshot.edges.filter(
          (edge) => !experiment.traversedEdgeIds.includes(edge.id),
        )
      : []
  const versionRuns = data.experiments.filter(
    (record) => record.version === compareFrom || record.version === compareTo,
  )
  const latestRunForVersion = (version: number) =>
    data.experiments.find((record) => record.version === version) ?? null
  const comparisonReason = (() => {
    const sourceRun = latestRunForVersion(compareFrom)
    if (!sourceRun) return ''
    return (
      data.debuggingRecords.find((record) => record.experimentId === sourceRun.id)?.reasoning ??
      ''
    )
  })()

  function updateRecord(patch: Partial<DebuggingRecord>) {
    if (!debugRecord || !experiment) return
    setEditorState({
      experimentId: experiment.id,
      record: { ...debugRecord, ...patch },
    })
    setSaveMessage('저장 중…')
  }

  function updateCompare(from: number, to: number) {
    setCompareState({
      caseId: caseItem.id,
      activeVersion,
      from,
      to,
    })
  }

  function toggleErrorType(id: DebugErrorType) {
    if (!debugRecord) return
    const next: DebugErrorType[] =
      id === 'none'
        ? debugRecord.errorTypes.includes('none')
          ? []
          : ['none']
        : debugRecord.errorTypes.includes(id)
          ? debugRecord.errorTypes.filter((value) => value !== id && value !== 'none')
          : [...debugRecord.errorTypes.filter((value) => value !== 'none'), id]
    updateRecord({ errorTypes: next })
  }

  function editAlgorithm() {
    if (!activeSnapshot) return
    navigate('/design', {
      state: {
        caseId: caseItem.id,
        caseTitle: caseItem.title,
        forkFromVersion: activeSnapshot.version,
      },
    })
  }

  const actualPath = experiment ? experimentPath(experiment, activeSnapshot) : []

  return (
    <main className="progress-page">
      <header className="progress-heading">
        <div>
          <p className="eyebrow">RE:TALK / 실험을 돌아보고 고치기</p>
          <h1>알고리즘 디버깅</h1>
          <p>실행 결과를 관찰하고, 무엇을 수정할지 직접 기록해 보세요.</p>
        </div>
        <label className="progress-select">
          <span>사건 선택</span>
          <select
            value={caseItem.id}
            onChange={(event) => {
              const next = new URLSearchParams()
              next.set('caseId', event.target.value)
              setSearchParams(next)
            }}
          >
            {cases.map((item) => (
              <option key={item.id} value={item.id}>CASE {item.number} · {item.title}</option>
            ))}
          </select>
        </label>
      </header>

      <div className="progress-privacy-note">
        <ShieldAlert size={16} aria-hidden="true" />
        실제 이름이나 개인정보는 기록하지 마세요. 학습 기록은 현재 기기에 저장돼요.
      </div>
      {data.errors.length > 0 && (
        <p className="progress-error" role="alert">{data.errors.join(' ')}</p>
      )}

      {experiment && activeSnapshot ? (
        <>
          <section className="progress-card debug-run-summary">
            <div className="progress-card-heading">
              <div>
                <p className="progress-kicker">실제 저장된 실험 기록</p>
                <h2>CASE {caseItem.number} · {caseItem.title} · V{experiment.version}</h2>
              </div>
              <div className="debug-run-actions">
                <label className="progress-select">
                  <span>실험 회차</span>
                  <select
                    value={experiment.id}
                    onChange={(event) => {
                      const next = new URLSearchParams(searchParams)
                      const record = data.experiments.find((item) => item.id === event.target.value)
                      if (!record) return
                      next.set('caseId', caseItem.id)
                      next.set('experimentId', record.id)
                      next.set('version', String(record.version))
                      setSearchParams(next)
                    }}
                  >
                    {data.experiments.map((record, index) => (
                      <option key={record.id} value={record.id}>
                        V{record.version} · {record.mode === 'validation' ? '검증' : '자유 탐구'} · {index + 1}번째
                      </option>
                    ))}
                  </select>
                </label>
                <Link
                  className="progress-button progress-button--secondary"
                  to={`/lab?caseId=${encodeURIComponent(caseItem.id)}&version=${experiment.version}`}
                >
                  실험실에서 다시 보기 <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </div>
            </div>
            <div className="debug-summary-grid">
              <section>
                <h3>실제 실행 경로</h3>
                {actualPath.length ? (
                  <ol className="debug-path-list">
                    {actualPath.map((label, index) => <li key={`${label}-${index}`}>{label}</li>)}
                  </ol>
                ) : <p className="progress-empty">실행된 블록이 없어요.</p>}
              </section>
              <section>
                <h3>선택한 판단</h3>
                {experiment.selectedBranches.length ? (
                  <ul className="debug-branch-list">
                    {experiment.selectedBranches.map((branch, index) => (
                      <li key={`${branch.nodeId}-${index}`}>
                        <GitBranch size={14} aria-hidden="true" />
                        {nodeName(activeSnapshot.nodes.find((node) => node.id === branch.nodeId))}
                        <strong>
                          {branch.branch === 'yes' ? '예' : branch.branch === 'no' ? '아니오' : branch.branch === 'uncertain' ? '판단 어려움' : branch.branch === 'repeat' ? '반복' : '종료'}
                        </strong>
                      </li>
                    ))}
                  </ul>
                ) : <p className="progress-empty">선택한 판단이 없어요.</p>}
              </section>
              <section>
                <h3>실행되지 않은 연결</h3>
                {untraversedEdges.length ? (
                  <ul className="debug-plain-list">
                    {untraversedEdges.map((edge) => (
                      <li key={edge.id}>
                        {nodeName(activeSnapshot.nodes.find((node) => node.id === edge.source))}
                        {' → '}
                        {nodeName(activeSnapshot.nodes.find((node) => node.id === edge.target))}
                      </li>
                    ))}
                  </ul>
                ) : <p className="progress-empty">실행되지 않은 연결이 없어요. 미실행 경로 자체는 오류가 아니에요.</p>}
              </section>
              <section>
                <h3>종료 사유</h3>
                <p>{formatEndReason(experiment)}</p>
                {experiment.safetyStopped && (
                  <p className="debug-safety-note"><ShieldAlert size={14} /> 안전 중단은 실패로 처리하지 않아요.</p>
                )}
              </section>
            </div>
          </section>

          <section className="progress-card">
            <div className="progress-card-heading">
              <div>
                <p className="progress-kicker">자동 점검은 구조적 신호만 표시해요</p>
                <h2>발견될 수 있는 논리적 문제</h2>
              </div>
            </div>
            {issueTypes.length ? (
              <ul className="debug-findings">
                {issueTypes.map((issue) => (
                  <li key={issue}>
                    <CircleAlert size={16} aria-hidden="true" />
                    {errorOptions.find((option) => option.id === issue)?.label}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="progress-empty">구조만으로 확인되는 문제는 없어요. 나머지는 실행 기록을 바탕으로 직접 살펴보세요.</p>
            )}
          </section>

          <section className="progress-card debug-worksheet">
            <div className="progress-card-heading">
              <div>
                <p className="progress-kicker">학생이 직접 작성</p>
                <h2>디버깅 기록지</h2>
              </div>
              <span className="progress-save-state" role="status">
                <Save size={14} aria-hidden="true" /> {saveMessage || '입력하면 자동 저장돼요.'}
              </span>
            </div>
            <fieldset className="debug-error-options">
              <legend>어떤 오류 유형을 발견했나요?</legend>
              {errorOptions.map((option) => (
                <label key={option.id}>
                  <input
                    type="checkbox"
                    checked={Boolean(debugRecord?.errorTypes.includes(option.id))}
                    onChange={() => toggleErrorType(option.id)}
                  />
                  <span>{option.label}</span>
                </label>
              ))}
            </fieldset>
            <div className="debug-worksheet-grid">
              <label>
                <span>예상했던 결과는 무엇인가요?</span>
                <textarea value={debugRecord?.expectedResult ?? ''} onChange={(event) => updateRecord({ expectedResult: event.target.value })} rows={3} />
              </label>
              <label>
                <span>실제로 어떤 일이 발생했나요?</span>
                <textarea value={debugRecord?.actualResult ?? ''} onChange={(event) => updateRecord({ actualResult: event.target.value })} rows={3} />
              </label>
              <label>
                <span>어떤 조건이나 행동을 수정해야 하나요?</span>
                <textarea value={debugRecord?.proposedChange ?? ''} onChange={(event) => updateRecord({ proposedChange: event.target.value })} rows={3} />
              </label>
              <label>
                <span>그렇게 판단한 이유는 무엇인가요?</span>
                <textarea value={debugRecord?.reasoning ?? ''} onChange={(event) => updateRecord({ reasoning: event.target.value })} rows={3} />
              </label>
            </div>
            <div className="progress-actions">
              <button className="progress-button" type="button" onClick={editAlgorithm}>
                알고리즘 수정하기 <ArrowRight size={15} aria-hidden="true" />
              </button>
              <span>V{experiment.version} 원본과 실험 기록은 유지돼요. 수정본은 새 버전으로 저장할 수 있어요.</span>
            </div>
          </section>

          <section className="progress-card">
            <div className="progress-card-heading">
              <div>
                <p className="progress-kicker">실제 저장된 스냅샷만 비교</p>
                <h2>버전 비교</h2>
              </div>
              {versions.length >= 2 && (
                <div className="debug-compare-selects">
                  <label>기준 버전
                    <select value={compareFrom} onChange={(event) => updateCompare(Number(event.target.value), compareTo)}>
                      {versions.map((version) => <option key={version} value={version}>V{version}</option>)}
                    </select>
                  </label>
                  <ArrowLeftRight size={16} aria-hidden="true" />
                  <label>비교 버전
                    <select value={compareTo} onChange={(event) => updateCompare(compareFrom, Number(event.target.value))}>
                      {versions.map((version) => <option key={version} value={version}>V{version}</option>)}
                    </select>
                  </label>
                </div>
              )}
            </div>
            {versions.length < 2 ? (
              <p className="progress-empty">비교할 수정 버전이 아직 없어요. 알고리즘을 수정한 뒤 새 버전을 저장하고 같은 검증 시나리오로 다시 실험해 보세요.</p>
            ) : comparison ? (
              <>
                <div className="debug-diff-grid">
                  <section>
                    <h3>블록 변경</h3>
                    {[...comparison.addedNodes.map((node) => `추가 · ${nodeName(node)}`),
                      ...comparison.removedNodes.map((node) => `삭제 · ${nodeName(node)}`),
                      ...comparison.changedNodes.map(({ after }) => `수정 · ${nodeName(after)}`)].length ? (
                      <ul className="debug-plain-list">
                        {[...comparison.addedNodes.map((node) => `추가 · ${nodeName(node)}`),
                          ...comparison.removedNodes.map((node) => `삭제 · ${nodeName(node)}`),
                          ...comparison.changedNodes.map(({ before, after }) => `수정 · ${nodeName(before)} → ${nodeName(after)}${before.data.sourceConditionId !== after.data.sourceConditionId ? ` · 판단 조건 연결 ${before.data.sourceConditionId ?? '없음'} → ${after.data.sourceConditionId ?? '없음'}` : ''}`)].map((item) => <li key={item}>{item}</li>)}
                      </ul>
                    ) : <p className="progress-empty">블록 변경 없음</p>}
                  </section>
                  <section>
                    <h3>연결선 변경</h3>
                    <ul className="debug-plain-list">
                      {comparison.addedEdges.map((edge) => <li key={`add-${edge.id}`}>추가 · {nodeName(comparisonTarget?.nodes.find((node) => node.id === edge.source))} → {nodeName(comparisonTarget?.nodes.find((node) => node.id === edge.target))}</li>)}
                      {comparison.removedEdges.map((edge) => <li key={`remove-${edge.id}`}>삭제 · {nodeName(comparisonBase?.nodes.find((node) => node.id === edge.source))} → {nodeName(comparisonBase?.nodes.find((node) => node.id === edge.target))}</li>)}
                    </ul>
                    {!comparison.addedEdges.length && !comparison.removedEdges.length && <p className="progress-empty">연결선 변경 없음</p>}
                  </section>
                  {[compareFrom, compareTo].map((version) => {
                    const run = latestRunForVersion(version)
                    const snapshot = snapshotForVersion(data.document, version)
                    return (
                      <section key={version}>
                        <h3>V{version} 실행 결과</h3>
                        {run ? (
                          <>
                            <p>{formatEndReason(run)}</p>
                            <p>{experimentPath(run, snapshot).join(' → ') || '실행 경로 없음'}</p>
                            <p>수정 이유: {data.debuggingRecords.find((record) => record.experimentId === run.id)?.reasoning || '기록 없음'}</p>
                          </>
                        ) : <p className="progress-empty">이 버전의 실험 기록이 없어요.</p>}
                      </section>
                    )
                  })}
                </div>
                {versionRuns.some((run) => run.mode === 'free') && (
                  <p className="progress-caution">자유 탐구 모드의 AI 응답은 달라질 수 있어요. 고정 검증 시나리오는 같은 초기 조건으로 비교할 수 있어요.</p>
                )}
                <p className="progress-caution">
                  수정 이유: {comparisonReason.trim() || '이전 버전의 디버깅 기록에 수정 이유가 아직 없어요.'}
                </p>
                <label className="debug-reason-input">
                  <span>이 버전의 수정 이유 및 판단 근거</span>
                  <textarea
                    value={debugRecord?.reasoning ?? ''}
                    onChange={(event) => updateRecord({ reasoning: event.target.value })}
                    rows={2}
                    placeholder="수정 버전의 디버깅 기록에 저장돼요."
                  />
                </label>
              </>
            ) : (
              <p className="progress-empty">서로 다른 두 버전을 선택하면 실제 변경 내역을 비교할 수 있어요.</p>
            )}
          </section>
        </>
      ) : (
        <section className="progress-card progress-empty-state">
          <h2>확인할 실험 기록이 없어요.</h2>
          <p>실험실에서 알고리즘을 실행한 뒤 실제 기록을 바탕으로 점검할 수 있어요.</p>
          <Link className="progress-button" to={`/lab?caseId=${encodeURIComponent(caseItem.id)}`}>
            실험실로 이동 <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </section>
      )}
      <div className="progress-bottom-nav">
        <Link to={`/lab?caseId=${encodeURIComponent(caseItem.id)}`}><ArrowRight size={14} /> 실험실</Link>
        <Link to="/report"><Check size={14} /> 성장 기록</Link>
      </div>
    </main>
  )
}
