import { Suspense, lazy, useEffect } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import CardapioLayout from './cardapio/CardapioLayout'
import CardapioPage from './cardapio/pages/CardapioPage'
import ItemPage from './cardapio/pages/ItemPage'
import CarrinhoPage from './cardapio/pages/CarrinhoPage'

// Telas que não aparecem na primeira visita carregam só quando forem abertas (JS inicial menor)
const FinalizarPage = lazy(() => import('./cardapio/pages/FinalizarPage'))
const PedidoPage = lazy(() => import('./cardapio/pages/PedidoPage'))
const PrivacidadePage = lazy(() => import('./cardapio/pages/PrivacidadePage'))
const MesaPage = lazy(() => import('./cardapio/pages/MesaPage'))
const ComandaPage = lazy(() => import('./cardapio/pages/ComandaPage'))
const NaoEncontrada = lazy(() => import('./components/NaoEncontrada'))

// Volta ao topo ao trocar de página (exceto quando o link aponta para uma âncora).
function ScrollTopo() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    if (!hash) window.scrollTo(0, 0)
  }, [pathname, hash])
  return null
}

export default function App() {
  return (
    <>
      <ScrollTopo />
      <Suspense fallback={<main className="conteudo carregando">Carregando…</main>}>
      <Routes>
        <Route path="/" element={<Navigate to="/cardapio" replace />} />

        {/* Todas as páginas compartilham o mesmo carrinho */}
        <Route element={<CardapioLayout />}>
          <Route path="/cardapio" element={<CardapioPage />} />
          <Route path="/cardapio/item/:id" element={<ItemPage />} />
          <Route path="/cardapio/carrinho" element={<CarrinhoPage />} />
          <Route path="/cardapio/finalizar" element={<FinalizarPage />} />
          <Route path="/pedido/:id" element={<PedidoPage />} />
          <Route path="/privacidade" element={<PrivacidadePage />} />
          <Route path="/mesa/:numero" element={<MesaPage />} />
          <Route path="/comanda" element={<ComandaPage />} />
        </Route>

        <Route path="*" element={<NaoEncontrada />} />
      </Routes>
      </Suspense>
    </>
  )
}
