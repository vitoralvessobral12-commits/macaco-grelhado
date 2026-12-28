import { useEffect, useState } from 'react'
import { responderEntrada, useMinhaComanda, verEntradas } from '../comanda'
import type { PedidoEntrada } from '../comanda'

const INTERVALO_MS = 6000

// Aparece em qualquer página do cardápio, só no celular que abriu a comanda,
// quando alguém digita o PIN e pede para entrar.
export function AvisoEntrada() {
  const comanda = useMinhaComanda()
  const [entradas, setEntradas] = useState<PedidoEntrada[]>([])
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState('')

  useEffect(() => {
    if (!comanda) return
    let ativo = true
    const consultar = async () => {
      if (document.hidden) return
      try {
        const r = await verEntradas(comanda)
        if (!ativo) return
        setEntradas(r.entradas)
        if (!r.dono) clearInterval(t) // convidado não aprova ninguém: não precisa consultar
      } catch {
        /* sem conexão: tenta de novo no próximo intervalo */
      }
    }
    const t = setInterval(consultar, INTERVALO_MS)
    consultar()
    document.addEventListener('visibilitychange', consultar)
    return () => {
      ativo = false
      clearInterval(t)
      document.removeEventListener('visibilitychange', consultar)
      setEntradas([])
    }
  }, [comanda])

  const entrada = entradas[0]
  if (!comanda || !entrada) return null

  const responder = async (acao: 'aceitar' | 'recusar') => {
    setOcupado(true)
    setErro('')
    try {
      await responderEntrada(comanda, entrada.id, acao)
      setEntradas((lista) => lista.filter((e) => e.id !== entrada.id))
    } catch (e) {
      setErro((e as Error).message)
    } finally {
      setOcupado(false)
    }
  }

  return (
    <section className="aviso-entrada" role="alert" key={entrada.id}>
      <span className="mesa-inicial" aria-hidden="true">{entrada.nome.trim()[0]?.toUpperCase()}</span>
      <p>
        <b>{entrada.nome}</b> quer entrar na sua comanda
        <small>Está na mesa {entrada.mesa}. O que pedir entra na sua conta.</small>
        {erro && <small className="aviso-entrada-erro">{erro}</small>}
      </p>
      <div className="aviso-entrada-acoes">
        <button type="button" className="btn btn-ghost" disabled={ocupado} onClick={() => responder('recusar')}>Recusar</button>
        <button type="button" className="btn btn-primary" disabled={ocupado} onClick={() => responder('aceitar')}>Aceitar</button>
      </div>
    </section>
  )
}
