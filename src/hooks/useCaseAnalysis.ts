import { useState } from 'react'
import type { CaseStudy } from '../types/case'
import type { AnalysisStep, CaseAnalysisDraft } from '../types/analysis'
import { loadCaseAnalysis, saveCaseAnalysis } from '../utils/caseAnalysisStorage'

export function useCaseAnalysis(caseItem: Pick<CaseStudy, 'id' | 'title'>) {
  const [initialRecord] = useState(() => loadCaseAnalysis(caseItem))
  const [draft, setDraft] = useState(initialRecord.draft)
  const [storageError, setStorageError] = useState(initialRecord.error)

  function persist(nextDraft: CaseAnalysisDraft) {
    const error = saveCaseAnalysis(nextDraft)
    setDraft(nextDraft)
    setStorageError(error)
    return { draft: nextDraft, error }
  }

  function updateDraft(patch: Partial<CaseAnalysisDraft>) {
    persist({
      ...draft,
      ...patch,
      caseId: caseItem.id,
      caseTitle: caseItem.title,
      progressStep: 'problem-analysis',
      analysisComplete: false,
      updatedAt: new Date().toISOString(),
    })
  }

  function setCurrentStep(currentStep: AnalysisStep) {
    persist({
      ...draft,
      caseId: caseItem.id,
      caseTitle: caseItem.title,
      currentStep,
      updatedAt: new Date().toISOString(),
    })
  }

  function saveDraft() {
    return persist({
      ...draft,
      caseId: caseItem.id,
      caseTitle: caseItem.title,
      updatedAt: new Date().toISOString(),
    })
  }

  function completeAnalysis() {
    return persist({
      ...draft,
      caseId: caseItem.id,
      caseTitle: caseItem.title,
      progressStep: 'design',
      analysisComplete: true,
      updatedAt: new Date().toISOString(),
    })
  }

  return {
    draft,
    storageError,
    updateDraft,
    setCurrentStep,
    saveDraft,
    completeAnalysis,
  }
}
