import { ArrowLeft } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import type { InvestigationDraft } from '../types/case'

interface BasicPageProps {
  title: string
  backLabel: string
  backTo: string
}

export function BasicPage({ title, backLabel, backTo }: BasicPageProps) {
  const location = useLocation()
  const routeState = location.state as {
    caseId?: string
    caseTitle?: string
    investigation?: InvestigationDraft
  } | null
  const investigation = title === '문제 분석' ? routeState?.investigation : undefined

  return (
    <main className="page-container subpage">
      <Link className="back-link" to={backTo}>
        <ArrowLeft size={18} aria-hidden="true" />
        {backLabel}
      </Link>
      <p className="eyebrow">RE:TALK <span aria-hidden="true">/</span> 침묵을 깨는 알고리즘</p>
      <h1>{title}</h1>
      {investigation && routeState?.caseId && (
        <aside className="analysis-context" data-case-id={routeState.caseId}>
          <strong>{routeState.caseTitle}</strong>
          <p>
            사건 탐구 기록을 이어서 살펴봅니다 · 선택한 단서 {investigation.selectedMessageIds.length}개
          </p>
        </aside>
      )}
    </main>
  )
}
