import { Outlet } from 'react-router-dom'
import { CardapioProvider } from './context/CardapioContext'
import { CarrinhoProvider } from './context/CarrinhoContext'
import './cardapio.css'

// Envolve todas as páginas do cardápio (lista, item, carrinho, finalizar e acompanhamento),
// para que todas compartilhem o mesmo cardápio (vindo da API), o mesmo carrinho e o mesmo visual.
export default function CardapioLayout() {
  return (
    <CardapioProvider>
      <CarrinhoProvider>
        <div className="cardapio-app">
          <Outlet />
        </div>
      </CarrinhoProvider>
    </CardapioProvider>
  )
}
