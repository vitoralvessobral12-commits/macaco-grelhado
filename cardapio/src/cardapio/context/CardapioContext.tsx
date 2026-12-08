import { createContext, useContext, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { CARDAPIO, DESTAQUES_INICIAIS } from '../../data/cardapio'
import type { Categoria, Item, Secao } from '../../data/cardapio'
import { URL_API } from '../../config'

// Cardápio vindo da API (editado pela loja no painel).
// Começa com o cardápio fixo do código, para a página aparecer na hora e funcionar
// mesmo se a API estiver fora do ar; quando a API responde, troca pelos dados dela.

type ItemApi = Item & { categoria: Categoria; destaque: boolean }

export type DadosCardapio = {
  secoes: Secao[]
  itens: Record<string, Item>
  categoriaDo: Record<string, Categoria>
  destaques: Item[]
}

function montar(secoes: Secao[], destaques: string[]): DadosCardapio {
  const itens: Record<string, Item> = Object.fromEntries(secoes.flatMap((s) => s.itens.map((i) => [i.id, i])))
  return {
    secoes: secoes.filter((s) => s.itens.length > 0),
    itens,
    categoriaDo: Object.fromEntries(secoes.flatMap((s) => s.itens.map((i) => [i.id, s.slug]))),
    destaques: destaques.map((id) => itens[id]).filter(Boolean),
  }
}

const INICIAL = montar(CARDAPIO, DESTAQUES_INICIAIS)

const CardapioCtx = createContext<DadosCardapio>(INICIAL)

export function CardapioProvider({ children }: { children: ReactNode }) {
  const [dados, setDados] = useState<DadosCardapio>(INICIAL)

  useEffect(() => {
    const controle = new AbortController()
    fetch(`${URL_API}/cardapio`, { signal: controle.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then(({ categorias, itens }: { categorias: { slug: Categoria; nome: string }[]; itens: ItemApi[] }) => {
        const secoes = categorias.map((c) => ({ ...c, itens: itens.filter((i) => i.categoria === c.slug) }))
        setDados(montar(secoes, itens.filter((i) => i.destaque).map((i) => i.id)))
      })
      .catch(() => {
        /* sem API: continua com o cardápio fixo */
      })
    return () => controle.abort()
  }, [])

  return <CardapioCtx.Provider value={dados}>{children}</CardapioCtx.Provider>
}

export const useCardapio = () => useContext(CardapioCtx)
