import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Topo } from '../components/Topo'
import { usePagina } from '../../ui'
import { NaoEncontrada, abrirComanda, entrarNaComanda, guardarComanda, lerComanda, verComanda, verMesa } from '../comanda'
import type { MesaAberta, MinhaComanda } from '../comanda'

// /mesa/12?c=<código>: aberta pelo QR Code colado na mesa.
// O cliente entra numa comanda da mesa ou abre a dele, e depois pede pelo cardápio.
export default function MesaPage() {
  const { numero: param } = useParams()
  const [busca] = useSearchParams()
  const navigate = useNavigate()
  const numero = Number(param)
  const codigo = busca.get('c') || ''
  usePagina(`Mesa ${numero} · Macaco Grelhado`, 'Peça pela mesa no Macaco Grelhado.')

  const [mesa, setMesa] = useState<MesaAberta | null>(null)
  const [erro, setErro] = useState('')
  const [invalida, setInvalida] = useState(false)
  const [atual, setAtual] = useState<MinhaComanda | null>(null)
  const [nome, setNome] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [escolhida, setEscolhida] = useState<number | null>(null) // comanda esperando o PIN
  const [pin, setPin] = useState('')

  useEffect(() => {
    let ativo = true
    const carregar = async () => {
      if (!Number.isInteger(numero) || !/^[a-f0-9]{16}$/.test(codigo)) return setInvalida(true)
      // Já está numa comanda desta mesa neste celular? Oferece continuar.
      const salva = lerComanda()
      if (salva && salva.mesa === numero) {
        try {
          const c = await verComanda(salva)
          if (ativo && c.status !== 'fechada') setAtual(salva)
        } catch {
          guardarComanda(null)
        }
      }
      try {
        const m = await verMesa(numero, codigo)
        if (ativo) setMesa(m)
      } catch (e) {
        if (!ativo) return
        if (e instanceof NaoEncontrada) setInvalida(true)
        else setErro((e as Error).message)
      }
    }
    carregar()
    return () => {
      ativo = false
    }
  }, [numero, codigo])

  const entrarCom = (c: { id: number; chave: string; nome: string; mesa: number }) => {
    guardarComanda({ id: c.id, chave: c.chave, nome: c.nome, mesa: c.mesa, codigo })
    navigate('/cardapio', { replace: true })
  }

  const abrir = async (e: FormEvent) => {
    e.preventDefault()
    if (nome.trim().length < 2) return setErro('Digite seu nome (ou o nome do grupo).')
    setOcupado(true)
    setErro('')
    try {
      entrarCom(await abrirComanda(numero, codigo, nome.trim()))
    } catch (e) {
      setErro((e as Error).message)
    } finally {
      setOcupado(false)
    }
  }

  const escolher = (id: number) => {
    setEscolhida(escolhida === id ? null : id)
    setPin('')
    setErro('')
  }

  const entrar = async (e: FormEvent, id: number) => {
    e.preventDefault()
    if (!/^\d{4}$/.test(pin)) return setErro('Digite o PIN de 4 números da comanda.')
    setOcupado(true)
    setErro('')
    try {
      entrarCom(await entrarNaComanda(numero, codigo, id, pin))
    } catch (e) {
      setPin('')
      setErro((e as Error).message)
    } finally {
      setOcupado(false)
    }
  }

  if (invalida) {
    return (
      <>
        <Topo titulo="Mesa" voltarPara="/cardapio" />
        <main className="conteudo vazio">
          <h2 className="display">QR Code inválido</h2>
          <p>Esse QR Code não abre nenhuma mesa. Chame o garçom ou escaneie o QR da sua mesa de novo.</p>
          <Link to="/cardapio" className="btn btn-ghost">Só ver o cardápio</Link>
        </main>
      </>
    )
  }

  return (
    <>
      <Topo titulo={`Mesa ${numero}`} voltarPara="/cardapio" subtitulo="Peça pelo celular, sem esperar o garçom" />
      <main className="conteudo mesa-pagina">
        <div className="mesa-selo revelar" aria-hidden="true">
          <span>Mesa</span>
          <b className="display">{numero}</b>
        </div>

        {atual && (
          <section className="bloco revelar">
            <h3>Você já está numa comanda</h3>
            <p>Comanda de <b>{atual.nome}</b>.</p>
            <div className="mesa-acoes">
              <Link to="/cardapio" className="btn btn-primary">Continuar pedindo</Link>
              <Link to="/comanda" className="btn btn-ghost">Ver minha comanda</Link>
            </div>
          </section>
        )}

        {!mesa && !erro && <p className="carregando">Abrindo a mesa…</p>}

        {mesa && !mesa.aberta && (
          <p className="erro-envio" role="alert">A loja está fechada agora. Pedidos pela mesa das 17h15 às 22h.</p>
        )}

        {mesa && mesa.aberta && (
          <>
            {mesa.comandas.length > 0 && (
              <section className="bloco revelar">
                <h3>Comandas desta mesa</h3>
                <p className="mesa-dica">Vai pedir na mesma conta de alguém? Toque no nome e digite o PIN que aparece no celular dela.</p>
                <ul className="mesa-comandas">
                  {mesa.comandas.map((c) => (
                    <li key={c.id}>
                      <button type="button" className="mesa-comanda" disabled={ocupado} aria-expanded={escolhida === c.id} onClick={() => escolher(c.id)}>
                        <span className="mesa-inicial" aria-hidden="true">{c.nome.trim()[0]?.toUpperCase()}</span>
                        <span className="mesa-nome">
                          <b>{c.nome}</b>
                          <small>{c.status === 'aguardando' ? 'Esperando o garçom liberar' : 'Comanda aberta'}</small>
                        </span>
                        <span className="mesa-entrar">Entrar</span>
                      </button>
                      {escolhida === c.id && (
                        <form className="mesa-pin" onSubmit={(e) => entrar(e, c.id)}>
                          <input
                            className="campo"
                            aria-label={`PIN da comanda de ${c.nome}`}
                            placeholder="PIN"
                            inputMode="numeric"
                            autoComplete="off"
                            maxLength={4}
                            autoFocus
                            value={pin}
                            onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
                          />
                          <button type="submit" className="btn btn-primary" disabled={ocupado || pin.length < 4}>Entrar</button>
                        </form>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <form className="bloco revelar" onSubmit={abrir}>
              <h3>{mesa.comandas.length ? 'Ou abra a sua comanda' : 'Abra sua comanda'}</h3>
              <label className="rotulo" htmlFor="nome-comanda">Seu nome (ou o nome do grupo)</label>
              <input
                id="nome-comanda"
                className="campo"
                placeholder="Ex.: Ana, Aniversário do João"
                value={nome}
                maxLength={40}
                autoComplete="given-name"
                onChange={(e) => setNome(e.target.value)}
              />
              <button type="submit" className="btn btn-primary largo mesa-abrir" disabled={ocupado}>
                {ocupado ? 'Abrindo…' : 'Abrir comanda'}
              </button>
              <p className="mesa-dica">O garçom confirma sua comanda no primeiro pedido. Depois, é só pedir.</p>
            </form>
          </>
        )}

        {erro && <p className="erro-envio" role="alert">{erro}</p>}
      </main>
    </>
  )
}
