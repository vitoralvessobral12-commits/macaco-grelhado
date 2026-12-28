import { useEffect, useRef } from 'react'
import { Outlet } from 'react-router-dom'
import { CardapioProvider } from './context/CardapioContext'
import { CarrinhoProvider } from './context/CarrinhoContext'
import { ToastProvider } from './components/Toast'
import { FaixaMesa } from './components/FaixaMesa'
import { AvisoEntrada } from './components/AvisoEntrada'
import { observarRevelar } from '../ui'
import './cardapio.css'

// Envolve todas as páginas do cardápio (lista, item, carrinho, finalizar e acompanhamento),
// para que todas compartilhem o mesmo cardápio (vindo da API), o mesmo carrinho e o mesmo visual.
export default function CardapioLayout() {
  const raiz = useRef<HTMLDivElement>(null)

  // Entrada em cascata dos elementos .revelar, inclusive os que aparecem depois (troca de página, itens novos)
  useEffect(() => {
    const el = raiz.current
    if (!el) return
    let parar = observarRevelar(el)
    const mudou = new MutationObserver(() => {
      parar()
      parar = observarRevelar(el)
    })
    mudou.observe(el, { childList: true, subtree: true })
    return () => {
      mudou.disconnect()
      parar()
    }
  }, [])

  return (
    <CardapioProvider>
      <CarrinhoProvider>
        <ToastProvider>
          <div className="cardapio-app" ref={raiz}>
            <FaixaMesa />
            <Outlet />
            <AvisoEntrada />
          </div>
        </ToastProvider>
      </CarrinhoProvider>
    </CardapioProvider>
  )
}
