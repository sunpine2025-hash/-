import { useState } from 'react'
import type { CaseStudy, InvestigationDraft } from '../types/case'
import {
  clearCaseDraft,
  createEmptyDraft,
  loadCaseDraft,
  saveCaseDraft,
} from '../utils/caseStudyStorage'

export function useInvestigationDraft(caseItem: Pick<CaseStudy, 'id' | 'title'>) {
  const [initialRecord] = useState(() => loadCaseDraft(caseItem.id, caseItem.title))
  const [draft, setDraft] = useState(initialRecord.draft)
  const [storageError, setStorageError] = useState(initialRecord.error)

  function persist(nextDraft: InvestigationDraft) {
    const error = saveCaseDraft(nextDraft)
    setDraft(nextDraft)
    setStorageError(error)
    return { draft: nextDraft, error }
  }

  function updateDraft(patch: Partial<InvestigationDraft>) {
    persist({
      ...draft,
      ...patch,
      caseId: caseItem.id,
      caseTitle: caseItem.title,
      updatedAt: new Date().toISOString(),
    })
  }

  function saveDraft(patch: Partial<InvestigationDraft> = {}) {
    return persist({
      ...draft,
      ...patch,
      caseId: caseItem.id,
      caseTitle: caseItem.title,
      updatedAt: new Date().toISOString(),
    })
  }

  function resetDraft() {
    const error = clearCaseDraft(caseItem.id)
    setDraft(createEmptyDraft(caseItem.id, caseItem.title))
    setStorageError(error)
  }

  return { draft, storageError, updateDraft, saveDraft, resetDraft }
}
