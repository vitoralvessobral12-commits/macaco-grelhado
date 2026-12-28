import { useEffect, useState } from 'react'
import { SessaoExpirada, brl, listarMesas, situacaoMesa, totalMesa } from '../api'
import type { MesaPainel } from '../api'

const INTERVALO_MS = 5000
const ETAPAS = ['Anotado', 'Na grelha', 'Servido']

// Dashboard: mesas com comanda aberta agora. Só para o gerente ver; liberar e fechar é na tela do garçom.
export function MesasAbertas({ onExpirou }: { onExpirou: () => void }) {
  const [mesas, setMesas] = useState<MesaPainel[] | null>(null)
  const [falhou, setFalhou] = useState(false)

  useEffect(() => {
    let ativo = true
    const buscar = async () => {
      try {
        const lista = await listarMesas('dashboard')
        if (!ativo) return
        setMesas(lista)
        setFalhou(false)
      } catch (e) {
        if (!ativo) return
        if (e instanceof SessaoExpirada) onExpirou()
        else setFalhou(true)
      }
    }
    buscar()
    const t = setInterval(buscar, INTERVALO_MS)
    return () => {
      ativo = false
      clearInterval(t)
    }
  }, [onExpirou])

  return (
    <section className="mesas-abertas">
      <h2>Mesas abertas agora{mesas && mesas.length > 0 && ` · ${mesas.length}`}</h2>
      {falhou && <p className="comanda-sem">Não foi possível atualizar as mesas. Tentando de novo…</p>}
      {mesas?.length === 0 && <p className="comanda-sem">Nenhuma comanda aberta.</p>}
      {mesas?.map((m) => {
        const s = situacaoMesa(m)
        return (
          <details key={m.numero} className="mesa-card sanfona">
            <summary className="mesa-card-topo">
              <h3 className="display">Mesa {m.numero}</h3>
              <span className="mesa-resumo">
                <b className={`mesa-situacao ${s.classe}`}>{s.texto}</b>
                <small>{m.comandas.map((c) => c.nome).join(', ')}</small>
              </span>
              <span className="mesa-total">{brl(totalMesa(m))}</span>
            </summary>
            {m.comandas.map((c) => (
              <article key={c.id} className={`comanda ${c.status}`}>
                <div className="comanda-topo">
                  <b>{c.nome}</b>
                  <span className="comanda-total">{brl(c.total)}</span>
                </div>
                {c.pedidos.length === 0 && <p className="comanda-sem">Ainda sem pedidos.</p>}
                {c.pedidos.map((p) => (
                  <div key={p.id} className={`pm ${p.cancelado ? 'cancelado' : `e${p.etapa}`}`}>
                    <ul>{p.itens.map((it, i) => <li key={i}><b>{it.qtd}×</b> {it.nome}</li>)}</ul>
                    <span className="pm-etapa">{p.cancelado ? 'Cancelado' : ETAPAS[p.etapa]}</span>
                  </div>
                ))}
              </article>
            ))}
          </details>
        )
      })}
    </section>
  )
}
