import { ArrowLeft } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { cases } from '../data/cases'
import type { AnalysisRouteState } from '../types/analysis'

interface BasicPageProps {
  title: string
  backLabel: string
  backTo: string
}

export function BasicPage({ title, backLabel, backTo }: BasicPageProps) {
  const location = useLocation()
  const routeState = location.state as AnalysisRouteState | null
  const analysis = title === '설계실' ? routeState?.analysis : undefined
  const caseItem = cases.find((candidate) => candidate.id === routeState?.caseId)

  return (
    <main className="page-container subpage">
      <Link className="back-link" to={backTo}>
        <ArrowLeft size={18} aria-hidden="true" />
        {backLabel}
      </Link>
      <p className="eyebrow">RE:TALK <span aria-hidden="true">/</span> 침묵을 깨는 알고리즘</p>
      <h1>{title}</h1>
      {analysis && routeState?.caseId && (
        <aside className="analysis-context" data-case-id={routeState.caseId}>
          <strong>
            {caseItem
              ? `CASE ${caseItem.number} · ${routeState.caseTitle ?? analysis.caseTitle}`
              : routeState.caseTitle ?? analysis.caseTitle}
          </strong>
          <p>
            문제 분석 기록을 이어서 살펴봅니다 · 판단 조건 {analysis.conditions.length}개
          </p>
          <ul className="design-condition-summary">
            {analysis.conditions.map((condition, index) => (
              <li key={condition.id}>
                <strong>조건 {index + 1}</strong>
                <p>{condition.condition}</p>
                <span>예: {condition.yesAction}</span>
                <span>아니오: {condition.noAction}</span>
                <span>판단 어려움: {condition.uncertainAction}</span>
              </li>
            ))}
          </ul>
          <p>
            안전 원칙 {routeState.safetyPrinciples?.length ?? 0}개를 다음 단계에 전달했어요.
          </p>
        </aside>
      )}
    </main>
  )
}
