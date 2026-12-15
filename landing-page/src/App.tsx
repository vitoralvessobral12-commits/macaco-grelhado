import LandingPage from './landing/LandingPage'
import LinksPage from './landing/LinksPage'
import NaoEncontrada from './landing/NaoEncontrada'

// O site tem só três telas, então não precisa de roteador: escolhe pelo caminho da URL.
export default function App() {
  const caminho = window.location.pathname.replace(/\/+$/, '') || '/'
  if (caminho === '/' || caminho === '/index.html') return <LandingPage />
  if (caminho === '/links') return <LinksPage />
  return <NaoEncontrada />
}
