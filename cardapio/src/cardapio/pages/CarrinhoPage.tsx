import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { NaoEncontrada, guardarComanda, pedirNaComanda, useMinhaComanda } from '../comanda'
import { brl } from '../../data/cardapio'
import { FotoItem } from '../components/FotoItem'
import { Modal } from '../components/Modal'
import { Quantidade } from '../components/Quantidade'
import { Topo } from '../components/Topo'
import { useToast } from '../components/Toast'
import { useCardapio } from '../context/CardapioContext'
import { useCarrinho } from '../context/CarrinhoContext'
import { usePagina } from '../../ui'

// Confirmação pendente: remover uma linha ou esvaziar o carrinho
type Confirmacao = { tipo: 'remover'; chave: string; nome: string } | { tipo: 'limpar' } | null

// /cardapio/carrinho: revisar itens antes de finalizar.
export default function CarrinhoPage() {
  usePagina('Seu carrinho · Macaco Grelhado', 'Revise os itens do seu pedido no Macaco Grelhado antes de finalizar.')
  const { linhas, subtotal, quantidade, alterarQtd, remover, limpar } = useCarrinho()
  const { itens } = useCardapio()
  const toast = useToast()
  const [confirmacao, setConfirmacao] = useState<Confirmacao>(null)
  const navigate = useNavigate()
  // Na mesa (comanda aberta pelo QR Code): o pedido vai direto para a comanda, sem entrega nem pagamento
  const comanda = useMinhaComanda()
  const [enviarMesa, setEnviarMesa] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [erroMesa, setErroMesa] = useState('')

  const mandarParaMesa = async () => {
    if (!comanda) return
    setEnviando(true)
    setErroMesa('')
    try {
      await pedirNaComanda(comanda, linhas.map((l) => ({ itemId: l.itemId, qtd: l.qtd, obs: l.obs })))
      limpar()
      toast({ texto: `Pedido enviado para a mesa ${comanda.mesa}` })
      navigate('/comanda')
    } catch (e) {
      if (e instanceof NaoEncontrada) guardarComanda(null)
      setErroMesa((e as Error).message)
    } finally {
      setEnviando(false)
      setEnviarMesa(false)
    }
  }

  const confirmar = () => {
    if (!confirmacao) return
    if (confirmacao.tipo === 'remover') {
      remover(confirmacao.chave)
      toast({ texto: `${confirmacao.nome} saiu do carrinho` })
    } else {
      limpar()
      toast({ texto: 'Carrinho esvaziado' })
    }
    setConfirmacao(null)
  }

  if (!quantidade) {
    return (
      <>
        <Topo titulo="Seu carrinho" voltarPara="/cardapio" />
        <main className="conteudo vazio">
          <span className="vazio-icone">🛒</span>
          <h2 className="display">Carrinho vazio</h2>
          <p>Que tal começar por um King Kong?</p>
          <Link to="/cardapio" className="btn btn-primary">Ver cardápio</Link>
        </main>
      </>
    )
  }

  return (
    <>
      <Topo titulo="Seu carrinho" voltarPara="/cardapio" subtitulo={`${quantidade} ${quantidade > 1 ? 'itens' : 'item'}`} />
      <main className="conteudo com-barra">
        <ul className="lista-carrinho">
          {linhas.map((l) => {
            const item = itens[l.itemId]
            return (
              <li key={l.chave} className="revelar surge">
                <FotoItem item={item} className="lc-foto" miniatura />
                <div className="lc-info">
                  <b>{item.nome}</b>
                  {l.obs && <small className="lc-obs">“{l.obs}”</small>}
                  <span className="lc-preco">{brl(item.preco * l.qtd)}</span>
                </div>
                <div className="lc-acoes">
                  {/* Na última unidade, o "−" pede confirmação em vez de sumir com o item */}
                  <Quantidade
                    valor={l.qtd}
                    min={0}
                    onMenos={() => (l.qtd > 1 ? alterarQtd(l.chave, -1) : setConfirmacao({ tipo: 'remover', chave: l.chave, nome: item.nome }))}
                    onMais={() => alterarQtd(l.chave, 1)}
                  />
                  <button type="button" className="link-remover" onClick={() => setConfirmacao({ tipo: 'remover', chave: l.chave, nome: item.nome })}>
                    Remover
                  </button>
                </div>
              </li>
            )
          })}
        </ul>

        <Link to="/cardapio" className="btn btn-ghost largo">+ Adicionar mais itens</Link>

        <div className="resumo">
          <div><span>Subtotal</span><span>{brl(subtotal)}</span></div>
          {comanda ? (
            <div className="resumo-nota"><span>Vai para a comanda de {comanda.nome}</span><span>Mesa {comanda.mesa}</span></div>
          ) : (
            <div className="resumo-nota"><span>Taxa de entrega</span><span>calculada no próximo passo</span></div>
          )}
        </div>

        {erroMesa && <p className="erro-envio" role="alert">{erroMesa}</p>}

        <p className="centro-limpar">
          <button type="button" className="link-remover" onClick={() => setConfirmacao({ tipo: 'limpar' })}>
            Esvaziar carrinho
          </button>
        </p>
      </main>

      <div className="barra-fixa">
        {comanda ? (
          <button type="button" className="btn btn-primary barra-btn" onClick={() => setEnviarMesa(true)}>
            <span>Enviar para a mesa {comanda.mesa}</span>
            <span>{brl(subtotal)}</span>
          </button>
        ) : (
          <Link to="/cardapio/finalizar" className="btn btn-primary barra-btn">
            <span>Continuar</span>
            <span>{brl(subtotal)}</span>
          </Link>
        )}
      </div>

      <Modal
        aberto={enviarMesa}
        titulo={`Enviar para a mesa ${comanda?.mesa ?? ''}?`}
        rotuloConfirmar={enviando ? 'Enviando…' : 'Enviar pedido'}
        ocupado={enviando}
        onConfirmar={mandarParaMesa}
        onFechar={() => setEnviarMesa(false)}
      >
        <p>
          {quantidade} {quantidade > 1 ? 'itens' : 'item'} ({brl(subtotal)}) entram na comanda de <b>{comanda?.nome}</b>.
          A conta é paga com o garçom no fim.
        </p>
      </Modal>

      <Modal
        aberto={!!confirmacao}
        perigo
        titulo={confirmacao?.tipo === 'limpar' ? 'Esvaziar o carrinho?' : `Remover ${confirmacao?.tipo === 'remover' ? confirmacao.nome : ''}?`}
        rotuloConfirmar={confirmacao?.tipo === 'limpar' ? 'Esvaziar carrinho' : 'Remover item'}
        onConfirmar={confirmar}
        onFechar={() => setConfirmacao(null)}
      >
        <p>{confirmacao?.tipo === 'limpar' ? `Os ${quantidade} itens saem do carrinho.` : 'O item sai do seu pedido.'}</p>
      </Modal>
    </>
  )
}
