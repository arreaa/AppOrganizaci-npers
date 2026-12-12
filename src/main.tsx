import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@/styles/index.css'
import App from '@/app/App'
import { cloudEnabled } from '@/data/sync/client'
import { AuthGate } from '@/features/auth/AuthGate'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {cloudEnabled ? (
      <AuthGate>
        <App />
      </AuthGate>
    ) : (
      <App />
    )}
  </StrictMode>,
)
