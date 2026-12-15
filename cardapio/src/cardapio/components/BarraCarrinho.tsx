import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { brl } from '../../data/cardapio'
import { useCarrinho } from '../context/CarrinhoContext'
import { EVENTO_CARRINHO, useEsconderNoScroll } from '../../ui'

// Barra fixa no rodapé com o carrinho. Fica sempre montada e entra/sai com transition
// (não keyframes), então dá para inverter o movimento no meio (ex.: rolar para baixo e logo para cima).
export function BarraCarrinho() {
  const { quantidade, subtotal } = useCarrinho()
  const [oculto, mostrar] = useEsconderNoScroll()
  const [recebeu, setRecebeu] = useState(0) // muda a cada item que chega: reinicia a animação de achatar
  const anterior = useRef(quantidade)

  // Item novo: a barra volta a aparecer mesmo se estava escondida pela rolagem
  useEffect(() => {
    if (quantidade > anterior.current) mostrar()
    anterior.current = quantidade
  }, [quantidade, mostrar])

  useEffect(() => {
    const chegou = () => setRecebeu((n) => n + 1)
    window.addEventListener(EVENTO_CARRINHO, chegou)
    return () => window.removeEventListener(EVENTO_CARRINHO, chegou)
  }, [])

  const visivel = quantidade > 0 && !oculto
  return (
    <div className={`barra-fixa barra-carrinho${visivel ? '' : ' escondida'}`} aria-hidden={!visivel}>
      <Link to="/cardapio/carrinho" className="btn btn-primary barra-btn" tabIndex={visivel ? undefined : -1}>
        <span className={`barra-qtd${recebeu ? ' recebeu' : ''}`} key={recebeu}>
          <span className="barra-num">{quantidade}</span>
        </span>
        <span>Ver carrinho</span>
        <span>{brl(subtotal)}</span>
      </Link>
    </div>
  )
}
