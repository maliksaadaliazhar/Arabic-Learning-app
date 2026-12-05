import { BarChart3, BookOpen, Home, NotebookPen, Plus } from 'lucide-react'
import { useEffect } from 'react'
import { Navigate, NavLink, Outlet } from 'react-router'
import { saveSettings } from '../db'
import { useOnboarding } from '../hooks'

const tabs = [
  { to: '/', label: 'Home', icon: Home },
  { to: '/words', label: 'Words', icon: BookOpen },
  { to: '/add', label: 'Add', icon: Plus },
  { to: '/notes', label: 'Notes', icon: NotebookPen },
  { to: '/stats', label: 'Stats', icon: BarChart3 },
]

export default function Layout() {
  const ob = useOnboarding()
  const existingUser = !!ob && !ob.onboarded && ob.hasData
  useEffect(() => {
    if (existingUser) saveSettings({ onboarded: true })
  }, [existingUser])

  if (!ob) return null
  if (!ob.onboarded && !ob.hasData) return <Navigate to="/welcome" replace />

  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col">
      <main className="flex-1 pb-24">
        <Outlet />
      </main>
      <nav className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t-2 border-line bg-surface">
        <div className="mx-auto flex max-w-lg justify-around px-2 py-1.5">
          {tabs.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex w-16 flex-col items-center gap-0.5 rounded-xl py-1.5 text-[11px] font-extrabold uppercase tracking-wide transition-colors ${
                  isActive ? 'bg-sky/12 text-sky' : 'text-muted'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {to === '/add' ? (
                    <span className={`grid h-7 w-7 place-items-center rounded-lg ${isActive ? 'bg-sky' : 'bg-brand'} text-white`}>
                      <Icon size={20} strokeWidth={3} />
                    </span>
                  ) : (
                    <Icon size={26} strokeWidth={isActive ? 2.8 : 2.3} />
                  )}
                  {label}
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  )
}
