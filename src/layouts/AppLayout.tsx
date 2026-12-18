import { Outlet } from 'react-router-dom'
import { AppHeader } from '../components/common/AppHeader'

export function AppLayout() {
  return (
    <>
      <AppHeader />
      <Outlet />
    </>
  )
}
