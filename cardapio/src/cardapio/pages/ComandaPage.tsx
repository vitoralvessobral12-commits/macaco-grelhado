import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { brl } from '../../data/cardapio'
import { Modal } from '../components/Modal'
import { Topo } from '../components/Topo'
import { usePagina } from '../../ui'
import { ETAPA_MESA, NaoEncontrada, guardarComanda, useMinhaComanda, verComanda } from '../comanda'
import type { Comanda } from '../comanda'

const INTERVALO_MS = 5000

// /comanda: o que já foi pedido na comanda da mesa, o andamento de cada pedido e o total.
export default function ComandaPage() {
  usePagina('Minha comanda · Macaco Grelhado')
  const minha = useMinhaComanda()
  const navigate = useNavigate()
  const [comanda, setComanda] = useState<Comanda | null>(null)
  const [semConexao, setSemConexao] = useState(false)
  const [saindo, setSaindo] = useState(false)

  useEffect(() => {
    if (!minha) return
    let ativo = true
    const atualizar = async () => {
      try {
        const c = await verComanda(minha)
        if (!ativo) return
        setComanda(c)
        setSemConexao(false)
      } catch (e) {
        if (!ativo) return
        if (e instanceof NaoEncontrada) guardarComanda(null)
        else setSemConexao(true)
      }
    }
    atualizar()
    const t = setInterval(atualizar, INTERVALO_MS)
    return () => {
      ativo = false
      clearInterval(t)
    }
  }, [minha])

  const sair = () => {
    guardarComanda(null)
    navigate('/cardapio', { replace: true })
  }

  if (!minha) {
    return (
      <>
        <Topo titulo="Comanda" voltarPara="/cardapio" />
        <main className="conteudo vazio">
          <h2 className="display">Sem comanda</h2>
          <p>Para pedir pela mesa, escaneie o QR Code colado nela.</p>
          <Link to="/cardapio" className="btn btn-ghost">Ver cardápio</Link>
        </main>
      </>
    )
  }

  const fechada = comanda?.status === 'fechada'
  const validos = comanda?.pedidos.filter((p) => !p.cancelado) ?? []

  return (
    <>
      <Topo titulo={`Mesa ${minha.mesa}`} voltarPara="/cardapio" subtitulo={`Comanda de ${minha.nome}`} />
      <main className="conteudo com-barra">
        {comanda === null ? (
          <p className="carregando">{semConexao ? 'Sem conexão. Tentando de novo…' : 'Carregando sua comanda…'}</p>
        ) : (
          <>
            <section className={`status-cartao comanda-status ${fechada ? 'concluido' : ''}`}>
              <h2 className="display">
                {fechada ? 'Conta fechada' : comanda.status === 'aguardando' ? 'Esperando o garçom' : 'Comanda aberta'}
              </h2>
              <p>
                {fechada
                  ? 'Obrigado pela visita! Volte sempre.'
                  : comanda.status === 'aguardando'
                    ? 'Seus pedidos já foram anotados. O garçom vai confirmar a comanda e mandar tudo para a grelha.'
                    : 'Pode pedir mais quando quiser. A conta é fechada com o garçom.'}
              </p>
            </section>

            {!fechada && comanda.pin && (
              <p className="comanda-pin">
                <span>PIN para alguém pedir nesta conta. Você aprova a entrada aqui.</span>
                <b className="display">{comanda.pin}</b>
              </p>
            )}

            {comanda.pedidos.length === 0 ? (
              <p className="comanda-vazia">Nenhum pedido ainda. Escolha no cardápio e envie para a mesa.</p>
            ) : (
              <ol className="comanda-pedidos">
                {comanda.pedidos.map((p, i) => (
                  <li key={p.id} className={`bloco revelar ${p.cancelado ? 'cancelado' : ''}`}>
                    <div className="comanda-cabeca">
                      <b>Pedido {i + 1} · {p.por ?? comanda.nome}{p.por && p.mesa !== comanda.mesa && <small> (mesa {p.mesa})</small>}</b>
                      <span className={`etapa-mesa e${p.cancelado ? 'x' : p.etapa}`}>
                        {p.cancelado ? 'Cancelado' : comanda.status === 'aguardando' ? 'Aguardando' : ETAPA_MESA[p.etapa]}
                      </span>
                    </div>
                    <ul>
                      {p.itens.map((it, j) => (
                        <li key={j}>
                          <span>{it.qtd}× {it.nome}{it.obs && <small> · “{it.obs}”</small>}</span>
                          <span>{brl(it.preco * it.qtd)}</span>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ol>
            )}

            {comanda.consumo.length > 1 && (
              <section className="bloco consumo">
                <h3>Quanto cada um pediu</h3>
                <ul>
                  {comanda.consumo.map((p, i) => (
                    <li key={i}>
                      <span><b>{p.nome}</b><small>{p.itens} {p.itens === 1 ? 'item' : 'itens'}</small></span>
                      <b>{brl(p.total)}</b>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {validos.length > 0 && (
              <div className="resumo">
                <div className="resumo-total"><span>Total da comanda</span><span>{brl(comanda.total)}</span></div>
                <div className="resumo-nota"><span>Pague com o garçom no fim.</span></div>
              </div>
            )}

            <p className="centro-limpar">
              <button type="button" className="link-remover" onClick={() => (fechada ? sair() : setSaindo(true))}>
                {fechada ? 'Concluir' : 'Sair desta comanda'}
              </button>
            </p>
          </>
        )}
      </main>

      {!fechada && (
        <div className="barra-fixa">
          <Link to="/cardapio" className="btn btn-primary barra-btn">
            <span>+ Pedir mais</span>
            {comanda && comanda.total > 0 && <span>{brl(comanda.total)}</span>}
          </Link>
        </div>
      )}

      <Modal
        aberto={saindo}
        titulo="Sair desta comanda?"
        rotuloConfirmar="Sair da comanda"
        perigo
        onConfirmar={sair}
        onFechar={() => setSaindo(false)}
      >
        <p>A comanda continua aberta para o garçom. Para voltar a ela, escaneie o QR Code da mesa e digite o PIN{comanda?.pin && <> <b>{comanda.pin}</b></>}. {comanda?.pin ? 'O garçom libera sua volta.' : 'Quem abriu a comanda aceita de novo.'}</p>
      </Modal>
    </>
  )
}
