import { useEffect } from 'react'
import { useRouteError } from 'react-router'

/** Shown if a page crashes. Saved words live in the browser's database, so a crash can't touch them. */
export function ErrorScreen() {
  const error = useRouteError()
  useEffect(() => console.error(error), [error])
  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col items-center justify-center gap-4 px-6 text-center">
      <div className="text-7xl">🛠️</div>
      <h1 className="text-2xl font-black">This page stopped working</h1>
      <p className="text-muted">Your words and progress are safe. Reopening the app usually fixes it.</p>
      <button className="btn btn-brand w-full" onClick={() => location.assign('/')}>
        Reopen Kalimat
      </button>
    </div>
  )
}
