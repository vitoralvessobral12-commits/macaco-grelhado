import type { ReactNode } from 'react'

type Props = {
  titulo: string
  children?: ReactNode
  rotulo: string
  perigo?: boolean
  ocupado?: boolean
  onConfirmar: () => void
  onCancelar: () => void
}

// Confirmação simples (ex.: fechar a conta de uma comanda ou da mesa toda)
export function ModalConfirmar({ titulo, children, rotulo, perigo, ocupado, onConfirmar, onCancelar }: Props) {
  return (
    <div className="modal-fundo" onClick={onCancelar}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="titulo-confirmar" onClick={(e) => e.stopPropagation()}>
        <h2 id="titulo-confirmar" className="display">{titulo}</h2>
        {children}
        <div className="modal-acoes">
          <button type="button" className="btn btn-ghost" onClick={onCancelar}>Voltar</button>
          <button type="button" className={`btn ${perigo ? 'btn-perigo' : 'btn-sucesso'}`} disabled={ocupado} autoFocus onClick={onConfirmar}>
            {rotulo}
          </button>
        </div>
      </div>
    </div>
  )
}
