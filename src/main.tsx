import { createRoot } from 'react-dom/client'
import '@fontsource/prompt/latin-400.css'
import '@fontsource/prompt/latin-600.css'
import '@fontsource/prompt/latin-700.css'
import '@fontsource/prompt/thai-400.css'
import '@fontsource/prompt/thai-600.css'
import '@fontsource/prompt/thai-700.css'
import { App } from './App.tsx'
import { registerPwa } from './pwa.ts'
import './styles.css'

const root = document.getElementById('root')
if (!root) throw new Error('missing root')

createRoot(root).render(<App />)
registerPwa()
