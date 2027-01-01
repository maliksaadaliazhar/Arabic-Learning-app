import { BarChart3, BookOpen, Home, NotebookPen, Plus, RefreshCw, X } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect } from 'react'
import { Navigate, NavLink, Outlet, useLocation } from 'react-router'
import { saveSettings } from '../db'
import { useOnboarding } from '../hooks'
import { applyUpdate, dismissUpdate, useIsUpdating, useUpdateAvailable } from '../lib/pwa'

const tabs = [
  { to: '/', label: 'Home', icon: Home },
  { to: '/words', label: 'Words', icon: BookOpen },
  { to: '/add', label: 'Add', icon: Plus },
  { to: '/notes', label: 'Notes', icon: NotebookPen },
  { to: '/stats', label: 'Stats', icon: BarChart3 },
]

export default function Layout() {
  const ob = useOnboarding()
  const { pathname } = useLocation()
  const updateAvailable = useUpdateAvailable()
  const updating = useIsUpdating()
  const existingUser = !!ob && !ob.onboarded && ob.hasData
  useEffect(() => {
    if (existingUser) saveSettings({ onboarded: true })
  }, [existingUser])

  if (!ob) return null
  if (!ob.onboarded && !ob.hasData) return <Navigate to="/welcome" replace />

  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col">
      <main className="flex-1 pb-24">
        {/* Fade only: a transform here would break the fixed buttons inside pages. */}
        <motion.div key={pathname} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.2 }}>
          <Outlet />
        </motion.div>
      </main>
      {updateAvailable && (
        <div className="pointer-events-none fixed inset-x-0 bottom-20 z-40 px-4">
          <div className="card pointer-events-auto mx-auto flex max-w-lg items-center gap-3 border-brand/40 bg-surface p-3 shadow-lg">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand/15 text-brand">
              <RefreshCw size={20} className={updating ? 'animate-spin' : ''} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-black">Update available</div>
              <div className="text-xs text-muted">Tap to get the latest version — your words stay safe.</div>
            </div>
            <button type="button" disabled={updating} onClick={applyUpdate} className="btn btn-brand !px-3.5 !py-2 !text-xs">
              {updating ? 'Updating…' : 'Update'}
            </button>
            <button
              type="button"
              disabled={updating}
              onClick={dismissUpdate}
              aria-label="Dismiss update"
              className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-muted active:bg-surface-2"
            >
              <X size={18} />
            </button>
          </div>
        </div>
      )}
      <nav className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t-2 border-line bg-surface">
        <div className="mx-auto flex max-w-lg justify-around px-2 py-1.5">
          {tabs.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `relative flex w-16 flex-col items-center gap-0.5 rounded-xl py-1.5 text-[11px] font-extrabold uppercase tracking-wide transition-colors ${
                  isActive ? 'text-sky' : 'text-muted'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <motion.span
                      layoutId="nav-pill"
                      className="absolute inset-0 rounded-xl bg-sky/12"
                      transition={{ type: 'spring', stiffness: 500, damping: 36 }}
                    />
                  )}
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
