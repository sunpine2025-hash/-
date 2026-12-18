import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router-dom'

interface BasicPageProps {
  title: string
  backLabel: string
  backTo: string
}

export function BasicPage({ title, backLabel, backTo }: BasicPageProps) {
  return (
    <main className="page-container subpage">
      <Link className="back-link" to={backTo}>
        <ArrowLeft size={18} aria-hidden="true" />
        {backLabel}
      </Link>
      <p className="eyebrow">RE:TALK <span aria-hidden="true">/</span> 침묵을 깨는 알고리즘</p>
      <h1>{title}</h1>
    </main>
  )
}
