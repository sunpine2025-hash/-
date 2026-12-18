import { ArrowLeft } from 'lucide-react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { cases } from '../data/cases'

interface CaseNavigationState {
  caseTitle?: string
}

export function CasePage() {
  const { id = '' } = useParams()
  const location = useLocation()
  const navigationState = location.state as CaseNavigationState | null
  const caseItem = cases.find((item) => item.id === id)
  const title = caseItem?.title ?? navigationState?.caseTitle

  return (
    <main className="page-container subpage">
      <Link className="back-link" to="/">
        <ArrowLeft size={18} aria-hidden="true" />
        사건 목록
      </Link>
      <div className="case-page-heading">
        <h1>{title ?? '사건을 찾을 수 없어요'}</h1>
        {caseItem && <p>CASE {caseItem.number}</p>}
      </div>
      {caseItem && (
        <section className="case-detail-placeholder">
          <h2>가상 단톡방</h2>
          <p>{caseItem.description}</p>
        </section>
      )}
    </main>
  )
}
