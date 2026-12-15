import { useEffect, useId, useRef } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'

// Janela de confirmação: fundo escurecido, foco preso dentro dela, ESC e clique fora fecham.
// O botão principal fica em destaque e o "Cancelar" é discreto.

type Props = {
  aberto: boolean
  titulo: string
  children?: ReactNode
  rotuloConfirmar: string
  onConfirmar: () => void
  onFechar: () => void
  perigo?: boolean // ação destrutiva (remover, apagar): foco começa no "Cancelar"
  ocupado?: boolean
}

const FOCAVEIS = 'button:not([disabled]), a[href], input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])'

export function Modal({ aberto, titulo, children, rotuloConfirmar, onConfirmar, onFechar, perigo = false, ocupado = false }: Props) {
  const caixa = useRef<HTMLDivElement>(null)
  const idTitulo = useId()
  // Guarda o onFechar mais recente sem reabrir o efeito (o pai costuma passar uma função nova a cada render)
  const fechar = useRef(onFechar)
  useEffect(() => {
    fechar.current = onFechar
  })

  useEffect(() => {
    if (!aberto) return
    const antes = document.activeElement as HTMLElement | null
    const el = caixa.current
    const botoes = el?.querySelectorAll<HTMLElement>('.modal-acoes button')
    // Ação perigosa: foco no Cancelar (o último). Senão, no botão principal (o primeiro).
    ;(perigo ? botoes?.[botoes.length - 1] : botoes?.[0])?.focus()
    const rolagem = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        fechar.current()
        return
      }
      if (e.key !== 'Tab' || !el) return
      const lista = Array.from(el.querySelectorAll<HTMLElement>(FOCAVEIS))
      if (!lista.length) return
      const primeiro = lista[0]
      const ultimo = lista[lista.length - 1]
      if (e.shiftKey && document.activeElement === primeiro) {
        e.preventDefault()
        ultimo.focus()
      } else if (!e.shiftKey && document.activeElement === ultimo) {
        e.preventDefault()
        primeiro.focus()
      }
    }
    document.addEventListener('keydown', tecla)
    return () => {
      document.removeEventListener('keydown', tecla)
      document.body.style.overflow = rolagem
      antes?.focus()
    }
  }, [aberto, perigo])

  if (!aberto) return null

  return createPortal(
    <div className="modal-fundo" onMouseDown={(e) => e.target === e.currentTarget && !ocupado && onFechar()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby={idTitulo} ref={caixa}>
        <h2 id={idTitulo} className="display">{titulo}</h2>
        {children && <div className="modal-corpo">{children}</div>}
        <div className="modal-acoes">
          <button type="button" className={`btn ${perigo ? 'btn-perigo' : 'btn-primary'}`} onClick={onConfirmar} disabled={ocupado}>
            {rotuloConfirmar}
          </button>
          <button type="button" className="btn-cancelar" onClick={onFechar} disabled={ocupado}>
            Cancelar
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
