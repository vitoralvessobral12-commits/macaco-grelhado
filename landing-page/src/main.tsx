import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { ligarAnimacoes, ligarDicasNoToque, ligarRolagemSuave } from './ui'

ligarAnimacoes()
ligarDicasNoToque()
ligarRolagemSuave()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
