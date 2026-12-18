import { useState } from 'react'
import { CaseCard } from '../components/cases/CaseCard'
import { cases } from '../data/cases'
import { getCaseProgressStatus } from '../utils/caseStudyStorage'
import { getCompletedLabCaseIds } from '../utils/labExperimentStorage'

export function HomePage() {
  const [progressByCase] = useState(
    () => new Map(cases.map((caseItem) => [
      caseItem.id,
      getCaseProgressStatus(caseItem),
    ])),
  )
  const [completedExperiments] = useState(
    () => {
      const completedCaseIds = getCompletedLabCaseIds()
      return cases.filter((caseItem) => completedCaseIds.has(caseItem.id)).length
    },
  )

  return (
    <main className="page-container">
      <section className="page-intro" aria-labelledby="page-title">
        <div>
          <p className="eyebrow">RE:TALK <span aria-hidden="true">/</span> 침묵을 깨는 알고리즘</p>
          <h1 id="page-title">사건 탐구실</h1>
          <p className="intro-copy">
            어떤 단톡방을 살펴볼까요? 목격자의 시선으로 대화를 읽어 보세요.
          </p>
        </div>
        <p className="progress-count" aria-live="polite">
          실험한 사건 <strong>{completedExperiments} / {cases.length}</strong>
        </p>
      </section>

      <section className="case-grid" aria-label="탐구할 사건">
        {cases.map((caseItem) => (
          <CaseCard
            key={caseItem.id}
            caseItem={caseItem}
            status={progressByCase.get(caseItem.id) ?? 'unavailable'}
          />
        ))}
      </section>

      <aside className="safety-note">
        <span className="safety-mark" aria-hidden="true">✓</span>
        <p>직접 나서지 않아도 괜찮아요. 내 안전을 먼저 생각하고, 친구를 도울 방법을 찾아봐요.</p>
      </aside>
    </main>
  )
}
