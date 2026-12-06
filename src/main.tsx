import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { LangProvider } from './i18n/LangProvider.tsx'
import { registerSW } from 'virtual:pwa-register'

// The virtual module (unlike the auto-injected registerSW.js) reloads the page once a new deploy's SW takes control.
registerSW({ immediate: true })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <LangProvider>
      <App />
    </LangProvider>
  </StrictMode>,
)
