import { useEffect, useState } from 'react'
import { URL_API } from '../config'
import { DESTAQUES } from './cardapio'
import type { Item } from './cardapio'

// Destaques escolhidos pela loja no painel (até 5), vindos da API.
// Começa com os destaques fixos, que continuam valendo se a API estiver fora do ar.
export function useDestaques() {
  const [destaques, setDestaques] = useState<Item[]>(DESTAQUES)

  useEffect(() => {
    const controle = new AbortController()
    fetch(`${URL_API}/cardapio`, { signal: controle.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then(({ itens }: { itens: (Item & { destaque: boolean })[] }) => {
        const lista = itens.filter((i) => i.destaque)
        if (lista.length) setDestaques(lista)
      })
      .catch(() => {
        /* sem API: mantém os destaques fixos */
      })
    return () => controle.abort()
  }, [])

  return destaques
}
