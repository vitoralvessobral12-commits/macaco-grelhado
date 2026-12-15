import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import App from './App.tsx'
import { ligarAnimacoes, ligarDicasNoToque, ligarRolagemSuave } from './ui'

ligarAnimacoes()
ligarDicasNoToque()
ligarRolagemSuave()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
