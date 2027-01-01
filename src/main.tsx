import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import './index.css'
import App from './App.tsx'

// Replaces the prerendered HTML rather than hydrating it, because the theme,
// date and motion settings differ for each visitor. Rendering synchronously
// means nobody can click a prerendered button that isn't wired up by page load.
const root = createRoot(document.getElementById('root')!)
flushSync(() =>
  root.render(
    <StrictMode>
      <App />
    </StrictMode>,
  ),
)
