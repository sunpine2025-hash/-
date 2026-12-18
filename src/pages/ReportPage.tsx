import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, BookOpenCheck, Printer, Save, ShieldAlert } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { cases } from '../data/cases'
import type { ReflectionDraft } from '../types/learning'
import {
  hasAnalysisActivity,
  hasCompletedExperiment,
  hasInvestigationActivity,
  readCaseLearningData,
} from '../utils/learningProgress'
import { loadReflection, reflectionQuestions, saveReflection } from '../utils/learningRecordStorage'
import '../styles/progress.css'

function stageStatus(done: boolean, started: boolean) {
  return done ? '완료' : started ? '진행 중' : '시작 전'
}

export function ReportPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedCaseId = searchParams.get('caseId')
  const caseItem = cases.find((item) => item.id === requestedCaseId) ?? cases[0]
  const data = useMemo(() => readCaseLearningData(caseItem), [caseItem])
  const allCaseData = useMemo(() => cases.map(readCaseLearningData), [])
  const exploredCount = allCaseData.filter(
    (item) =>
      hasInvestigationActivity(item.investigation) ||
      hasAnalysisActivity(item.analysis),
  ).length
  const algorithmVersionCount = allCaseData.reduce(
    (sum, item) => sum + (item.document?.snapshots.length ?? 0),
    0,
  )
  const experimentCount = allCaseData.reduce((sum, item) => sum + item.experiments.length, 0)
  const debugRecordCount = allCaseData.reduce(
    (sum, item) => sum + item.debuggingRecords.length,
    0,
  )
  const [reflectionState, setReflectionState] = useState<{
    caseId: string
    draft: ReflectionDraft
    dirty: boolean
    message: string
  }>(() => {
    const loaded = loadReflection(caseItem.id)
    return {
      caseId: caseItem.id,
      draft: loaded.draft,
      dirty: false,
      message: loaded.error ?? '',
    }
  })
  const activeReflectionState =
    reflectionState.caseId === caseItem.id
      ? reflectionState
      : (() => {
          const loaded = loadReflection(caseItem.id)
          return {
            caseId: caseItem.id,
            draft: loaded.draft,
            dirty: false,
            message: loaded.error ?? '',
          }
        })()
  const reflection = activeReflectionState.draft
  const reflectionDirty = activeReflectionState.dirty
  const saveMessage = activeReflectionState.message
  const [showReport, setShowReport] = useState(false)

  useEffect(() => {
    if (!reflectionDirty) return
    const timeout = window.setTimeout(() => {
      const next = { ...reflection, updatedAt: new Date().toISOString() }
      const error = saveReflection(next)
      setReflectionState((current) =>
        current.caseId === caseItem.id
          ? {
              ...current,
              dirty: Boolean(error),
              message: error ?? '자동 저장됨',
            }
          : current,
      )
    }, 400)
    return () => window.clearTimeout(timeout)
  }, [caseItem.id, reflection, reflectionDirty])

  const analysis = data.analysis
  const document = data.document
  const completedRuns = data.experiments.filter(hasCompletedExperiment)
  const problemStarted =
    hasInvestigationActivity(data.investigation) || hasAnalysisActivity(analysis)
  const designStarted = Boolean(document && document.nodes.length > 1)
  const designDone = Boolean(document?.snapshots.length)
  const experimentDone = completedRuns.length > 0
  const debugStarted = data.debuggingRecords.length > 0
  const revisionDone = (document?.snapshots.length ?? 0) > 1

  function updateAnswer(id: keyof ReflectionDraft['answers'], value: string) {
    setReflectionState((current) => {
      const base = current.caseId === caseItem.id ? current : activeReflectionState
      return {
        ...base,
        caseId: caseItem.id,
        draft: {
          ...base.draft,
          answers: { ...base.draft.answers, [id]: value },
          updatedAt: new Date().toISOString(),
        },
        dirty: true,
        message: '저장 중…',
      }
    })
  }

  function printReport() {
    setShowReport(true)
    window.setTimeout(() => window.print(), 80)
  }

  const coreCards = analysis?.infoCards.filter((card) => card.category === 'core') ?? []
  const additionalCards = analysis?.infoCards.filter((card) => card.category === 'additional') ?? []
  const excludedCards = analysis?.infoCards.filter((card) => card.category === 'exclude') ?? []

  return (
    <main className="progress-page">
      <header className="progress-heading">
        <div>
          <p className="eyebrow">RE:TALK / 배운 과정을 돌아보기</p>
          <h1>나의 성장 기록</h1>
          <p>사건 탐구부터 알고리즘 수정까지, 내가 진행한 활동을 확인해요.</p>
        </div>
        <label className="progress-select">
          <span>사건 기록 선택</span>
          <select
            value={caseItem.id}
            onChange={(event) => {
              const next = new URLSearchParams(searchParams)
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
        학습 기록은 현재 기기에 저장돼요. 실명이나 실제 개인정보는 입력하지 마세요.
      </div>
      {data.errors.length > 0 && (
        <p className="progress-error" role="alert">{data.errors.join(' ')}</p>
      )}

      <section className="progress-stats" aria-label="학습 활동 요약">
        <article><span>탐구한 사건</span><strong>{exploredCount}</strong><small>건</small></article>
        <article><span>알고리즘 버전</span><strong>{algorithmVersionCount}</strong><small>개</small></article>
        <article><span>실험 횟수</span><strong>{experimentCount}</strong><small>회</small></article>
        <article><span>디버깅 기록</span><strong>{debugRecordCount}</strong><small>개</small></article>
      </section>

      <section className="progress-card">
        <div className="progress-card-heading">
          <div>
            <p className="progress-kicker">CASE {caseItem.number}</p>
            <h2>{caseItem.title} · 활동 흐름</h2>
          </div>
          <Link className="progress-button progress-button--secondary" to={`/cases/${caseItem.id}`}>
            사건으로 돌아가기 <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </div>
        <ol className="progress-timeline">
          {[
            {
              label: '문제 분석',
              done: Boolean(analysis?.analysisComplete),
              started: problemStarted,
              detail: analysis?.analysisComplete ? '분석 단계 완료' : '현재 상태와 핵심 정보 기록',
            },
            {
              label: '알고리즘 설계',
              done: designDone,
              started: designStarted,
              detail: `${document?.snapshots.length ?? 0}개 저장 버전`,
            },
            {
              label: '실험',
              done: experimentDone,
              started: data.experiments.length > 0,
              detail: `${completedRuns.length}회 완료 · ${data.experiments.length}회 기록`,
            },
            {
              label: '오류 발견',
              done: debugStarted,
              started: data.experiments.length > 0,
              detail: `${data.debuggingRecords.length}개 디버깅 기록`,
            },
            {
              label: '수정',
              done: revisionDone,
              started: debugStarted,
              detail: revisionDone ? '두 개 이상의 실제 버전이 저장됨' : '수정 버전을 저장하면 표시돼요.',
            },
          ].map((stage) => (
            <li className={stage.done ? 'is-done' : stage.started ? 'is-progress' : ''} key={stage.label}>
              <span className="progress-timeline-mark" aria-hidden="true" />
              <strong>{stage.label}</strong>
              <span>{stageStatus(stage.done, stage.started)}</span>
              <small>{stage.detail}</small>
            </li>
          ))}
        </ol>
      </section>

      <section className="progress-card reflection-card">
        <div className="progress-card-heading">
          <div>
            <p className="progress-kicker">내가 직접 작성해요</p>
            <h2>최종 성찰</h2>
          </div>
          <span className="progress-save-state" role="status"><Save size={14} />{saveMessage || '자동 저장'}</span>
        </div>
        <div className="reflection-grid">
          {reflectionQuestions.map((question, index) => (
            <label key={question.id}>
              <span><b>{String(index + 1).padStart(2, '0')}</b>{question.prompt}</span>
              <textarea
                value={reflection.answers[question.id]}
                onChange={(event) => updateAnswer(question.id, event.target.value)}
                rows={3}
              />
            </label>
          ))}
        </div>
      </section>

      <div className="progress-report-actions">
        <button className="progress-button progress-button--secondary" type="button" onClick={() => setShowReport((value) => !value)}>
          <BookOpenCheck size={16} aria-hidden="true" /> {showReport ? '보고서 닫기' : '탐구 보고서 보기'}
        </button>
        <button className="progress-button" type="button" onClick={printReport}>
          <Printer size={16} aria-hidden="true" /> 인쇄 / PDF 저장
        </button>
      </div>

      {showReport && (
        <article className="report-print-area" aria-label="탐구 보고서">
          <header className="report-title">
            <p>RE:TALK · 학생 탐구 보고서</p>
            <h2>CASE {caseItem.number} · {caseItem.title}</h2>
            <small>실명과 개인정보 없이 학습 내용을 확인하세요.</small>
          </header>
          <section>
            <h3>1. 문제 정의 및 핵심 요소</h3>
            <dl className="report-definition">
              <dt>현재 상태</dt><dd>{analysis?.currentState || '작성된 내용 없음'}</dd>
              <dt>목표 상태</dt><dd>{analysis?.goalState || '작성된 내용 없음'}</dd>
              <dt>목격자의 역할</dt><dd>{analysis?.witnessRole || '작성된 내용 없음'}</dd>
              <dt>사건 탐구 노트</dt><dd>{data.investigation?.problem || '작성된 내용 없음'}</dd>
              <dt>영향받는 사람</dt><dd>{data.investigation?.affectedPeople || '작성된 내용 없음'}</dd>
              <dt>탐구 질문</dt><dd>{data.investigation?.furtherQuestion || '작성된 내용 없음'}</dd>
            </dl>
            <div className="report-columns">
              <div><h4>핵심 정보</h4>{coreCards.length ? <ul>{coreCards.map((card) => <li key={card.id}>{card.text}</li>)}</ul> : <p>분류된 정보 없음</p>}</div>
              <div><h4>추가 확인 정보</h4>{additionalCards.length ? <ul>{additionalCards.map((card) => <li key={card.id}>{card.text}</li>)}</ul> : <p>분류된 정보 없음</p>}</div>
              <div><h4>제외한 정보</h4>{excludedCards.length ? <ul>{excludedCards.map((card) => <li key={card.id}>{card.text}</li>)}</ul> : <p>분류된 정보 없음</p>}</div>
            </div>
            {analysis?.conditions.length ? (
              <div><h4>작성한 판단 조건</h4><ul>{analysis.conditions.map((condition) => <li key={condition.id}>{condition.condition}</li>)}</ul></div>
            ) : null}
          </section>
          <section>
            <h3>2. 알고리즘 버전</h3>
            {document?.snapshots.length ? (
              <ul className="report-version-list">
                {document.snapshots.map((snapshot) => (
                  <li key={snapshot.id}>
                    <strong>V{snapshot.version}</strong>
                    <span>{snapshot.nodes.length}개 블록 · {snapshot.edges.length}개 연결선</span>
                    <ul>{snapshot.nodes.map((node) => <li key={node.id}>{node.data.blockType} · {node.data.content || '내용 없음'}</li>)}</ul>
                  </li>
                ))}
              </ul>
            ) : <p>저장된 알고리즘 버전 없음</p>}
          </section>
          <section>
            <h3>3. 실험 결과</h3>
            {data.experiments.length ? (
              <ul className="report-experiment-list">
                {data.experiments.map((run) => (
                  <li key={run.id}>
                    <strong>V{run.version} · {run.mode === 'validation' ? '검증 모드' : '자유 탐구 모드'}</strong>
                    <span>{run.status === 'completed' ? '완료' : run.safetyStopped ? '안전 중단' : run.status === 'paused' ? '일시 중단' : '종료'} · {run.endReason ?? '종료 사유 없음'}</span>
                    <p>{run.executionState.visitedNodeIds.map((id) => {
                      const node = document?.snapshots.find((snapshot) => snapshot.version === run.version)?.nodes.find((item) => item.id === id)
                      return node?.data.content || node?.data.blockType || id
                    }).join(' → ') || '실행 경로 없음'}</p>
                  </li>
                ))}
              </ul>
            ) : <p>저장된 실험 기록 없음</p>}
          </section>
          <section>
            <h3>4. 디버깅 기록</h3>
            {data.debuggingRecords.length ? (
              <ul className="report-debug-list">
                {data.debuggingRecords.map((record) => (
                  <li key={record.id}>
                    <strong>V{record.version} · {record.errorTypes.join(', ') || '오류 유형 미선택'}</strong>
                    <p><b>예상:</b> {record.expectedResult || '기록 없음'}</p>
                    <p><b>실제:</b> {record.actualResult || '기록 없음'}</p>
                    <p><b>수정 제안:</b> {record.proposedChange || '기록 없음'}</p>
                    <p><b>이유:</b> {record.reasoning || '기록 없음'}</p>
                  </li>
                ))}
              </ul>
            ) : <p>작성된 디버깅 기록 없음</p>}
          </section>
          <section>
            <h3>5. 최종 성찰</h3>
            <dl className="report-reflection-list">
              {reflectionQuestions.map((question) => (
                <div key={question.id}>
                  <dt>{question.prompt}</dt>
                  <dd>{reflection.answers[question.id] || '작성된 내용 없음'}</dd>
                </div>
              ))}
            </dl>
          </section>
        </article>
      )}
      <footer className="progress-footer-note">
        <ShieldAlert size={15} aria-hidden="true" />
        보고서는 현재 기기에 저장된 학습 기록만 포함하며, AI가 성찰이나 보고서를 대신 작성하지 않아요.
      </footer>
    </main>
  )
}
