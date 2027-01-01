import { MotionConfig } from 'motion/react'
import { useEffect, useLayoutEffect } from 'react'
import { createBrowserRouter, Navigate, Outlet, RouterProvider, useLocation } from 'react-router'
import Layout from './components/Layout'
import { ErrorScreen } from './components/ErrorScreen'
import { Toaster } from './components/Toaster'
import Home from './pages/Home'
import Review from './pages/Review'
import Words from './pages/Words'
import WordDetail from './pages/WordDetail'
import Add from './pages/Add'
import Stats from './pages/Stats'
import SettingsPage from './pages/Settings'
import Notes from './pages/Notes'
import NoteDetail from './pages/NoteDetail'
import Welcome from './pages/Welcome'
import { reconcileStreak } from './lib/streak'
import { useSettings } from './hooks'
import { applyTheme } from './lib/theme'

/** Wraps every page: new pages open at the top, and motion follows the phone's settings. */
function Root() {
  const { pathname } = useLocation()
  useLayoutEffect(() => {
    window.scrollTo(0, 0) // no implicit return: newer browsers return a promise, which React would treat as cleanup
  }, [pathname])
  return (
    <MotionConfig reducedMotion="user">
      <Outlet />
      <Toaster />
    </MotionConfig>
  )
}

const routes = [
  {
    element: <Layout />,
    children: [
      { path: '/', element: <Home /> },
      { path: '/words', element: <Words /> },
      { path: '/add', element: <Add /> },
      { path: '/notes', element: <Notes /> },
      { path: '/stats', element: <Stats /> },
      { path: '/settings', element: <SettingsPage /> },
    ],
  },
  { path: '/words/:id', element: <WordDetail /> },
  { path: '/notes/:id', element: <NoteDetail /> },
  { path: '/review', element: <Review /> },
  { path: '/welcome', element: <Welcome /> },
  { path: '*', element: <Navigate to="/" replace /> },
]
const router = createBrowserRouter([{ element: <Root />, errorElement: <ErrorScreen />, children: routes }])

export default function App() {
  const { theme } = useSettings()

  useEffect(() => {
    applyTheme(theme)
    if (theme !== 'system') return
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => applyTheme('system')
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [theme])

  useEffect(() => {
    const check = () => {
      if (document.visibilityState === 'visible') reconcileStreak().catch(console.error)
    }
    check()
    document.addEventListener('visibilitychange', check)
    return () => document.removeEventListener('visibilitychange', check)
  }, [])

  return <RouterProvider router={router} />
}
