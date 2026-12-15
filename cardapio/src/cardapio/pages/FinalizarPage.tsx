import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { brl } from '../../data/cardapio'
import { BAIRROS, TEMPO_ENTREGA, TEMPO_RETIRADA } from '../../data/entrega'
import { LOJA, situacaoLoja } from '../../data/loja'
import { BuscaEndereco } from '../components/BuscaEndereco'
import { Modal } from '../components/Modal'
import { Topo } from '../components/Topo'
import { useToast } from '../components/Toast'
import { useCardapio } from '../context/CardapioContext'
import { useCarrinho } from '../context/CarrinhoContext'
import { CHAVE_CLIENTE, NOME_PAGAMENTO, consultarFrete, enviarPedido, esquecerDadosDoAparelho, linkDoPedido } from '../pedidos'
import type { Entrega, NovoPedido, Pagamento, TipoPedido } from '../pedidos'
import { registrarEvento, usePagina } from '../../ui'

type Dados = {
  nome: string
  telefone: string
  tipo: TipoPedido
  bairro: string
  endereco: string
  referencia: string
  pagamento: Pagamento
  semTroco: boolean
  trocoPara: string
  // Rua escolhida na lista de sugestões e o bairro dela (é a rua que define o bairro e o frete)
  ruaConfirmada: string
  bairroDaRua: string
}

const DADOS_VAZIOS: Dados = {
  nome: '', telefone: '', tipo: 'entrega', bairro: '', endereco: '', referencia: '',
  pagamento: 'pix', semTroco: false, trocoPara: '', ruaConfirmada: '', bairroDaRua: '',
}

// Lembra nome, telefone e endereço para o próximo pedido (só neste aparelho, se o cliente deixar).
function carregarDados(): Dados {
  try {
    const salvo = { ...DADOS_VAZIOS, ...JSON.parse(localStorage.getItem(CHAVE_CLIENTE) || '{}'), semTroco: false, trocoPara: '' }
    // Pedidos antigos podiam ter "cartao", que hoje virou crédito ou débito.
    if (!(salvo.pagamento in NOME_PAGAMENTO)) salvo.pagamento = 'pix'
    return salvo
  } catch {
    return DADOS_VAZIOS
  }
}

// Compara nomes de bairro sem acento e sem maiúsculas ("Centro" = "centro").
const normalizar = (v: string) => v.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

// "Rua X, 120" → "Rua X"
const soRua = (v: string) => v.replace(/[,\s]+\d+[a-zA-Z]?\s*$/, '').trim()
const bairroAtendido = (nome: string) => BAIRROS.find((b) => normalizar(b.nome) === normalizar(nome))

// No computador dá para testar fora do horário com VITE_PEDIDOS_FORA_DO_HORARIO=permitir (só em desenvolvimento)
const ignorarHorario = import.meta.env.DEV && import.meta.env.VITE_PEDIDOS_FORA_DO_HORARIO === 'permitir'

const ICONE_PAGAMENTO: Record<Pagamento, string> = { pix: '⚡', credito: '💳', debito: '💳', dinheiro: '💵' }

