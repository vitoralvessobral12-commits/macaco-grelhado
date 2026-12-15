import { createContext, useCallback, useContext, useRef, useState } from 'react'
import type { ReactNode } from 'react'

// Avisos curtos no rodapé da tela ("Adicionado ao carrinho", "Link copiado", erros).
// Um componente só para o app todo: no máximo 3 empilhados, cada um some em 2,5s.

type Acao = { rotulo: string; fn: () => void }
type NovoToast = { texto: string; tipo?: 'ok' | 'erro'; acao?: Acao }
type Toast = NovoToast & { id: number; saindo?: boolean }

const DURACAO_MS = 2500
const SAIDA_MS = 200
const ToastCtx = createContext<(t: NovoToast) => void>(() => {})

export function ToastProvider({ children }: { children: ReactNode }) {
  const [lista, setLista] = useState<Toast[]>([])
  const proximoId = useRef(1)

  const fechar = useCallback((id: number) => {
    setLista((l) => l.map((t) => (t.id === id ? { ...t, saindo: true } : t)))
    window.setTimeout(() => setLista((l) => l.filter((t) => t.id !== id)), SAIDA_MS)
  }, [])

  const mostrar = useCallback(
    (t: NovoToast) => {
      const id = proximoId.current++
      setLista((l) => [...l, { ...t, id }].slice(-3))
      window.setTimeout(() => fechar(id), DURACAO_MS)
    },
    [fechar],
  )

  return (
    <ToastCtx.Provider value={mostrar}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {lista.map((t) => (
          <div key={t.id} className={`toast-item${t.tipo === 'erro' ? ' erro' : ''}${t.saindo ? ' saindo' : ''}`}>
            <span>{t.texto}</span>
            {t.acao && (
              <button
                type="button"
                onClick={() => {
                  t.acao?.fn()
                  fechar(t.id)
                }}
              >
                {t.acao.rotulo}
              </button>
            )}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  )
}

export const useToast = () => useContext(ToastCtx)
