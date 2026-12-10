import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { installDemoBridge } from './demo'
import { AppProvider } from './state/store'
import './styles/app.css'

installDemoBridge()

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <AppProvider>
      <App />
    </AppProvider>
  </React.StrictMode>
)
