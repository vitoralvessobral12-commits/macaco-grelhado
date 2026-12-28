import { useEffect, useState } from 'react'
import { URL_API } from '../config'
import type { ItemPedido } from './pedidos'

// Comanda da mesa: o cliente escaneia o QR Code da mesa, abre (ou entra numa) comanda
// e pede pelo cardápio. A comanda fica guardada só neste celular (número + chave secreta).

export type StatusComanda = 'aguardando' | 'aberta' | 'fechada'
export type PedidoMesa = { id: number; criadoEm: number; itens: ItemPedido[]; total: number; etapa: number; cancelado?: boolean; por?: string; mesa?: number }
// Quanto cada pessoa da comanda pediu
export type Consumo = { nome: string; itens: number; total: number }
export type Comanda = { id: number; nome: string; mesa: number; status: StatusComanda; pin?: string; pedidos: PedidoMesa[]; consumo: Consumo[]; total: number }
export type MesaAberta = { numero: number; aberta: boolean }
export type SituacaoEntrada = 'pendente' | 'aceita' | 'recusada' | 'fechada'
export type PedidoEntrada = { id: number; nome: string; mesa: number }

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

// Pedido de entrada esperando resposta: guardado para continuar esperando se a página recarregar
const CHAVE_ENTRADA = 'mg_entrada'

export function lerEntrada(): MinhaComanda | null {
  try {
    const e = JSON.parse(localStorage.getItem(CHAVE_ENTRADA) || 'null')
    return e && e.id && e.chave ? e : null
  } catch {
    return null
  }
}

export function guardarEntrada(e: MinhaComanda | null) {
  try {
    if (e) localStorage.setItem(CHAVE_ENTRADA, JSON.stringify(e))
    else localStorage.removeItem(CHAVE_ENTRADA)
  } catch {
    /* navegação anônima: vale só enquanto a página estiver aberta */
  }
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

// Pede para entrar na comanda dona do PIN, que pode ser de outra mesa
export const pedirEntrada = (numero: number, codigo: string, nome: string, pin: string) =>
  chamar<{ id: number; chave: string; nome: string; mesa: number }>(`/mesas/${numero}/entrar`, { method: 'POST', body: JSON.stringify({ codigo, nome, pin }) })

export const verEntrada = (e: MinhaComanda) => chamar<{ situacao: SituacaoEntrada }>(`/comandas/${e.id}/entrada?chave=${e.chave}`)

// Para quem abriu a comanda: quem está esperando para entrar, e a resposta
export const verEntradas = (c: MinhaComanda) => chamar<{ dono: boolean; entradas: PedidoEntrada[] }>(`/comandas/${c.id}/entradas?chave=${c.chave}`)

export const responderEntrada = (c: MinhaComanda, id: number, acao: 'aceitar' | 'recusar') =>
  chamar<{ ok: true }>(`/comandas/${c.id}/entradas/${id}`, { method: 'PATCH', body: JSON.stringify({ chave: c.chave, acao }) })

export const verComanda = (c: MinhaComanda) => chamar<Comanda>(`/comandas/${c.id}?chave=${c.chave}`)

export const pedirNaComanda = (c: MinhaComanda, itens: { itemId: string; qtd: number; obs: string }[]) =>
  chamar<Comanda>(`/comandas/${c.id}/pedidos`, { method: 'POST', body: JSON.stringify({ chave: c.chave, itens }) })

export const ETAPA_MESA = ['Anotado', 'Na grelha', 'Servido']
