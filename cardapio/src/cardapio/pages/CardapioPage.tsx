import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { brl } from '../../data/cardapio'
import { TEMPO_ENTREGA } from '../../data/entrega'
import { LOJA, situacaoLoja } from '../../data/loja'
import { URL_LANDING } from '../../config'
import { IconeChama, IconeEstrela, IconeMoto } from '../../components/Icones'
import { BarraCarrinho } from '../components/BarraCarrinho'
import { FotoItem } from '../components/FotoItem'
import { useToast } from '../components/Toast'
import { useCardapio } from '../context/CardapioContext'
import { useCarrinho } from '../context/CarrinhoContext'
import { avisarCarrinho, fotoOtimizada, reduzido, registrarEvento, usePagina, voarParaCarrinho } from '../../ui'

// Item que ganha destaque visual na lista (efeito Von Restorff: um só se destaca)
const TAG_DESTAQUE = 'Mais pedido'
const CONFIRMACAO_MS = 1200

type EstadoAdicionado = { adicionado?: string; chave?: string; qtd?: number } | null

// /cardapio: lista de categorias e itens.
export default function CardapioPage() {
  usePagina(
    'Cardápio · Macaco Grelhado · Hambúrguer em Sobral',
    'Cardápio do Macaco Grelhado com fotos e preços: burgers, combos, acompanhamentos e bebidas. Peça pelo celular para entrega ou retirada no Centro de Sobral.',
  )
  const { qtdDoItem, adicionar, alterarQtd } = useCarrinho()
  const { secoes, destaques } = useCardapio()
  const location = useLocation()
  const navigate = useNavigate()
  const toast = useToast()
  const [ativa, setAtiva] = useState<string>(secoes[0]?.slug ?? '')
  const [situacao] = useState(() => situacaoLoja()) // aberto ou fechado, pelo horário da loja
  const [confirmados, setConfirmados] = useState<Record<string, number>>({}) // botão "+" vira "✓" por 1,2s
  const abasRef = useRef<HTMLDivElement>(null)
  const listaRef = useRef<HTMLElement>(null)
  const avisoTratado = useRef<string | null>(null) // StrictMode roda o efeito 2x em dev: um aviso só

  // Destaca a aba da categoria que está no meio da tela.
  useEffect(() => {
    const obs = new IntersectionObserver(
      (entradas) => entradas.forEach((e) => e.isIntersecting && setAtiva(e.target.id)),
      { rootMargin: '-45% 0px -50% 0px' },
    )
    secoes.forEach((c) => {
      const el = document.getElementById(c.slug)
      if (el) obs.observe(el)
    })
    return () => obs.disconnect()
  }, [secoes])

  // Mantém a aba ativa visível na barra de abas (rolagem horizontal).
  useEffect(() => {
    const aba = abasRef.current?.querySelector<HTMLElement>(`[data-aba="${ativa}"]`)
    const barra = abasRef.current
    if (aba && barra) barra.scrollTo({ left: aba.offsetLeft - barra.clientWidth / 2 + aba.clientWidth / 2, behavior: 'smooth' })
  }, [ativa])

  // Link direto para uma categoria (ex.: /cardapio#combos, usado na página de links).
  useEffect(() => {
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView()
  }, [location.hash])

  // Aviso "adicionado ao carrinho" vindo da página do item, com "Desfazer".
  useEffect(() => {
    const estado = location.state as EstadoAdicionado
    if (!estado?.adicionado || avisoTratado.current === location.key) return
    avisoTratado.current = location.key
    navigate('.', { replace: true, state: null }) // não repetir o aviso ao recarregar
    const { chave, qtd = 1 } = estado
    toast({ texto: `${estado.adicionado} no carrinho`, acao: chave ? { rotulo: 'Desfazer', fn: () => alterarQtd(chave, -qtd) } : undefined })
    window.setTimeout(avisarCarrinho, 250) // a barra achata ao "receber" o item
  }, [location.state, location.key, navigate, toast, alterarQtd])

  // Troca de categoria: desliza suave até a seção (os itens vão surgindo no caminho).
  const irPara = (slug: string) => {
    document.getElementById(slug)?.scrollIntoView({ behavior: reduzido() ? 'auto' : 'smooth' })
  }

  const adicionarRapido = (id: string, nome: string, foto: string | undefined, botao: HTMLElement) => {
    adicionar(id)
    registrarEvento('adicionar_carrinho', { item: nome, origem: 'lista' })
    const origem = botao.parentElement?.querySelector('.foto-item') ?? botao
    voarParaCarrinho(origem, foto ? fotoOtimizada(foto, true) : undefined)
    const marca = Date.now()
    setConfirmados((c) => ({ ...c, [id]: marca }))
    window.setTimeout(() => setConfirmados((c) => (c[id] === marca ? Object.fromEntries(Object.entries(c).filter(([k]) => k !== id)) : c)), CONFIRMACAO_MS)
    toast({ texto: `${nome} no carrinho`, acao: { rotulo: 'Desfazer', fn: () => alterarQtd(`${id}|`, -1) } })
  }

  return (
    <>
      <header className="cardapio-capa">
        <a href={URL_LANDING} className="capa-voltar">← Início</a>
        <div className="conteudo">
          <a href={URL_LANDING} className="capa-logo dica-baixo" aria-label="Página inicial" data-dica="Página inicial">
            <img src="/fotos/logo.webp" alt="" width={84} height={84} />
          </a>
          <div>
            <h1 className="display">Cardápio</h1>
            <p>{LOJA.nome} · Centro, Sobral</p>
            <div className="capa-info">
              <span className={situacao.aberta ? 'aberto' : 'fechado'}>● {situacao.texto}</span>
              <span className="com-ic"><IconeMoto className="ic-inline" /> {TEMPO_ENTREGA}</span>
            </div>
          </div>
        </div>
      </header>

      <nav className="abas" aria-label="Categorias">
        <div className="conteudo abas-trilho" ref={abasRef}>
          {secoes.map((c) => (
            <button
              key={c.slug}
              type="button"
              data-aba={c.slug}
              className={c.slug === ativa ? 'on' : ''}
              aria-current={c.slug === ativa ? 'true' : undefined}
              onClick={() => irPara(c.slug)}
            >
              {c.nome}
            </button>
          ))}
        </div>
      </nav>

      <main className="conteudo com-barra lista-cardapio" ref={listaRef}>
        {destaques.length > 0 && (
          <section className="favoritos surge" aria-label="Favoritos da casa">
            <h2 className="display titulo-ic"><IconeChama className="ic-titulo" /> Favoritos da casa</h2>
            <div className="favoritos-trilho">
              {destaques.map((item) => (
                <Link to={`/cardapio/item/${item.id}`} className="favorito revelar" key={item.id}>
                  <FotoItem item={item} prioridade miniatura />
                  <div>
                    <b>{item.nome}</b>
                    <span>{brl(item.preco)}</span>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {secoes.map((cat) => (
          <section className="categoria" id={cat.slug} key={cat.slug}>
            <h2 className="display">{cat.nome}</h2>
            {cat.itens.map((item) => {
              const qtd = qtdDoItem(item.id)
              const confirmado = !!confirmados[item.id]
              const recomendado = item.tag === TAG_DESTAQUE
              return (
                <article className={`item-linha revelar surge${recomendado ? ' recomendado' : ''}`} key={item.id}>
                  <Link to={`/cardapio/item/${item.id}`} className="item-info">
                    <h3>
                      {item.nome} {item.tag && <span className={`tag${recomendado ? ' tag-destaque' : ''}`}>{recomendado ? <><IconeEstrela className="ic-tag" /> {item.tag}</> : item.tag}</span>}
                    </h3>
                    <p>{item.desc}</p>
                    <span className="item-preco">{brl(item.preco)}</span>
                  </Link>
                  <div className="item-foto">
                    <Link to={`/cardapio/item/${item.id}`} tabIndex={-1} aria-hidden="true">
                      <FotoItem item={item} miniatura />
                    </Link>
                    {qtd > 0 && <span className="item-badge" key={qtd}>{qtd}</span>}
                    <button
                      type="button"
                      className={`item-mais dica-esq${confirmado ? ' ok' : ''}`}
                      key={confirmado ? `ok-${confirmados[item.id]}` : 'mais'}
                      onClick={(e) => adicionarRapido(item.id, item.nome, item.foto, e.currentTarget)}
                      aria-label={confirmado ? `${item.nome} adicionado` : `Adicionar ${item.nome}`}
                      data-dica={confirmado ? 'Adicionado' : 'Adicionar ao carrinho'}
                    >
                      {confirmado ? '✓' : '+'}
                    </button>
                  </div>
                </article>
              )
            })}
          </section>
        ))}

        <footer className="rodape-cardapio">
          <p><b>{LOJA.nome}</b> · {LOJA.endereco}</p>
          <p>{LOJA.horario}</p>
          <p>
            <a href={LOJA.whatsappUrl} target="_blank" rel="noopener" onClick={() => registrarEvento('clique_whatsapp', { origem: 'rodape_cardapio' })}>
              WhatsApp {LOJA.telefoneExibicao}
            </a>
            {' · '}
            <a href={LOJA.instagramUrl} target="_blank" rel="noopener">Instagram {LOJA.instagramUser}</a>
          </p>
          <p><Link to="/privacidade">Política de privacidade</Link></p>
        </footer>
      </main>

      <BarraCarrinho />
    </>
  )
}
