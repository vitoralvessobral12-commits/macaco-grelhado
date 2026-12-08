import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { MAX_DESTAQUES, brl, enderecoFoto, enviarFoto } from '../api'
import type { Acesso, CategoriaCardapio, DadosItem, ItemCardapio } from '../api'
import { prepararFoto } from '../foto'

const NOMES_CATEGORIA: Record<CategoriaCardapio, string> = {
  burgers: '🍔 Burgers',
  combos: '🍱 Combos',
  acompanhamentos: '🍟 Acompanhamentos',
  bebidas: '🥤 Bebidas',
}
const ICONE: Record<CategoriaCardapio, string> = { burgers: '🍔', combos: '🍔', acompanhamentos: '🍟', bebidas: '🥤' }

type Props = {
  acesso: Acesso
  item: ItemCardapio | null // null = novo item
  categoriaInicial: CategoriaCardapio
  destaquesUsados: number // quantos OUTROS itens já são destaque
  onSalvar: (dados: DadosItem) => Promise<void>
  onApagar?: () => Promise<void>
  onFechar: () => void
}

const paraNumero = (v: string) => Number(v.replace(/[^\d,.]/g, '').replace(',', '.')) || 0

// Cadastro e edição de um item do cardápio, com prévia de como aparece para o cliente.
export function FormItem({ acesso, item, categoriaInicial, destaquesUsados, onSalvar, onApagar, onFechar }: Props) {
  const [categoria, setCategoria] = useState<CategoriaCardapio>(item?.categoria ?? categoriaInicial)
  const [nome, setNome] = useState(item?.nome ?? '')
  const [desc, setDesc] = useState(item?.desc ?? '')
  const [preco, setPreco] = useState(item ? item.preco.toFixed(2).replace('.', ',') : '')
  const [tag, setTag] = useState(item?.tag ?? '')
  const [foto, setFoto] = useState(item?.foto ?? '')
  const [link, setLink] = useState('')
  const [destaque, setDestaque] = useState(item?.destaque ?? false)
  const [ativo, setAtivo] = useState(item?.ativo ?? true)
  const [enviandoFoto, setEnviandoFoto] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const [confirmarApagar, setConfirmarApagar] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const arquivo = useRef<HTMLInputElement>(null)

  const podeDestacar = destaque || destaquesUsados < MAX_DESTAQUES
  const valor = paraNumero(preco)

  const escolherFoto = async (lista: FileList | null) => {
    const f = lista?.[0]
    if (!f) return
    setErro(null)
    setEnviandoFoto(true)
    try {
      const { url } = await enviarFoto(acesso, await prepararFoto(f))
      setFoto(url)
    } catch (e) {
      setErro((e as Error).message)
    } finally {
      setEnviandoFoto(false)
      if (arquivo.current) arquivo.current.value = ''
    }
  }

  const usarLink = () => {
    const url = link.trim()
    if (!/^https:\/\/\S+$/.test(url)) return setErro('Cole um link que comece com https://')
    setErro(null)
    setFoto(url)
    setLink('')
  }

  const salvar = async (ev: FormEvent) => {
    ev.preventDefault()
    if (nome.trim().length < 2) return setErro('Informe o nome do item.')
    if (valor < 0.5) return setErro('Informe o preço.')
    setErro(null)
    setSalvando(true)
    try {
      await onSalvar({
        categoria,
        nome: nome.trim(),
        desc: desc.trim(),
        preco: valor,
        ...(tag.trim() && { tag: tag.trim() }),
        ...(foto && { foto }),
        // Mantém o enquadramento das fotos antigas; foto nova usa o padrão
        ...(item?.posicaoFoto && foto === item.foto && { posicaoFoto: item.posicaoFoto }),
        destaque: destaque && ativo,
        ativo,
      })
    } catch (e) {
      setErro((e as Error).message)
      setSalvando(false)
    }
  }

  const apagar = async () => {
    if (!onApagar) return
    setSalvando(true)
    try {
      await onApagar()
    } catch (e) {
      setErro((e as Error).message)
      setSalvando(false)
    }
  }

  return (
    <div className="modal-fundo" onClick={onFechar}>
      <form className="modal modal-item" role="dialog" aria-modal="true" aria-labelledby="titulo-item" onClick={(e) => e.stopPropagation()} onSubmit={salvar} noValidate>
        <h2 id="titulo-item" className="display">{item ? 'Editar item' : 'Novo item'}</h2>

        <div className="form-item-grade">
          <div className="form-item-campos">
            {/* ---------- foto ---------- */}
            <span className="rotulo">Foto</span>
            <div className="foto-escolha">
              <div className={`foto-previa${foto ? '' : ' vazia'}`}>
                {foto ? <img src={enderecoFoto(foto)} alt="" style={item?.posicaoFoto && foto === item.foto ? { objectPosition: item.posicaoFoto } : undefined} /> : <span>{ICONE[categoria]}</span>}
                {enviandoFoto && <span className="foto-carregando">Enviando…</span>}
              </div>
              <div className="foto-botoes">
                <button type="button" className="btn btn-primary btn-sm" disabled={enviandoFoto} onClick={() => arquivo.current?.click()}>
                  📷 {foto ? 'Trocar foto' : 'Escolher foto'}
                </button>
                {foto && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setFoto('')}>Remover</button>}
                <input ref={arquivo} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => escolherFoto(e.target.files)} />
                <small>Do celular ou do computador. A foto é reduzida antes de enviar.</small>
              </div>
            </div>
            <div className="foto-link">
              <input className="campo" placeholder="…ou cole o link de uma imagem (https://...)" value={link} onChange={(e) => setLink(e.target.value)} />
              <button type="button" className="btn btn-ghost btn-sm" disabled={!link.trim()} onClick={usarLink}>Usar</button>
            </div>

            {/* ---------- dados ---------- */}
            <div className="form-linha">
              <label>
                <span className="rotulo">Categoria</span>
                <select className="campo" value={categoria} onChange={(e) => setCategoria(e.target.value as CategoriaCardapio)}>
                  {Object.entries(NOMES_CATEGORIA).map(([slug, n]) => <option key={slug} value={slug}>{n}</option>)}
                </select>
              </label>
              <label>
                <span className="rotulo">Preço (R$)</span>
                <input className="campo" inputMode="decimal" placeholder="0,00" value={preco} onChange={(e) => setPreco(e.target.value.replace(/[^\d,.]/g, ''))} />
              </label>
            </div>

            <label>
              <span className="rotulo">Nome <small>{nome.length}/60</small></span>
              <input className="campo" maxLength={60} placeholder="Ex.: Macaco Duplo" value={nome} onChange={(e) => setNome(e.target.value)} />
            </label>

            <label>
              <span className="rotulo">Descrição <small>{desc.length}/200</small></span>
              <textarea className="campo" rows={3} maxLength={200} placeholder="Ingredientes, tamanho, sabores…" value={desc} onChange={(e) => setDesc(e.target.value)} />
            </label>

            <label>
              <span className="rotulo">Etiqueta <small>(opcional, ex.: Novo, Mais pedido)</small></span>
              <input className="campo" maxLength={24} value={tag} onChange={(e) => setTag(e.target.value)} />
            </label>

            {/* ---------- chaves ---------- */}
            <div className="chaves">
              <label className={`chave${!podeDestacar || !ativo ? ' bloqueada' : ''}`}>
                <input type="checkbox" checked={destaque && ativo} disabled={!podeDestacar || !ativo} onChange={(e) => setDestaque(e.target.checked)} />
                <span>
                  ⭐ Destaque
                  <small>
                    {!ativo ? 'Item pausado não fica em destaque' : podeDestacar ? `Aparece no topo do cardápio e na página inicial (${destaquesUsados + (destaque ? 1 : 0)}/${MAX_DESTAQUES})` : `Já existem ${MAX_DESTAQUES} destaques`}
                  </small>
                </span>
              </label>
              <label className="chave">
                <input type="checkbox" checked={ativo} onChange={(e) => setAtivo(e.target.checked)} />
                <span>
                  ✅ Disponível
                  <small>{ativo ? 'O cliente vê e pode pedir' : 'Pausado: some do cardápio (ex.: acabou hoje)'}</small>
                </span>
              </label>
            </div>
          </div>

          {/* ---------- prévia ---------- */}
          <aside className="form-item-previa" aria-label="Prévia">
            <span className="rotulo">Como o cliente vê</span>
            <div className={`previa-cartao${ativo ? '' : ' pausado'}`}>
              <div className="previa-foto">
                {foto ? <img src={enderecoFoto(foto)} alt="" /> : <span>{ICONE[categoria]}</span>}
                {destaque && ativo && <span className="previa-estrela">⭐ Destaque</span>}
              </div>
              <div className="previa-texto">
                <b>{nome || 'Nome do item'} {tag && <span className="tag">{tag}</span>}</b>
                <p>{desc || 'A descrição aparece aqui.'}</p>
                <span className="previa-preco">{brl(valor)}</span>
              </div>
            </div>
            {!ativo && <p className="previa-aviso">Pausado: não aparece para o cliente.</p>}
          </aside>
        </div>

        {erro && <p className="login-erro" role="alert">{erro}</p>}

        <div className="modal-acoes">
          {item && onApagar && (
            confirmarApagar ? (
              <button type="button" className="btn btn-perigo" disabled={salvando} onClick={apagar}>Confirmar exclusão</button>
            ) : (
              <button type="button" className="btn btn-perigo-borda" disabled={salvando} onClick={() => setConfirmarApagar(true)} title="Para tirar só por hoje, use “Disponível”">🗑️ Excluir</button>
            )
          )}
          <button type="button" className="btn btn-ghost" onClick={onFechar}>Cancelar</button>
          <button type="submit" className="btn btn-primary" disabled={salvando || enviandoFoto}>{salvando ? 'Salvando…' : 'Salvar'}</button>
        </div>
      </form>
    </div>
  )
}
