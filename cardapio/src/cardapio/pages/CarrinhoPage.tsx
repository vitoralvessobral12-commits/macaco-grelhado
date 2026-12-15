import { useState } from 'react'
import { Link } from 'react-router-dom'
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
          <div className="resumo-nota"><span>Taxa de entrega</span><span>calculada no próximo passo</span></div>
        </div>

        <p className="centro-limpar">
          <button type="button" className="link-remover" onClick={() => setConfirmacao({ tipo: 'limpar' })}>
            Esvaziar carrinho
          </button>
        </p>
      </main>

      <div className="barra-fixa">
        <Link to="/cardapio/finalizar" className="btn btn-primary barra-btn">
          <span>Continuar</span>
          <span>{brl(subtotal)}</span>
        </Link>
      </div>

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
