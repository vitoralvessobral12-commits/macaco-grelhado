import { Link, useLocation, useNavigate } from 'react-router-dom'
import type { MouseEvent } from 'react'
import { URL_LANDING } from '../../config'

// historico: o "voltar" volta para onde a pessoa estava (ex.: o site, se ela clicou num destaque de lá).
type Props = { titulo: string; voltarPara?: string; subtitulo?: string; historico?: boolean }

// Cabeçalho das páginas internas do cardápio: botão de voltar + título.
export function Topo({ titulo, voltarPara, subtitulo, historico = false }: Props) {
  const navigate = useNavigate()
  const location = useLocation()

  const voltar = (e: MouseEvent) => {
    if (!historico) return
    e.preventDefault()
    if (location.key !== 'default') navigate(-1) // veio de outra tela do cardápio
    else if (document.referrer && window.history.length > 1) window.history.back() // veio do site (outro endereço)
    else navigate(voltarPara ?? '/cardapio')
  }

  return (
    <header className="topo">
      <div className="conteudo topo-linha">
        {voltarPara ? (
          <Link to={voltarPara} onClick={voltar} className="voltar dica-baixo" aria-label="Voltar" data-dica="Voltar">
            ←
          </Link>
        ) : (
          <a href={URL_LANDING} aria-label="Página inicial" data-dica="Página inicial" className="dica-baixo">
            <img src="/fotos/logo-p.webp" alt="" className="topo-logo" width={40} height={40} />
          </a>
        )}
        <div>
          <h1 className="display">{titulo}</h1>
          {subtitulo && <p>{subtitulo}</p>}
        </div>
      </div>
    </header>
  )
}
