import { lazy, Suspense } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AppLayout } from './layouts/AppLayout'
import { AnalysisPage } from './pages/AnalysisPage'
import { BasicPage } from './pages/BasicPage'
import { CasePage } from './pages/CasePage'
import { HomePage } from './pages/HomePage'

const DesignPage = lazy(() =>
  import('./pages/DesignPage').then(({ DesignPage }) => ({ default: DesignPage })),
)
const LabPage = lazy(() =>
  import('./pages/LabPage').then(({ LabPage }) => ({ default: LabPage })),
)
const DebugPage = lazy(() =>
  import('./pages/DebugPage').then(({ DebugPage }) => ({ default: DebugPage })),
)
const ReportPage = lazy(() =>
  import('./pages/ReportPage').then(({ ReportPage }) => ({ default: ReportPage })),
)
const TeacherPage = lazy(() =>
  import('./pages/TeacherPage').then(({ TeacherPage }) => ({ default: TeacherPage })),
)

function PageLoading() {
  return (
    <main className="page-container subpage" role="status">
      화면을 불러오고 있어요.
    </main>
  )
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppLayout />}>
          <Route index element={<HomePage />} />
          <Route path="cases/:id" element={<CasePage />} />
          <Route
            path="analysis"
            element={<AnalysisPage />}
          />
          <Route
            path="design"
            element={
              <Suspense fallback={<PageLoading />}>
                <DesignPage />
              </Suspense>
            }
          />
          <Route
            path="lab"
            element={
              <Suspense fallback={<PageLoading />}>
                <LabPage />
              </Suspense>
            }
          />
          <Route
            path="debug"
            element={
              <Suspense fallback={<PageLoading />}>
                <DebugPage />
              </Suspense>
            }
          />
          <Route
            path="report"
            element={
              <Suspense fallback={<PageLoading />}>
                <ReportPage />
              </Suspense>
            }
          />
          <Route
            path="teacher"
            element={
              <Suspense fallback={<PageLoading />}>
                <TeacherPage />
              </Suspense>
            }
          />
          <Route path="*" element={<BasicPage title="페이지를 찾을 수 없어요" backLabel="사건 탐구실" backTo="/" />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}

export default App
