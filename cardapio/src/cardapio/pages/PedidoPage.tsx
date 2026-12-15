import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { brl } from '../../data/cardapio'
import { TEMPO_ENTREGA, TEMPO_RETIRADA } from '../../data/entrega'
import { LOJA, whatsappComTexto } from '../../data/loja'
import { Modal } from '../components/Modal'
import { Topo } from '../components/Topo'
import { useToast } from '../components/Toast'
import { copiarTexto, registrarEvento, usePagina } from '../../ui'
import { NOME_PAGAMENTO, ULTIMA_ETAPA, apagarMeusDados, buscarPedido, esquecerDadosDoAparelho, etapasDo } from '../pedidos'
import type { Pedido } from '../pedidos'

const INTERVALO_MS = 3000

// /pedido/:id: acompanhamento do pedido.
// Consulta a API a cada 3 segundos; o status muda quando a loja clica no painel.
export default function PedidoPage() {
  const { id = '' } = useParams()
  const chave = useSearchParams()[0].get('chave') ?? ''
  const [pedido, setPedido] = useState<Pedido | null>(null)
  const [naoEncontrado, setNaoEncontrado] = useState(false)
  const [semConexao, setSemConexao] = useState(false)
  const [apagando, setApagando] = useState(false)
  const [erroApagar, setErroApagar] = useState<string | null>(null)
  const [confirmarApagar, setConfirmarApagar] = useState(false)
  const toast = useToast()
  const location = useLocation()
  const navigate = useNavigate()
  // Chegou agora do "Enviar pedido": a tela comemora (pico da experiência)
  const [recemEnviado] = useState(() => !!(location.state as { enviado?: boolean } | null)?.enviado)
  const avisou = useRef(false)
  usePagina(`Pedido #${id} · Macaco Grelhado`, 'Acompanhe o status do seu pedido no Macaco Grelhado.')

  useEffect(() => {
    if (!recemEnviado || avisou.current) return
    avisou.current = true
    toast({ texto: '🎉 Pedido enviado para a loja!' })
    navigate(location.pathname + location.search, { replace: true, state: null }) // recarregar não repete o aviso
  }, [recemEnviado, toast, navigate, location.pathname, location.search])

  const finalizado = !!pedido && (pedido.etapa >= ULTIMA_ETAPA || !!pedido.recusado)

  useEffect(() => {
    if (finalizado || naoEncontrado) return
    let ativo = true
    const atualizar = async () => {
      try {
        const p = await buscarPedido(id, chave)
        if (!ativo) return
        setPedido(p)
        setSemConexao(false)
      } catch (e) {
        if (!ativo) return
        if ((e as Error).message === 'Pedido não encontrado') setNaoEncontrado(true)
        else setSemConexao(true)
      }
    }
    atualizar()
    const t = setInterval(atualizar, INTERVALO_MS)
    return () => {
      ativo = false
      clearInterval(t)
    }
  }, [id, chave, finalizado, naoEncontrado])

  if (naoEncontrado) {
    return (
      <>
        <Topo titulo="Pedido" voltarPara="/cardapio" />
        <main className="conteudo vazio">
          <span className="vazio-icone">🔎</span>
          <h2 className="display">Pedido não encontrado</h2>
          <p>Confira o link ou faça um novo pedido.</p>
          <Link to="/cardapio" className="btn btn-primary">Ver cardápio</Link>
        </main>
      </>
    )
  }

  if (!pedido) {
    return (
      <>
        <Topo titulo={`Pedido #${id}`} voltarPara="/cardapio" />
        <main className="conteudo carregando">{semConexao ? 'Sem conexão com a loja. Tentando de novo…' : 'Carregando pedido…'}</main>
      </>
    )
  }

  // LGPD: apaga nome, telefone e endereço deste e dos outros pedidos já entregues do mesmo telefone
  const apagarDados = async () => {
    setApagando(true)
    setErroApagar(null)
    try {
      await apagarMeusDados(id, chave)
      esquecerDadosDoAparelho()
      setPedido(await buscarPedido(id, chave))
      toast({ texto: '🔒 Seus dados foram apagados' })
    } catch (e) {
      setErroApagar((e as Error).message)
      toast({ texto: `⚠️ ${(e as Error).message}`, tipo: 'erro' })
    } finally {
      setApagando(false)
      setConfirmarApagar(false)
    }
  }

  const etapas = etapasDo(pedido.tipo)
  const etapa = etapas[pedido.etapa]
  const hora = new Date(pedido.criadoEm).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
  const copiarLink = async () => {
    if (await copiarTexto(window.location.href)) toast({ texto: '🔗 Link do pedido copiado' })
    else toast({ texto: 'Não deu para copiar o link', tipo: 'erro' })
  }
  const celebrar = !pedido.recusado && (finalizado || (recemEnviado && pedido.etapa === 0))

  const msgWhats = pedido.dadosApagados
    ? `Olá! Sobre o meu pedido #${pedido.id}.`
    : `Olá! Sobre o meu pedido #${pedido.id} (${pedido.cliente.nome}).`

  return (
    <>
      <Topo titulo={`Pedido #${pedido.id}`} voltarPara="/cardapio" subtitulo={`Feito às ${hora}`} />
      <main className="conteudo pedido">
        {pedido.recusado ? (
          <div className="status-cartao recusado">
            <span className="status-icone">😕</span>
            <h2 className="display">Pedido recusado</h2>
            <p>{pedido.recusado.motivo}</p>
          </div>
        ) : (
          <div className={`status-cartao${finalizado ? ' concluido' : ''}${celebrar ? ' celebra' : ''}`}>
            {celebrar ? (
              <span className="check-animado" aria-hidden="true">
                <span className="check-halo" />
                <span className="check-circulo">✓</span>
              </span>
            ) : (
              <span className="status-icone">{etapa.icone}</span>
            )}
            <h2 className="display">{etapa.titulo}</h2>
            <p>{etapa.descricao}</p>
            {!finalizado && (
              <span className="previsao">
                Previsão: {pedido.tipo === 'entrega' ? TEMPO_ENTREGA : TEMPO_RETIRADA}
              </span>
            )}
          </div>
        )}

        {semConexao && <p className="erro-envio">Sem conexão com a loja. Tentando de novo…</p>}

        {!pedido.recusado && (
          <ol className="linha-tempo">
            {etapas.map((e, i) => (
              <li key={e.titulo} className={i < pedido.etapa || finalizado ? 'feito' : i === pedido.etapa ? 'atual' : ''}>
                <span className="marcador">{i < pedido.etapa || finalizado ? '✓' : ''}</span>
                <span>{e.titulo}</span>
              </li>
            ))}
          </ol>
        )}

        {pedido.pagamento === 'pix' && pedido.etapa >= 1 && !pedido.recusado && (
          <div className="pix">
            <b>⚡ Pagamento via Pix</b>
            <p>Chave Pix: <code>[a definir com a loja]</code></p>
            <small>Envie o comprovante pelo WhatsApp.</small>
          </div>
        )}

        <section className="bloco">
          <h3>Itens</h3>
          <ul className="itens-pedido">
            {pedido.itens.map((it, i) => (
              <li key={i}>
                <span>
                  <b>{it.qtd}x</b> {it.nome}
                  {it.obs && <small>“{it.obs}”</small>}
                </span>
                <span>{brl(it.preco * it.qtd)}</span>
              </li>
            ))}
          </ul>
          <div className="resumo sem-borda">
            <div><span>Subtotal</span><span>{brl(pedido.subtotal)}</span></div>
            {pedido.tipo === 'entrega' && <div><span>Entrega ({pedido.bairro})</span><span>{brl(pedido.frete)}</span></div>}
            <div className="resumo-total"><span>Total</span><span>{brl(pedido.total)}</span></div>
          </div>
        </section>

        <section className="bloco">
          <h3>{pedido.tipo === 'entrega' ? 'Entrega' : 'Retirada'}</h3>
          {pedido.tipo === 'entrega' ? (
            <p>
              {pedido.dadosApagados ? 'Endereço apagado' : pedido.endereco} · {pedido.bairro}
              {pedido.referencia && <><br /><small>Ref.: {pedido.referencia}</small></>}
            </p>
          ) : (
            <p>{LOJA.endereco}</p>
          )}
          <h3>Pagamento</h3>
          <p>
            {NOME_PAGAMENTO[pedido.pagamento] ?? 'Cartão na entrega'}
            {pedido.trocoPara ? ` · troco para ${brl(pedido.trocoPara)}` : ''}
          </p>
        </section>

        <div className="acoes-pedido">
          <a href={whatsappComTexto(msgWhats)} target="_blank" rel="noopener" className="btn btn-ghost largo" onClick={() => registrarEvento('clique_whatsapp', { origem: 'pedido' })}>
            💬 Falar com a loja
          </a>
          <button type="button" className="btn btn-ghost largo" onClick={copiarLink}>🔗 Copiar link do pedido</button>
          <Link to="/cardapio" className="btn btn-primary largo">Fazer outro pedido</Link>
        </div>
        {!finalizado && <p className="nota-demo">Esta tela se atualiza sozinha quando a loja muda o status.</p>}

        {pedido.dadosApagados ? (
          <p className="dados-apagados" role="status">🔒 Seus dados pessoais foram apagados deste pedido.</p>
        ) : (
          finalizado && (
            <div className="meus-dados">
              <p>Não quer que a loja guarde seu nome, telefone e endereço?</p>
              <button type="button" className="btn-apagar" onClick={() => setConfirmarApagar(true)} disabled={apagando}>
                {apagando ? 'Apagando…' : '🗑️ Apagar meus dados'}
              </button>
              {erroApagar && <p className="erro-envio" role="alert">⚠️ {erroApagar}</p>}
            </div>
          )
        )}
        <p className="rodape-cardapio"><Link to="/privacidade">Política de privacidade</Link></p>
      </main>

      <Modal
        aberto={confirmarApagar}
        perigo
        titulo="Apagar meus dados?"
        rotuloConfirmar={apagando ? 'Apagando…' : 'Apagar meus dados'}
        onConfirmar={apagarDados}
        onFechar={() => setConfirmarApagar(false)}
        ocupado={apagando}
      >
        <p>Seu nome, telefone e endereço saem deste pedido e dos seus outros pedidos já entregues.</p>
        <p>Os itens e valores continuam registrados, sem o seu nome. Não dá para desfazer.</p>
      </Modal>
    </>
  )
}