const mascaraTelefone = (v: string) => {
  const d = v.replace(/\D/g, '').slice(0, 11)
  if (d.length <= 2) return d.length ? `(${d}` : ''
  if (d.length <= 7) return `(${d.slice(0, 2)}) ${d.slice(2)}`
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`
}

const paraNumero = (v: string) => Number(v.replace(/[^\d,]/g, '').replace(',', '.')) || 0

// /cardapio/finalizar: dados do cliente, entrega e pagamento.
export default function FinalizarPage() {
  const { linhas, subtotal, quantidade, limpar } = useCarrinho()
  const { itens } = useCardapio()
  const navigate = useNavigate()
  const [d, setD] = useState<Dados>(carregarDados)
  const [erros, setErros] = useState<Partial<Record<keyof Dados, string>>>({})
  const [enviando, setEnviando] = useState(false)
  const [erroEnvio, setErroEnvio] = useState<string | null>(null)
  const [lembrar, setLembrar] = useState(true)
  const [confirmando, setConfirmando] = useState(false) // resumo final aberto
  const [ruaNaoAchada, setRuaNaoAchada] = useState(false) // a busca não conhece a rua: aí o cliente escolhe o bairro
  // Bairro fora da tabela: frete pela distância, calculado pela API
  const [porDistancia, setPorDistancia] = useState<Entrega | null>(null)
  const [calculando, setCalculando] = useState(false)
  const [erroDistancia, setErroDistancia] = useState<string | null>(null)
  const foraDaTabela = d.tipo === 'entrega' && !!d.bairroDaRua && !bairroAtendido(d.bairroDaRua)

  const calcularDistancia = async (endereco: string, bairro: string) => {
    setCalculando(true)
    setErroDistancia(null)
    try {
      const r = await consultarFrete(endereco, bairro)
      setPorDistancia(r)
      return r
    } catch (e) {
      setPorDistancia(null)
      setErroDistancia((e as Error).message)
      return null
    } finally {
      setCalculando(false)
    }
  }

  // Voltou com um endereço salvo de bairro fora da tabela: calcula a entrega de novo
  useEffect(() => {
    if (foraDaTabela && !porDistancia && !calculando && !erroDistancia) void calcularDistancia(d.endereco, d.bairroDaRua)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [foraDaTabela])
  const loja = situacaoLoja()
  const fechada = !loja.aberta && !ignorarHorario
  const toast = useToast()
  usePagina('Finalizar pedido · Macaco Grelhado', 'Informe seus dados, entrega ou retirada e forma de pagamento para fazer o pedido.')

  useEffect(() => {
    if (!quantidade && !enviando) navigate('/cardapio/carrinho', { replace: true })
  }, [quantidade, enviando, navigate])

  const set = <K extends keyof Dados>(campo: K, valor: Dados[K]) => {
    setD((atual) => ({ ...atual, [campo]: valor }))
    setErros((atual) => ({ ...atual, [campo]: undefined }))
  }

  const frete = d.tipo !== 'entrega' ? 0 : foraDaTabela ? (porDistancia?.frete ?? 0) : (BAIRROS.find((b) => b.nome === d.bairro)?.frete ?? 0)
  const total = subtotal + frete

  const validar = () => {
    const e: typeof erros = {}
    if (d.nome.trim().length < 2) e.nome = 'Informe seu nome.'
    if (d.telefone.replace(/\D/g, '').length < 10) e.telefone = 'Informe um telefone com DDD.'
    if (d.tipo === 'entrega') {
      const rua = soRua(d.endereco)
      if (rua.length < 3) e.endereco = 'Informe rua e número.'
      else if (!/\d/.test(d.endereco)) e.endereco = 'Informe o número da casa.'
      else if (foraDaTabela && erroDistancia) e.endereco = erroDistancia
      else if (!d.ruaConfirmada && !ruaNaoAchada) e.endereco = 'Escolha sua rua na lista de sugestões.'
      if (!d.bairro && !e.endereco) e.bairro = 'Escolha o bairro.'
    }
    if (d.pagamento === 'dinheiro' && !d.semTroco && paraNumero(d.trocoPara) < total)
      e.trocoPara = `O troco precisa ser para ${brl(total)} ou mais.`
    setErros(e)
    return Object.keys(e).length === 0
  }

  // "Fazer pedido": confere os campos e abre o resumo final para o cliente confirmar
  const revisar = async (ev: FormEvent) => {
    ev.preventDefault()
    if (enviando || fechada || calculando) return
    const mostrarErro = () => requestAnimationFrame(() => document.querySelector('.campo-erro')?.scrollIntoView({ behavior: 'smooth', block: 'center' }))
    if (!validar()) return mostrarErro()
    // Fora da tabela: recalcula com o número da casa já digitado (a distância muda um pouco)
    if (foraDaTabela && !(await calcularDistancia(d.endereco, d.bairroDaRua))) {
      setErros((atual) => ({ ...atual, endereco: 'Não deu para calcular a entrega desse endereço.' }))
      return mostrarErro()
    }
    setConfirmando(true)
  }

  // Confirmado no resumo: envia para a loja
  const enviar = async () => {
    if (enviando) return
    const novo: NovoPedido = {
      cliente: { nome: d.nome.trim(), telefone: d.telefone },
      tipo: d.tipo,
      ...(d.tipo === 'entrega' && { bairro: d.bairro, endereco: d.endereco.trim(), referencia: d.referencia.trim() }),
      pagamento: d.pagamento,
      ...(d.pagamento === 'dinheiro' && !d.semTroco && { trocoPara: paraNumero(d.trocoPara) }),
      itens: linhas.map((l) => ({ itemId: l.itemId, nome: itens[l.itemId].nome, preco: itens[l.itemId].preco, qtd: l.qtd, obs: l.obs })),
      frete,
    }
    setEnviando(true)
    setErroEnvio(null)
    try {
      const pedido = await enviarPedido(novo)
      if (lembrar) {
        try {
          const { nome, telefone, tipo, bairro, endereco, referencia, pagamento, ruaConfirmada, bairroDaRua } = d
          localStorage.setItem(CHAVE_CLIENTE, JSON.stringify({ nome, telefone, tipo, bairro, endereco, referencia, pagamento, ruaConfirmada, bairroDaRua }))
        } catch {
          /* sem armazenamento */
        }
      } else {
        esquecerDadosDoAparelho()
      }
      limpar()
      registrarEvento('pedido_enviado', { total: pedido.total, tipo: pedido.tipo, pagamento: pedido.pagamento })
      navigate(linkDoPedido(pedido), { replace: true, state: { enviado: true } })
    } catch (e) {
      setErroEnvio((e as Error).message)
      toast({ texto: `⚠️ ${(e as Error).message}`, tipo: 'erro' })
      setEnviando(false)
      setConfirmando(false)
    }
  }

  const erro = (campo: keyof Dados) => erros[campo] && <span className="msg-erro">{erros[campo]}</span>
  const classe = (campo: keyof Dados) => `campo${erros[campo] ? ' campo-erro' : ''}`

  return (
    <>
      <Topo titulo="Finalizar pedido" voltarPara="/cardapio/carrinho" />
      <form className="conteudo com-barra formulario" onSubmit={revisar} noValidate>
        <fieldset>
          <legend>Seus dados</legend>
          <label className="rotulo" htmlFor="nome">Nome</label>
          <input id="nome" className={classe('nome')} autoComplete="name" value={d.nome} onChange={(e) => set('nome', e.target.value)} />
          {erro('nome')}
          <label className="rotulo" htmlFor="tel">WhatsApp / telefone</label>
          <input
            id="tel" className={classe('telefone')} type="tel" inputMode="numeric" autoComplete="tel" placeholder="(88) 9 0000-0000"
            value={d.telefone} onChange={(e) => set('telefone', mascaraTelefone(e.target.value))}
          />
          {erro('telefone')}
        </fieldset>

        <fieldset>
          <legend>Como você quer receber?</legend>
          <div className="segmentado">
            {(['entrega', 'retirada'] as TipoPedido[]).map((t) => (
              <button type="button" key={t} className={d.tipo === t ? 'on' : ''} onClick={() => set('tipo', t)}>
                {t === 'entrega' ? '🛵 Entrega' : '🏪 Retirar na loja'}
                <small>{t === 'entrega' ? TEMPO_ENTREGA : TEMPO_RETIRADA}</small>
              </button>
            ))}
          </div>

          {d.tipo === 'entrega' ? (
            <>
              <label className="rotulo" htmlFor="end">Rua e número</label>
              <BuscaEndereco
                id="end" className={classe('endereco')} value={d.endereco}
                onChange={(valor) => {
                  set('endereco', valor)
                  setRuaNaoAchada(false) // vale só o resultado da busca do texto atual
                  // Mudou a rua escolhida: o bairro que veio dela deixa de valer
                  if (d.ruaConfirmada && normalizar(soRua(valor)) !== normalizar(d.ruaConfirmada)) {
                    setD((atual) => ({ ...atual, endereco: valor, ruaConfirmada: '', bairroDaRua: '', bairro: atual.bairroDaRua ? '' : atual.bairro }))
                    setPorDistancia(null)
                    setErroDistancia(null)
                  }
                }}
                onResultado={(achou) => setRuaNaoAchada(!achou)}
                onEscolher={({ rua, bairro }) => {
                  // A rua define o bairro: da tabela → frete fixo; fora dela → frete pela distância.
                  const achado = bairro ? bairroAtendido(bairro) : undefined
                  setD((atual) => ({ ...atual, ruaConfirmada: rua, bairroDaRua: bairro, bairro: achado ? achado.nome : bairro || atual.bairro }))
                  setErros((atual) => ({ ...atual, endereco: undefined, bairro: undefined }))
                  setPorDistancia(null)
                  setErroDistancia(null)
                  if (bairro && !achado) {
                    const numero = d.endereco.match(/[,\s]+(\d+[a-zA-Z]?)\s*$/)?.[1] // se já digitou o número
                    void calcularDistancia(numero ? `${rua}, ${numero}` : rua, bairro)
                  }
                }}
              />
              {erro('endereco')}
              {foraDaTabela ? (
                <div className="entrega-distancia" aria-live="polite">
                  <span className="rotulo">Bairro</span>
                  <b>{d.bairroDaRua}</b>
                  <small>
                    {calculando
                      ? 'Calculando a entrega…'
                      : porDistancia
                        ? `${porDistancia.km?.toLocaleString('pt-BR')} km da loja · entrega ${brl(porDistancia.frete)}`
                        : erroDistancia ?? ''}
                  </small>
                </div>
              ) : (<>
              <label className="rotulo" htmlFor="bairro">Bairro</label>
              <select
                id="bairro" className={classe('bairro')} value={d.bairro} onChange={(e) => set('bairro', e.target.value)}
                disabled={!!d.bairroDaRua && !!bairroAtendido(d.bairroDaRua)}
              >
                <option value="">{d.ruaConfirmada || ruaNaoAchada ? 'Selecione…' : 'Escolha a rua primeiro'}</option>
                {BAIRROS.map((b) => (
                  <option key={b.nome} value={b.nome}>
                    {b.nome} — entrega {brl(b.frete)}
                  </option>
                ))}
              </select>
              {d.bairroDaRua && bairroAtendido(d.bairroDaRua) && <small className="dica-campo">Bairro definido pela rua escolhida</small>}
              {erro('bairro')}
              </>)}
              <label className="rotulo" htmlFor="ref">Ponto de referência <small>(opcional)</small></label>
              <input id="ref" className="campo" placeholder="Ex.: casa de esquina, portão azul" value={d.referencia} onChange={(e) => set('referencia', e.target.value)} />
            </>
          ) : (
            <p className="aviso-retirada">📍 Retire em <b>{LOJA.endereco}</b></p>
          )}
        </fieldset>

        <fieldset>
          <legend>Pagamento</legend>
          <div className="segmentado">
            {(['pix', 'credito', 'debito', 'dinheiro'] as Pagamento[]).map((p) => (
              <button type="button" key={p} className={d.pagamento === p ? 'on' : ''} onClick={() => set('pagamento', p)}>
                {ICONE_PAGAMENTO[p]} {NOME_PAGAMENTO[p].replace(' na entrega', '')}
              </button>
            ))}
          </div>
          {d.pagamento === 'pix' && <p className="dica">A chave Pix aparece na tela do pedido assim que a loja aceitar.</p>}
          {(d.pagamento === 'credito' || d.pagamento === 'debito') && (
            <p className="dica">Pague no {d.pagamento === 'credito' ? 'crédito' : 'débito'} com a maquininha na {d.tipo === 'entrega' ? 'entrega' : 'retirada'}.</p>
          )}
          {d.pagamento === 'dinheiro' && (
            <>
              <label className="rotulo" htmlFor="troco">Troco para quanto?</label>
              <input
                id="troco" className={classe('trocoPara')} inputMode="decimal" placeholder="Ex.: 100" disabled={d.semTroco}
                value={d.trocoPara} onChange={(e) => set('trocoPara', e.target.value)}
              />
              {erro('trocoPara')}
              <label className="checagem">
                <input type="checkbox" checked={d.semTroco} onChange={(e) => set('semTroco', e.target.checked)} />
                Não preciso de troco
              </label>
            </>
          )}
        </fieldset>

        <div className="resumo">
          <div><span>Subtotal ({quantidade} {quantidade > 1 ? 'itens' : 'item'})</span><span>{brl(subtotal)}</span></div>
          {d.tipo === 'entrega' && (
            <div><span>Taxa de entrega{porDistancia && foraDaTabela ? ` (${porDistancia.km?.toLocaleString('pt-BR')} km)` : ''}</span><span>{d.bairro && (!foraDaTabela || porDistancia) ? brl(frete) : '—'}</span></div>
          )}
          <div className="resumo-total"><span>Total</span><span>{brl(total)}</span></div>
          {d.pagamento === 'dinheiro' && !d.semTroco && paraNumero(d.trocoPara) > total && (
            <div className="resumo-nota"><span>Troco</span><span>{brl(paraNumero(d.trocoPara) - total)}</span></div>
          )}
        </div>

        <Link to="/cardapio/carrinho" className="link-editar">Editar itens do carrinho</Link>

        <label className="checagem">
          <input type="checkbox" checked={lembrar} onChange={(e) => setLembrar(e.target.checked)} />
          Lembrar meus dados neste aparelho para o próximo pedido
        </label>
        <p className="aviso-lgpd">
          🔒 Usamos seu nome, telefone e endereço só para preparar e entregar este pedido. Eles são apagados
          automaticamente depois de 90 dias. <Link to="/privacidade">Política de privacidade</Link>
        </p>

        {erroEnvio && <p className="erro-envio" role="alert">⚠️ {erroEnvio}</p>}
        {fechada && (
          <p className="erro-envio" role="status">
            A loja está fechada agora. Pedidos das 17h15 às 22h (fechado às quartas). {loja.texto.replace('Fechado · a', 'A')}.
          </p>
        )}

        <div className="barra-fixa">
          <button type="submit" className="btn btn-primary barra-btn" disabled={enviando || fechada || calculando}>
            <span>{enviando ? 'Enviando pedido…' : fechada ? 'Loja fechada' : 'Fazer pedido'}</span>
            <span>{brl(total)}</span>
          </button>
        </div>
      </form>

      <Modal
        aberto={confirmando}
        titulo="Confirmar pedido"
        rotuloConfirmar={enviando ? 'Enviando…' : `Enviar pedido · ${brl(total)}`}
        onConfirmar={enviar}
        onFechar={() => setConfirmando(false)}
        ocupado={enviando}
      >
        <ul className="modal-itens">
          {linhas.map((l) => (
            <li key={l.chave}>
              <span><b>{l.qtd}x</b> {itens[l.itemId]?.nome}{l.obs && <small>“{l.obs}”</small>}</span>
              <span>{brl((itens[l.itemId]?.preco ?? 0) * l.qtd)}</span>
            </li>
          ))}
        </ul>
        <div className="resumo sem-borda">
          {d.tipo === 'entrega' && <div><span>Entrega ({d.bairro})</span><span>{brl(frete)}</span></div>}
          <div className="resumo-total"><span>Total</span><span>{brl(total)}</span></div>
        </div>
        <p className="modal-nota">
          {d.tipo === 'entrega' ? `🛵 Entrega em ${d.endereco.trim()}, ${d.bairro}` : '🏪 Retirada na loja'} · {ICONE_PAGAMENTO[d.pagamento]} {NOME_PAGAMENTO[d.pagamento]}
        </p>
      </Modal>
    </>
  )
}
