import { useState } from 'react'
import {
  ChartColumn,
  ClipboardList,
  FlaskConical,
  Menu,
  Monitor,
  Search,
  Workflow,
  X,
} from 'lucide-react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { cases } from '../../data/cases'
import { isDemoMode } from '../../utils/demoMode'

const navigationItems = [
  { label: '사건 탐구', to: '/', Icon: Search },
  { label: '문제 분석', to: '/analysis', Icon: ClipboardList },
  { label: '설계실', to: '/design', Icon: Workflow },
  { label: '실험실', to: '/lab', Icon: FlaskConical },
  { label: '성장 기록', to: '/report', Icon: ChartColumn },
]

export function AppHeader() {
  const [menuOpen, setMenuOpen] = useState(false)
  const location = useLocation()
  const isCasePage = location.pathname.startsWith('/cases/')
  const demoMode = isDemoMode()
  const demoCase = cases[0]
  const demoTargets: Record<string, string> = {
    '/analysis': `/analysis?caseId=${encodeURIComponent(demoCase.id)}`,
    '/design': `/design?caseId=${encodeURIComponent(demoCase.id)}`,
    '/lab': `/lab?caseId=${encodeURIComponent(demoCase.id)}&version=1`,
    '/report': `/report?caseId=${encodeURIComponent(demoCase.id)}`,
  }

  const closeMenu = () => setMenuOpen(false)

  return (
    <header className="site-header">
      <div className="header-inner">
        <Link className="brand" to="/" aria-label="RE:TALK 사건 탐구실">
          <svg className="brand-mark" viewBox="0 0 42 42" aria-hidden="true">
            <path d="M21 3C10.8 3 3 9.8 3 18.5c0 6.6 4.7 12.2 11.5 14.4L12 40l12.2-6.9C33 31.7 39 26.1 39 18.5 39 9.8 31.2 3 21 3Z" fill="currentColor" />
            <circle cx="14" cy="18" r="1.8" fill="white" />
            <circle cx="21" cy="18" r="1.8" fill="white" />
            <circle cx="28" cy="18" r="1.8" fill="white" />
          </svg>
          <span>RE:TALK</span>
        </Link>

        <button
          className="mobile-menu-toggle"
          type="button"
          aria-label={menuOpen ? '메뉴 닫기' : '메뉴 열기'}
          aria-expanded={menuOpen}
          aria-controls="primary-navigation"
          onClick={() => setMenuOpen((open) => !open)}
        >
          {menuOpen ? <X size={23} /> : <Menu size={23} />}
        </button>

        <nav
          id="primary-navigation"
          className={`primary-navigation${menuOpen ? ' is-open' : ''}`}
          aria-label="주요 메뉴"
        >
          {navigationItems.map(({ label, to, Icon }) => (
            <NavLink
              key={to}
              to={demoMode ? demoTargets[to] ?? to : to}
              state={
                demoMode && (to === '/analysis' || to === '/design')
                  ? { caseId: demoCase.id, caseTitle: demoCase.title }
                  : undefined
              }
              end={to === '/'}
              className={({ isActive }) =>
                `navigation-link${isActive || (to === '/' && isCasePage) ? ' is-active' : ''}`
              }
              onClick={closeMenu}
            >
              <Icon size={21} strokeWidth={2} aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          ))}
          <NavLink
            to={demoMode ? `/teacher?caseId=${encodeURIComponent(demoCase.id)}` : '/teacher'}
            className={({ isActive }) =>
              `navigation-link teacher-link${isActive ? ' is-active' : ''}`
            }
            onClick={closeMenu}
          >
            <Monitor size={21} strokeWidth={2} aria-hidden="true" />
            <span>교사</span>
          </NavLink>
        </nav>
      </div>
    </header>
  )
}
