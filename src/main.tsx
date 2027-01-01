import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './platform/App'
import { ThemeProvider } from './platform/components/ThemeControl'
import './platform/index.css'
import './platform/live.css'

const root = document.getElementById('root')
if (!root) throw new Error('The app root element is missing.')

createRoot(root).render(<StrictMode><ThemeProvider><App /></ThemeProvider></StrictMode>)
