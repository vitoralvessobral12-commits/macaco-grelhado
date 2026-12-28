import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { SessaoExpirada, agirNaComanda, agirNoPedidoMesa, brl, chavesDasMesas, fecharMesa, listarMesas, responderEntrada, sair, situacaoMesa, totalMesa } from '../api'
import type { ComandaPainel, MesaPainel } from '../api'
import { ModalConfirmar } from '../components/ModalConfirmar'
import { desligarSom, liberarSom, somLiberado, tocarAlerta } from '../som'

const INTERVALO_MS = 3000
const ETAPAS = ['Anotado', 'Na grelha', 'Servido']
const PROXIMA = ['Mandar para a grelha', 'Marcar servido']

type Fechamento = { tipo: 'comanda'; comanda: ComandaPainel; mesa: number } | { tipo: 'mesa'; mesa: MesaPainel } | null

const minutos = (desde: number, agora: number) => Math.max(0, Math.round((agora - desde) / 60000))

// "/mesas": comandas abertas pelo QR Code das mesas. O garçom libera, acompanha e fecha a conta.
export default function MesasPage() {
  const navigate = useNavigate()
  const [mesas, setMesas] = useState<MesaPainel[] | null>(null)
  const [semConexao, setSemConexao] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState<string | null>(null)
  const [fechando, setFechando] = useState<Fechamento>(null)
  const [agora, setAgora] = useState(Date.now)
  const [som, setSom] = useState(somLiberado)
  const vistos = useRef<Set<string> | null>(null)

  const deslogar = useCallback(() => {
    sair()
    navigate('/login', { replace: true, state: { voltarPara: '/mesas' } })
  }, [navigate])

  const atualizar = useCallback(async () => {
    try {
      const lista = await listarMesas()
      // Alerta: comanda nova esperando liberação ou pedido novo numa comanda
      const chaves = new Set(chavesDasMesas(lista))
      if (vistos.current && [...chaves].some((k) => !vistos.current!.has(k))) tocarAlerta()
      vistos.current = chaves
      setMesas(lista)
      setSemConexao(false)
      setAgora(Date.now())
    } catch (e) {
      if (e instanceof SessaoExpirada) deslogar()
      else setSemConexao(true)
    }
  }, [deslogar])

  useEffect(() => {
    const primeira = setTimeout(atualizar, 0)
    const t = setInterval(atualizar, INTERVALO_MS)
    return () => {
      clearTimeout(primeira)
      clearInterval(t)
    }
  }, [atualizar])

  const fazer = async (id: string, acao: () => Promise<unknown>) => {
    setOcupado(id)
    setErro(null)
    try {
      await acao()
      await atualizar()
    } catch (e) {
      if (e instanceof SessaoExpirada) return deslogar()
      setErro((e as Error).message)
    } finally {
      setOcupado(null)
    }
  }

  const confirmarFechamento = async () => {
    if (!fechando) return
    if (fechando.tipo === 'comanda') await fazer(`f${fechando.comanda.id}`, () => agirNaComanda(fechando.comanda.id, 'fechar'))
    else await fazer(`m${fechando.mesa.numero}`, () => fecharMesa(fechando.mesa.numero))
    setFechando(null)
  }

  const aguardando = mesas?.reduce((n, m) => n + m.comandas.filter((c) => c.status === 'aguardando').length, 0) ?? 0
  useEffect(() => {
    document.title = aguardando ? `(${aguardando}) Comanda nova! · Mesas` : 'Mesas · Macaco Grelhado'
  }, [aguardando])

  return (
    <div className="painel">
      <header className="painel-topo">
        <div className="painel-marca">
          <img src="/logo.png" alt="" />
          <div>
            <h1 className="display">Mesas</h1>
            <span className={`conexao ${semConexao ? 'off' : 'on'}`}>
              {semConexao ? '● Sem conexão' : '● Recebendo comandas'}
            </span>
          </div>
        </div>
        <div className="painel-botoes">
          {som ? (
            <button type="button" className="btn btn-ghost btn-sm" onClick={async () => { await desligarSom(); setSom(somLiberado()) }}>Som ligado</button>
          ) : (
            <button type="button" className="btn btn-primary btn-sm" onClick={async () => { await liberarSom(); setSom(somLiberado()); tocarAlerta() }}>Ativar som</button>
          )}
          <Link to="/" className="btn btn-ghost btn-sm">← Pedidos (delivery)</Link>
        </div>
      </header>

      {erro && <p className="aviso-erro" role="alert" onClick={() => setErro(null)}>{erro}</p>}

      {mesas === null ? (
        <p className="carregando">{semConexao ? 'Sem conexão com o servidor. Tentando de novo…' : 'Carregando mesas…'}</p>
      ) : mesas.length === 0 ? (
        <p className="carregando">Nenhuma mesa com comanda aberta. Quando um cliente escanear o QR Code da mesa, ela aparece aqui.</p>
      ) : (
        <main className="mesas-grade">
          {mesas.map((m) => (
            // Fechada mostra só o resumo; um toque abre as comandas e outro fecha
            <details key={m.numero} className={`mesa-card sanfona ${situacaoMesa(m).classe === 'atencao' ? 'esperando' : ''}`}>
              <summary className="mesa-card-topo">
                <h2 className="display">Mesa {m.numero}</h2>
                <span className="mesa-resumo">
                  <b className={`mesa-situacao ${situacaoMesa(m).classe}`}>{situacaoMesa(m).texto}</b>
                  <small>{m.comandas.map((c) => c.nome).join(', ')}</small>
                </span>
                <span className="mesa-total">{brl(totalMesa(m))}</span>
              </summary>

              {m.comandas.map((c) => (
                <article key={c.id} className={`comanda ${c.status}`}>
                  <div className="comanda-topo">
                    <div>
                      <b>{c.nome}</b>
                      <small>{c.status === 'aguardando' ? 'Esperando liberação' : 'Aberta'} · há {minutos(c.criadaEm, agora)} min · PIN {c.pin}</small>
                    </div>
                    {c.status === 'aguardando' ? (
                      <button type="button" className="btn btn-primary btn-sm" disabled={ocupado === `l${c.id}`} onClick={() => fazer(`l${c.id}`, () => agirNaComanda(c.id, 'liberar'))}>
                        Liberar comanda
                      </button>
                    ) : (
                      <span className="comanda-total">{brl(c.total)}</span>
                    )}
                  </div>

                  {c.entradas.map((e) => (
                    <div key={e.id} className="comanda-entrada">
                      <span><b>{e.nome}</b> (mesa {e.mesa}) quer entrar. Quem abriu a comanda aprova no celular.</span>
                      <button type="button" className="btn btn-ghost btn-sm" disabled={ocupado === `e${e.id}`} onClick={() => fazer(`e${e.id}`, () => responderEntrada(e.id, 'aceitar'))}>Aceitar</button>
                      <button type="button" className="link-cancelar" disabled={ocupado === `e${e.id}`} onClick={() => fazer(`e${e.id}`, () => responderEntrada(e.id, 'recusar'))}>Recusar</button>
                    </div>
                  ))}

                  {c.pedidos.length === 0 && <p className="comanda-sem">Ainda sem pedidos.</p>}
                  {c.pedidos.map((p) => (
                    <div key={p.id} className={`pm ${p.cancelado ? 'cancelado' : `e${p.etapa}`}`}>
                      {p.por && <p className="pm-quem">{p.por}{p.mesa !== m.numero && <b> · entregar na mesa {p.mesa}</b>}</p>}
                      <ul>
                        {p.itens.map((it, i) => (
                          <li key={i}>
                            <b>{it.qtd}×</b> {it.nome}
                            {it.obs && <em> “{it.obs}”</em>}
                          </li>
                        ))}
                      </ul>
                      <div className="pm-rodape">
                        <span className="pm-etapa">{p.cancelado ? 'Cancelado' : ETAPAS[p.etapa]} · há {minutos(p.criadoEm, agora)} min</span>
                        {!p.cancelado && c.status === 'aberta' && p.etapa < 2 && (
                          <button type="button" className="btn btn-sucesso btn-sm" disabled={ocupado === `p${p.id}`} onClick={() => fazer(`p${p.id}`, () => agirNoPedidoMesa(p.id, 'avancar'))}>
                            {PROXIMA[p.etapa]}
                          </button>
                        )}
                        {!p.cancelado && p.etapa === 0 && (
                          <button type="button" className="link-cancelar" disabled={ocupado === `x${p.id}`} onClick={() => fazer(`x${p.id}`, () => agirNoPedidoMesa(p.id, 'cancelar'))}>
                            Cancelar
                          </button>
                        )}
                      </div>
                    </div>
                  ))}

                  {c.consumo.length > 1 && (
                    <ul className="fechar-lista">
                      {c.consumo.map((p, i) => <li key={i}><span>{p.nome} · {p.itens} {p.itens === 1 ? 'item' : 'itens'}</span><span>{brl(p.total)}</span></li>)}
                    </ul>
                  )}

                  {c.status === 'aberta' && (
                    <button type="button" className="btn btn-ghost btn-sm comanda-fechar" disabled={ocupado === `f${c.id}`} onClick={() => setFechando({ tipo: 'comanda', comanda: c, mesa: m.numero })}>
                      Fechar conta · {brl(c.total)}
                    </button>
                  )}
                </article>
              ))}
              {m.comandas.length > 1 && (
                <button type="button" className="btn btn-ghost btn-sm" disabled={ocupado === `m${m.numero}`} onClick={() => setFechando({ tipo: 'mesa', mesa: m })}>
                  Fechar mesa toda · {brl(totalMesa(m))}
                </button>
              )}
            </details>
          ))}
        </main>
      )}

      {fechando && (
        <ModalConfirmar
          titulo={fechando.tipo === 'mesa' ? `Fechar a mesa ${fechando.mesa.numero}?` : `Fechar a conta de ${fechando.comanda.nome}?`}
          rotulo="Fechar conta"
          ocupado={!!ocupado}
          onConfirmar={confirmarFechamento}
          onCancelar={() => setFechando(null)}
        >
          {fechando.tipo === 'mesa' ? (
            <>
              <p>Todas as comandas da mesa fecham juntas.</p>
              <ul className="fechar-lista">
                {fechando.mesa.comandas.map((c) => (
                  <li key={c.id}><span>{c.nome}</span><span>{brl(c.total)}</span></li>
                ))}
                <li className="fechar-total"><span>Total da mesa</span><span>{brl(totalMesa(fechando.mesa))}</span></li>
              </ul>
            </>
          ) : (
            <ul className="fechar-lista">
              {fechando.comanda.consumo.length > 1 && fechando.comanda.consumo.map((p, i) => <li key={i}><span>{p.nome}</span><span>{brl(p.total)}</span></li>)}
              <li className="fechar-total"><span>Mesa {fechando.mesa} · {fechando.comanda.nome}</span><span>{brl(fechando.comanda.total)}</span></li>
            </ul>
          )}
          <p className="fechar-nota">Receba o pagamento antes de fechar. Depois de fechada, a comanda não recebe mais pedidos.</p>
        </ModalConfirmar>
      )}
    </div>
  )
}
