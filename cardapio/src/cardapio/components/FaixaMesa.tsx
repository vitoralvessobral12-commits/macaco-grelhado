import { Link, useLocation } from 'react-router-dom'
import { useMinhaComanda } from '../comanda'

// Faixa no topo enquanto o cliente está numa comanda de mesa: lembra a mesa e leva à comanda.
export function FaixaMesa() {
  const comanda = useMinhaComanda()
  const { pathname } = useLocation()
  if (!comanda || pathname === '/comanda' || pathname.startsWith('/mesa/')) return null
  return (
    <Link to="/comanda" className="faixa-mesa">
      <span className="faixa-mesa-num">Mesa {comanda.mesa}</span>
      <span className="faixa-mesa-nome">Comanda de {comanda.nome}</span>
      <span className="faixa-mesa-ver">Ver comanda</span>
    </Link>
  )
}
