import { useState } from 'react'
import { useLocation, useNavigate, Outlet } from 'react-router-dom'
import { AppHeader } from '../components/common/AppHeader'
import { endDemoMode, isDemoMode } from '../utils/demoMode'

export function AppLayout() {
  useLocation()
  const navigate = useNavigate()
  const demoMode = isDemoMode()
  const [exitError, setExitError] = useState('')

  function exitDemo() {
    const error = endDemoMode()
    if (error) {
      setExitError(error)
      return
    }
    setExitError('')
    navigate('/', { replace: true, state: { demoExitedAt: Date.now() } })
  }

  return (
    <>
      {demoMode && (
        <aside className="demo-mode-banner" aria-label="시연 모드 안내">
          <span>
            시연 모드 · 예시 학습 데이터는 실제 학습 기록과 분리되어 있어요.
          </span>
          <button type="button" onClick={exitDemo}>
            시연 종료
          </button>
          {exitError && <small role="alert">{exitError}</small>}
        </aside>
      )}
      <AppHeader />
      <Outlet />
    </>
  )
}
