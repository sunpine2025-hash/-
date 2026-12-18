import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AppLayout } from './layouts/AppLayout'
import { AnalysisPage } from './pages/AnalysisPage'
import { BasicPage } from './pages/BasicPage'
import { CasePage } from './pages/CasePage'
import { HomePage } from './pages/HomePage'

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
            element={<BasicPage title="설계실" backLabel="문제 분석" backTo="/analysis" />}
          />
          <Route
            path="lab"
            element={<BasicPage title="실험실" backLabel="설계실" backTo="/design" />}
          />
          <Route
            path="debug"
            element={<BasicPage title="디버깅" backLabel="실험실" backTo="/lab" />}
          />
          <Route
            path="report"
            element={<BasicPage title="성장 기록" backLabel="사건 탐구실" backTo="/" />}
          />
          <Route
            path="teacher"
            element={<BasicPage title="교사 페이지" backLabel="사건 탐구실" backTo="/" />}
          />
          <Route path="*" element={<BasicPage title="페이지를 찾을 수 없어요" backLabel="사건 탐구실" backTo="/" />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}

export default App
