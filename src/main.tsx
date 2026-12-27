import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/nunito'
import '@fontsource-variable/noto-naskh-arabic'
import './index.css'
import App from './App.tsx'
import { initInstallPrompt } from './lib/install'
import { initPwaUpdates } from './lib/pwa'
import { applyTheme, getCachedTheme } from './lib/theme'

applyTheme(getCachedTheme())
initInstallPrompt()
initPwaUpdates()

// Ask the browser not to evict our data under storage pressure.
navigator.storage?.persist?.().catch(() => {})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
