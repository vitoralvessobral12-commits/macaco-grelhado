import { useEffect, useState } from 'react'
import { URL_API } from '../config'
import type { ItemPedido } from './pedidos'

// Comanda da mesa: o cliente escaneia o QR Code da mesa, abre (ou entra numa) comanda
// e pede pelo cardápio. A comanda fica guardada só neste celular (número + chave secreta).

export type StatusComanda = 'aguardando' | 'aberta' | 'fechada'
export type PedidoMesa = { id: number; criadoEm: number; itens: ItemPedido[]; total: number; etapa: number; cancelado?: boolean }
export type Comanda = { id: number; nome: string; mesa: number; status: StatusComanda; pin: string; pedidos: PedidoMesa[]; total: number }
export type MesaAberta = { numero: number; aberta: boolean; comandas: { id: number; nome: string; status: StatusComanda }[] }

// O que fica no celular
export type MinhaComanda = { id: number; chave: string; nome: string; mesa: number; codigo: string }

const CHAVE_STORAGE = 'mg_comanda'
const EVENTO = 'mg:comanda'

export function lerComanda(): MinhaComanda | null {
  try {
    const c = JSON.parse(localStorage.getItem(CHAVE_STORAGE) || 'null')
    return c && c.id && c.chave ? c : null
  } catch {
    return null
  }
}

export function guardarComanda(c: MinhaComanda | null) {
  try {
    if (c) localStorage.setItem(CHAVE_STORAGE, JSON.stringify(c))
    else localStorage.removeItem(CHAVE_STORAGE)
  } catch {
    /* navegação anônima: vale só enquanto a página estiver aberta */
  }
  window.dispatchEvent(new Event(EVENTO))
}

// Comanda ativa neste celular (atualiza quando entra ou sai de uma comanda)
export function useMinhaComanda() {
  const [comanda, setComanda] = useState(lerComanda)
  useEffect(() => {
    const atualizar = () => setComanda(lerComanda())
    window.addEventListener(EVENTO, atualizar)
    window.addEventListener('storage', atualizar)
    return () => {
      window.removeEventListener(EVENTO, atualizar)
      window.removeEventListener('storage', atualizar)
    }
  }, [])
  return comanda
}

export class NaoEncontrada extends Error {}

async function chamar<T>(caminho: string, opcoes?: RequestInit): Promise<T> {
  let resposta: Response
  try {
    resposta = await fetch(`${URL_API}${caminho}`, { ...opcoes, headers: { 'Content-Type': 'application/json' } })
  } catch {
    throw new Error('Sem internet agora. Confira o Wi-Fi e tente de novo.')
  }
  const corpo = await resposta.json().catch(() => ({}))
  if (resposta.status === 404) throw new NaoEncontrada(corpo.error || 'Não encontrada')
  if (!resposta.ok) throw new Error(corpo.error || 'Algo deu errado. Tente de novo.')
  return corpo as T
}

export const verMesa = (numero: number, codigo: string) =>
  chamar<MesaAberta>(`/mesas/${numero}?codigo=${encodeURIComponent(codigo)}`)

export const abrirComanda = (numero: number, codigo: string, nome: string) =>
  chamar<Comanda & { chave: string }>(`/mesas/${numero}/comandas`, { method: 'POST', body: JSON.stringify({ codigo, nome }) })

export const entrarNaComanda = (numero: number, codigo: string, id: number, pin: string) =>
  chamar<Comanda & { chave: string }>(`/mesas/${numero}/comandas/${id}/entrar`, { method: 'POST', body: JSON.stringify({ codigo, pin }) })

export const verComanda = (c: MinhaComanda) => chamar<Comanda>(`/comandas/${c.id}?chave=${c.chave}`)

export const pedirNaComanda = (c: MinhaComanda, itens: { itemId: string; qtd: number; obs: string }[]) =>
  chamar<Comanda>(`/comandas/${c.id}/pedidos`, { method: 'POST', body: JSON.stringify({ chave: c.chave, itens }) })

export const ETAPA_MESA = ['Anotado', 'Na grelha', 'Servido']
