import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { MAX_DESTAQUES, SessaoExpirada, apagarItem, brl, enderecoFoto, listarCardapio, salvarItem } from '../api'
import type { Acesso, CategoriaCardapio, DadosItem, ItemCardapio } from '../api'
import { FormItem } from '../components/FormItem'
import '../cardapio-editor.css'

const ICONE: Record<CategoriaCardapio, string> = { burgers: '🍔', combos: '🍱', acompanhamentos: '🍟', bebidas: '🥤' }

type Edicao = { item: ItemCardapio | null; categoria: CategoriaCardapio }

const semId = ({ id: _id, ...dados }: ItemCardapio): DadosItem => dados

// "/cardapio" (atendente) e "/dashboard/cardapio" (gerente): cadastrar itens, fotos, preços e até 5 destaques.
export default function CardapioEditorPage({ acesso }: { acesso: Acesso }) {
  const navigate = useNavigate()
  const [categorias, setCategorias] = useState<{ slug: CategoriaCardapio; nome: string }[]>([])
  const [itens, setItens] = useState<ItemCardapio[] | null>(null)
  const [filtro, setFiltro] = useState<CategoriaCardapio | 'todas'>('todas')
  const [busca, setBusca] = useState('')
  const [editando, setEditando] = useState<Edicao | null>(null)
  const [ocupado, setOcupado] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)

  const voltar = acesso === 'dashboard' ? '/dashboard' : '/'

  const tratarErro = useCallback(
    (e: unknown) => {
      if (e instanceof SessaoExpirada) return navigate(acesso === 'dashboard' ? '/dashboard/login' : '/login', { replace: true })
      setErro((e as Error).message)
    },
    [acesso, navigate],
  )

  useEffect(() => {
    listarCardapio(acesso)
      .then((c) => {
        setCategorias(c.categorias)
        setItens(c.itens)
      })
      .catch(tratarErro)
  }, [acesso, tratarErro])

  useEffect(() => {
    if (!aviso) return
    const t = setTimeout(() => setAviso(null), 2500)
    return () => clearTimeout(t)
  }, [aviso])

  const destaques = useMemo(() => itens?.filter((i) => i.destaque && i.ativo) ?? [], [itens])

  const visiveis = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    return (itens ?? []).filter((i) => (filtro === 'todas' || i.categoria === filtro) && (!termo || i.nome.toLowerCase().includes(termo)))
  }, [itens, filtro, busca])

  const trocarNaLista = (salvo: ItemCardapio) =>
    setItens((lista) => (lista?.some((i) => i.id === salvo.id) ? lista.map((i) => (i.id === salvo.id ? salvo : i)) : [...(lista ?? []), salvo]))

  // Atalhos na lista: estrela e pausar, sem abrir o formulário
  const alternar = async (item: ItemCardapio, campo: 'destaque' | 'ativo') => {
    setErro(null)
    setOcupado(item.id)
    try {
      const dados = { ...semId(item), [campo]: !item[campo] }
      if (campo === 'ativo' && !dados.ativo) dados.destaque = false // pausado não fica em destaque
      trocarNaLista(await salvarItem(acesso, dados, item.id))
      setAviso(campo === 'destaque' ? (dados.destaque ? `⭐ ${item.nome} em destaque` : `${item.nome} saiu dos destaques`) : dados.ativo ? `${item.nome} voltou ao cardápio` : `${item.nome} pausado`)
    } catch (e) {
      tratarErro(e)
    } finally {
      setOcupado(null)
    }
  }

  const salvar = async (dados: DadosItem) => {
    const salvo = await salvarItem(acesso, dados, editando?.item?.id)
    trocarNaLista(salvo)
    setAviso(editando?.item ? `${salvo.nome} atualizado` : `${salvo.nome} adicionado ao cardápio`)
    setEditando(null)
  }

  const apagar = async () => {
    const item = editando?.item
    if (!item) return
    await apagarItem(acesso, item.id)
    setItens((lista) => lista?.filter((i) => i.id !== item.id) ?? null)
    setAviso(`${item.nome} excluído`)
    setEditando(null)
  }

  const novo = () => setEditando({ item: null, categoria: filtro === 'todas' ? 'burgers' : filtro })

  return (
    <div className="painel editor">
      <header className="painel-topo">
        <div className="painel-marca">
          <img src="/logo.png" alt="" />
          <div>
            <h1 className="display">Cardápio</h1>
            <span className="dash-sub">Itens, fotos, preços e destaques · muda na hora no site</span>
          </div>
        </div>
        <div className="painel-botoes">
          <Link to={voltar} className="btn btn-ghost btn-sm">← {acesso === 'dashboard' ? 'Dashboard' : 'Pedidos'}</Link>
          <button type="button" className="btn btn-primary btn-sm" onClick={novo} disabled={!itens}>+ Novo item</button>
        </div>
      </header>

      <main className="editor-conteudo">
        {erro && <p className="aviso-erro" role="alert" onClick={() => setErro(null)}>⚠️ {erro}</p>}

        {/* ---------- destaques ---------- */}
        <section className="destaques-barra" aria-label="Destaques">
          <div className="destaques-titulo">
            <h2>⭐ Destaques</h2>
            <span className={`destaques-contador${destaques.length >= MAX_DESTAQUES ? ' cheio' : ''}`}>{destaques.length}/{MAX_DESTAQUES}</span>
            <p>Aparecem em “Favoritos da casa” no cardápio e em “Os mais pedidos” na página inicial. Toque na estrela de um item para marcar.</p>
          </div>
          <div className="destaques-vagas">
            {Array.from({ length: MAX_DESTAQUES }, (_, n) => {
              const d = destaques[n]
              return d ? (
                <button type="button" key={d.id} className="vaga ocupada" onClick={() => setEditando({ item: d, categoria: d.categoria })} title="Editar">
                  {d.foto ? <img src={enderecoFoto(d.foto)} alt="" style={d.posicaoFoto ? { objectPosition: d.posicaoFoto } : undefined} /> : <span>{ICONE[d.categoria]}</span>}
                  <b>{d.nome}</b>
                </button>
              ) : (
                <div key={`vaga-${n}`} className="vaga">Vaga livre</div>
              )
            })}
          </div>
        </section>

        {/* ---------- filtros ---------- */}
        <div className="editor-filtros">
          <div className="dash-filtros" role="group" aria-label="Categoria">
            <button type="button" className={`chip${filtro === 'todas' ? ' on' : ''}`} onClick={() => setFiltro('todas')}>Todas ({itens?.length ?? 0})</button>
            {categorias.map((c) => (
              <button type="button" key={c.slug} className={`chip${filtro === c.slug ? ' on' : ''}`} onClick={() => setFiltro(c.slug)}>
                {ICONE[c.slug]} {c.nome} ({itens?.filter((i) => i.categoria === c.slug).length ?? 0})
              </button>
            ))}
          </div>
          <input className="campo editor-busca" type="search" placeholder="🔎 Buscar item…" value={busca} onChange={(e) => setBusca(e.target.value)} />
        </div>

        {/* ---------- itens ---------- */}
        {itens === null ? (
          <p className="carregando">{erro ? 'Não foi possível carregar o cardápio.' : 'Carregando cardápio…'}</p>
        ) : (
          (filtro === 'todas' ? categorias : categorias.filter((c) => c.slug === filtro)).map((cat) => {
            const daCategoria = visiveis.filter((i) => i.categoria === cat.slug)
            if (!daCategoria.length && busca) return null
            return (
              <section key={cat.slug} className="editor-categoria">
                <h2 className="display">{ICONE[cat.slug]} {cat.nome}</h2>
                <div className="editor-grade">
                  {daCategoria.map((item) => (
                    <article key={item.id} className={`editor-item${item.ativo ? '' : ' pausado'}${item.destaque && item.ativo ? ' em-destaque' : ''}`}>
                      <button type="button" className="editor-foto" onClick={() => setEditando({ item, categoria: item.categoria })} aria-label={`Editar ${item.nome}`}>
                        {item.foto ? <img src={enderecoFoto(item.foto)} alt="" loading="lazy" style={item.posicaoFoto ? { objectPosition: item.posicaoFoto } : undefined} /> : <span>{ICONE[item.categoria]}</span>}
                        {!item.ativo && <span className="selo-pausado">Pausado</span>}
                      </button>
                      <div className="editor-info">
                        <h3>{item.nome} {item.tag && <span className="tag">{item.tag}</span>}</h3>
                        <p>{item.desc || <em>Sem descrição</em>}</p>
                        <span className="editor-preco">{brl(item.preco)}</span>
                      </div>
                      <div className="editor-acoes">
                        <button
                          type="button"
                          className={`acao-estrela${item.destaque && item.ativo ? ' on' : ''}`}
                          disabled={ocupado === item.id || !item.ativo || (!item.destaque && destaques.length >= MAX_DESTAQUES)}
                          onClick={() => alternar(item, 'destaque')}
                          title={!item.ativo ? 'Ative o item para destacar' : item.destaque ? 'Tirar dos destaques' : destaques.length >= MAX_DESTAQUES ? `Já existem ${MAX_DESTAQUES} destaques` : 'Colocar em destaque'}
                        >
                          {item.destaque && item.ativo ? '★' : '☆'}
                        </button>
                        <button type="button" className="btn btn-ghost btn-sm" disabled={ocupado === item.id} onClick={() => alternar(item, 'ativo')}>
                          {item.ativo ? '⏸ Pausar' : '▶ Ativar'}
                        </button>
                        <button type="button" className="btn btn-primary btn-sm" onClick={() => setEditando({ item, categoria: item.categoria })}>✏️ Editar</button>
                      </div>
                    </article>
                  ))}
                  {!busca && (
                    <button type="button" className="editor-novo" onClick={() => setEditando({ item: null, categoria: cat.slug })}>
                      <span>+</span> Adicionar em {cat.nome}
                    </button>
                  )}
                </div>
              </section>
            )
          })
        )}
      </main>

      {aviso && <p className="editor-toast" role="status">{aviso}</p>}

      {editando && (
        <FormItem
          acesso={acesso}
          item={editando.item}
          categoriaInicial={editando.categoria}
          destaquesUsados={destaques.filter((d) => d.id !== editando.item?.id).length}
          onSalvar={salvar}
          onApagar={editando.item ? apagar : undefined}
          onFechar={() => setEditando(null)}
        />
      )}
    </div>
  )
}
