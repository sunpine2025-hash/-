import { useMemo, useState } from 'react'
import { AlertTriangle, Check, Save, ShieldAlert } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { cases } from '../data/cases'
import type { TeacherEvaluation } from '../types/learning'
import {
  getTeacherReviewFlags,
  readCaseLearningData,
} from '../utils/learningProgress'
import {
  loadTeacherEvaluation,
  saveTeacherEvaluation,
  teacherAssessmentCriteria,
} from '../utils/learningRecordStorage'
import '../styles/progress.css'

export function TeacherPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedCaseId = searchParams.get('caseId')
  const caseItem = cases.find((item) => item.id === requestedCaseId) ?? cases[0]
  const allData = useMemo(() => cases.map(readCaseLearningData), [])
  const data = allData.find((item) => item.caseItem.id === caseItem.id) ?? allData[0]
  const flags = getTeacherReviewFlags(data)
  const [evaluationState, setEvaluationState] = useState<{
    caseId: string
    evaluation: TeacherEvaluation
    error: string
  }>(() => {
    const loaded = loadTeacherEvaluation(caseItem.id)
    return {
      caseId: caseItem.id,
      evaluation: loaded.evaluation,
      error: loaded.error ?? '',
    }
  })
  const activeEvaluationState =
    evaluationState.caseId === caseItem.id
      ? evaluationState
      : (() => {
          const loaded = loadTeacherEvaluation(caseItem.id)
          return {
            caseId: caseItem.id,
            evaluation: loaded.evaluation,
            error: loaded.error ?? '',
          }
        })()
  const evaluation = activeEvaluationState.evaluation
  const loadError = activeEvaluationState.error
  const [messageState, setMessageState] = useState({ caseId: caseItem.id, message: '' })
  const message =
    messageState.caseId === caseItem.id ? messageState.message : ''

  function setMessage(nextMessage: string) {
    setMessageState({ caseId: caseItem.id, message: nextMessage })
  }

  function updateEvaluation(
    update: (current: TeacherEvaluation) => TeacherEvaluation,
  ) {
    setEvaluationState((current) => {
      const base =
        current.caseId === caseItem.id
          ? current
          : activeEvaluationState
      return {
        caseId: caseItem.id,
        evaluation: update(base.evaluation),
        error: base.error,
      }
    })
  }

  function updateScore(id: keyof TeacherEvaluation['scores'], value: string) {
    const criterion = teacherAssessmentCriteria.find((item) => item.id === id)
    if (!criterion) return
    const parsed = Number(value)
    const score = Math.max(
      0,
      Math.min(criterion.maximum, Number.isFinite(parsed) ? Math.trunc(parsed) : 0),
    )
    updateEvaluation((current) => ({
      ...current,
      scores: { ...current.scores, [id]: score },
      updatedAt: new Date().toISOString(),
    }))
    setMessage('저장 전')
  }

  function saveEvaluation() {
    const next = { ...evaluation, updatedAt: new Date().toISOString() }
    const error = saveTeacherEvaluation(next)
    setMessage(error ?? '평가를 저장했어요.')
    if (!error) updateEvaluation(() => next)
  }

  const total = Object.values(evaluation.scores).reduce((sum, score) => sum + score, 0)

  return (
    <main className="progress-page teacher-page">
      <header className="progress-heading">
        <div>
          <p className="eyebrow">RE:TALK / 교사용 수행평가</p>
          <h1>교사 평가</h1>
          <p>학생이 작성한 학습 기록을 확인하고 평가와 피드백을 입력해요.</p>
        </div>
        <label className="progress-select">
          <span>사건 선택</span>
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
        현재 기기의 학습 기록만 확인할 수 있어요. 서버 인증, 다중 사용자 관리, 외부 알림은 사용하지 않아요.
      </div>
      {data.errors.length > 0 && (
        <p className="progress-error" role="alert">{data.errors.join(' ')}</p>
      )}
      {loadError && <p className="progress-error" role="alert">{loadError}</p>}

      <div className="teacher-layout">
        <aside className="teacher-case-list" aria-label="사건별 학습 기록">
          <h2>사건별 기록</h2>
          {allData.map((item) => (
            <button
              type="button"
              className={item.caseItem.id === caseItem.id ? 'is-selected' : ''}
              key={item.caseItem.id}
              onClick={() => {
                const next = new URLSearchParams(searchParams)
                next.set('caseId', item.caseItem.id)
                setSearchParams(next)
              }}
            >
              <span>CASE {item.caseItem.number}</span>
              <strong>{item.caseItem.title}</strong>
              <small>
                버전 {item.document?.snapshots.length ?? 0} · 실험 {item.experiments.length} · 디버깅 {item.debuggingRecords.length}
              </small>
            </button>
          ))}
        </aside>

        <div className="teacher-content">
          <section className="progress-card">
            <div className="progress-card-heading">
              <div>
                <p className="progress-kicker">CASE {caseItem.number}</p>
                <h2>{caseItem.title} · 학습 자료</h2>
              </div>
              <div className="teacher-record-counts">
                <span>{data.document?.snapshots.length ?? 0}개 알고리즘 버전</span>
                <span>{data.experiments.length}회 실험</span>
                <span>{data.debuggingRecords.length}개 디버깅 기록</span>
              </div>
            </div>
            {data.document?.snapshots.length ? (
              <ul className="teacher-version-list">
                {data.document.snapshots.map((snapshot) => (
                  <li key={snapshot.id}>
                    <strong>V{snapshot.version}</strong>
                    <span>{snapshot.nodes.length}개 블록 · {snapshot.edges.length}개 연결선</span>
                  </li>
                ))}
              </ul>
            ) : <p className="progress-empty">저장된 알고리즘 버전이 아직 없어요.</p>}
            {data.experiments.length > 0 && (
              <div className="teacher-recent-runs">
                <h3>실험 기록</h3>
                <ul>
                  {data.experiments.slice(0, 5).map((record) => (
                    <li key={record.id}>
                      <span>V{record.version} · {record.mode === 'validation' ? '검증 모드' : '자유 탐구'}</span>
                      <strong>{record.safetyStopped ? '안전 중단' : record.status === 'completed' ? '완료' : record.status === 'paused' ? '일시 중단' : '종료'}</strong>
                      <small>{new Date(record.startedAt).toLocaleString('ko-KR')}</small>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          <section className="progress-card teacher-flags-card">
            <div className="progress-card-heading">
              <div>
                <p className="progress-kicker">교사가 확인할 항목</p>
                <h2>안전 및 설계 확인</h2>
              </div>
            </div>
            {flags.length ? (
              <ul className="teacher-flag-list">
                {flags.map((flag) => (
                  <li key={flag.id}>
                    {flag.id === 'help-requested'
                      ? <ShieldAlert size={16} aria-hidden="true" />
                      : <AlertTriangle size={16} aria-hidden="true" />}
                    <span><strong>{flag.label}</strong><small>{flag.detail}</small></span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="progress-empty">현재 저장된 순서도와 실험 기록에서 별도 확인 항목이 없어요.</p>
            )}
          </section>

          <section className="progress-card teacher-assessment-card">
            <div className="progress-card-heading">
              <div>
                <p className="progress-kicker">교사가 직접 입력 · AI 자동 채점 없음</p>
                <h2>수행평가</h2>
              </div>
              <div className="teacher-total"><span>총점</span><strong>{total}</strong><small>/ 100점</small></div>
            </div>
            <div className="teacher-rubric-list">
              {teacherAssessmentCriteria.map((criterion) => (
                <label key={criterion.id}>
                  <span>
                    <strong>{criterion.label}</strong>
                    <small>{criterion.description}</small>
                  </span>
                  <span className="teacher-score-field">
                    <input
                      type="number"
                      min={0}
                      max={criterion.maximum}
                      step={1}
                      value={evaluation.scores[criterion.id]}
                      onChange={(event) => updateScore(criterion.id, event.target.value)}
                      aria-label={`${criterion.label}, 최대 ${criterion.maximum}점`}
                    />
                    <small>/ {criterion.maximum}</small>
                  </span>
                </label>
              ))}
            </div>
            <label className="teacher-feedback">
              <span>교사 피드백</span>
              <textarea
                value={evaluation.feedback}
                onChange={(event) => {
                  updateEvaluation((current) => ({
                    ...current,
                    feedback: event.target.value,
                    updatedAt: new Date().toISOString(),
                  }))
                  setMessage('저장 전')
                }}
                rows={4}
                placeholder="학생의 학습 과정에 대한 피드백을 작성하세요."
              />
            </label>
            <div className="progress-actions">
              <button className="progress-button" type="button" onClick={saveEvaluation}>
                <Save size={15} aria-hidden="true" /> 평가 저장
              </button>
              <span className="progress-save-state" role="status">
                {message === '평가를 저장했어요.' ? <Check size={14} aria-hidden="true" /> : null}
                {message || (evaluation.updatedAt ? '수정됨 · 저장 전' : '아직 저장되지 않았어요.')}
              </span>
            </div>
            <p className="teacher-assessment-note">
              친구가 사과했는지, 갈등이 해결됐는지는 평가 기준이 아니에요. 학생 실명이나 개인정보를 입력하지 마세요.
            </p>
          </section>
        </div>
      </div>
    </main>
  )
}
