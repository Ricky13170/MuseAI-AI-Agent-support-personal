import React from 'react'
import ReactDOM from 'react-dom/client'
import { App } from './app/App'
import './app/styles.css'
import './app/liquid-glass.css'
import './app/motion.css'
import './app/editorial-theme.css'
import './app/graphite.css'
document.documentElement.classList.add('muse-graphite')
ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
