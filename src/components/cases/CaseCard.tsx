import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { CaseStudy } from '../../types/case'
import { CaseIllustrationView } from '../illustrations/CaseIllustrations'

interface CaseCardProps {
  caseItem: CaseStudy
}

export function CaseCard({ caseItem }: CaseCardProps) {
  return (
    <Link
      className={`case-card case-card--${caseItem.color}`}
      to={`/cases/${caseItem.id}`}
      state={{ caseTitle: caseItem.title }}
      aria-label={`CASE ${caseItem.number}, ${caseItem.title}: 대화 보기`}
    >
      <div className="case-card-content">
        <span className="case-number">CASE {caseItem.number}</span>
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
