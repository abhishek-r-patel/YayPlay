import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './platform/App'
import './platform/index.css'

const root = document.getElementById('root')
if (!root) throw new Error('The app root element is missing.')

createRoot(root).render(<StrictMode><App /></StrictMode>)
