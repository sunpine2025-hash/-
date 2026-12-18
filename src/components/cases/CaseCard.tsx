import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { CaseStudy } from '../../types/case'
import type { CaseProgressStatus } from '../../utils/caseStudyStorage'
import { CaseIllustrationView } from '../illustrations/CaseIllustrations'

interface CaseCardProps {
  caseItem: CaseStudy
  status: CaseProgressStatus
}

const statusLabels: Record<CaseProgressStatus, string> = {
  'not-started': '미시작',
  'in-progress': '탐구 중',
  'exploration-complete': '탐구 완료',
  unavailable: '확인 필요',
}

export function CaseCard({ caseItem, status }: CaseCardProps) {
  return (
    <Link
      className={`case-card case-card--${caseItem.color}`}
      to={`/cases/${caseItem.id}`}
      state={{ caseTitle: caseItem.title }}
      aria-label={`CASE ${caseItem.number}, ${caseItem.title}: 대화 보기`}
    >
      <div className="case-card-content">
        <div className="case-card-labels">
          <span className="case-number">CASE {caseItem.number}</span>
          <span className={`case-progress-badge is-${status}`}>
            {statusLabels[status]}
          </span>
        </div>
        <h2>{caseItem.title}</h2>
        <p>{caseItem.description}</p>
        <span className="case-card-action">
          대화 보기 <ArrowRight size={20} strokeWidth={2} aria-hidden="true" />
        </span>
      </div>
      <CaseIllustrationView
        className="case-illustration"
        type={caseItem.illustration}
      />
    </Link>
  )
}
