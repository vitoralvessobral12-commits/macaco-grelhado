import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { brl } from '../../data/cardapio'
import { FotoItem } from '../components/FotoItem'
import { Quantidade } from '../components/Quantidade'
import { Topo } from '../components/Topo'
import { useCardapio } from '../context/CardapioContext'
import { useCarrinho } from '../context/CarrinhoContext'
import { registrarEvento, usePagina } from '../../ui'

// Sugestões que aparecem na página dos burgers (vão direto para o carrinho).
const PECA_JUNTO = ['d1', 'd2', 'a1']

// /cardapio/item/:id: detalhes do item, quantidade e observação.
export default function ItemPage() {
  const { id } = useParams()
  const { itens, categoriaDo } = useCardapio()
  const item = id ? itens[id] : undefined
  const pecaJunto = PECA_JUNTO.map((i) => itens[i]).filter(Boolean)
  const { adicionar, qtdDoItem } = useCarrinho()
  const navigate = useNavigate()
  const [qtd, setQtd] = useState(1)
  const [obs, setObs] = useState('')
  const [adicionado, setAdicionado] = useState(false)
  usePagina(
    item ? `${item.nome} · Cardápio Macaco Grelhado` : 'Item não encontrado · Macaco Grelhado',
    item ? `${item.nome}: ${item.desc} Peça pelo cardápio do Macaco Grelhado, em Sobral.` : undefined,
  )

  if (!item) {
    return (
      <>
        <Topo titulo="Item não encontrado" voltarPara="/cardapio" />
        <main className="conteudo vazio">
          <p>Esse item não está mais no cardápio.</p>
          <Link to="/cardapio" className="btn btn-primary">Ver cardápio</Link>
        </main>
      </>
    )
  }

  // Feedback na hora (✓ Adicionado) e volta para a lista logo depois, onde aparece o aviso com "Desfazer"
  const confirmar = () => {
    if (adicionado) return
    adicionar(item.id, qtd, obs)
    registrarEvento('adicionar_carrinho', { item: item.nome, origem: 'pagina_item', qtd })
    setAdicionado(true)
    const estado = { adicionado: qtd > 1 ? `${qtd}x ${item.nome}` : item.nome, chave: `${item.id}|${obs.trim()}`, qtd }
    window.setTimeout(() => navigate('/cardapio', { state: estado }), 450)
  }

  return (
    <>
      <Topo titulo={item.nome} voltarPara="/cardapio" historico />
      <main className="conteudo com-barra">
        <div className="item-destaque">
          <FotoItem item={item} prioridade />
          {item.tag && <span className="tag">{item.tag}</span>}
        </div>
        <h2 className="item-titulo display">{item.nome}</h2>
        <p className="item-desc">{item.desc}</p>
        <p className="item-valor">{brl(item.preco)}</p>

        <label htmlFor="obs" className="rotulo">
          Alguma observação? <small>(opcional)</small>
        </label>
        <textarea
          id="obs"
          className="campo"
          rows={3}
          maxLength={140}
          placeholder="Ex.: sem cebola, ponto da carne bem passado…"
          value={obs}
          onChange={(e) => setObs(e.target.value)}
        />

        {categoriaDo[item.id] === 'burgers' && pecaJunto.length > 0 && (
          <section className="peca-junto">
            <h3 className="display">Peça junto</h3>
            {pecaJunto.map((extra) => {
              const qtdExtra = qtdDoItem(extra.id)
              return (
                <div className="extra" key={extra.id}>
                  <FotoItem item={extra} className="extra-foto" miniatura />
                  <div className="extra-info">
                    <b>{extra.nome}</b>
                    <span>+ {brl(extra.preco)}</span>
                  </div>
                  <button type="button" className={`extra-btn${qtdExtra ? ' on' : ''}`} key={qtdExtra} onClick={() => { adicionar(extra.id); registrarEvento('adicionar_carrinho', { item: extra.nome, origem: 'peca_junto' }) }} aria-label={`Adicionar ${extra.nome}`}>
                    {qtdExtra ? `${qtdExtra} ✓` : '+'}
                  </button>
                </div>
              )
            })}
          </section>
        )}
      </main>

      <div className="barra-fixa">
        <div className="barra-item">
          <Quantidade valor={qtd} min={1} onMenos={() => setQtd((q) => q - 1)} onMais={() => setQtd((q) => q + 1)} />
          <button type="button" className={`btn btn-primary btn-adicionar${adicionado ? ' ok' : ''}`} onClick={confirmar} aria-live="polite">
            {adicionado ? '✓ Adicionado' : `Adicionar · ${brl(item.preco * qtd)}`}
          </button>
        </div>
      </div>
    </>
  )
}
