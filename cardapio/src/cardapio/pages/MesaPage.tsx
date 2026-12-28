import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Topo } from '../components/Topo'
import { usePagina } from '../../ui'
import { NaoEncontrada, abrirComanda, guardarComanda, guardarEntrada, lerComanda, lerEntrada, pedirEntrada, verComanda, verEntrada, verMesa } from '../comanda'
import type { MesaAberta, MinhaComanda } from '../comanda'

// /mesa/12?c=<código>: aberta pelo QR Code colado na mesa.
// O cliente abre a comanda dele ou pede para entrar na de alguém com o PIN, e depois pede pelo cardápio.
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
  const [pin, setPin] = useState('')
  const [nomeConvidado, setNomeConvidado] = useState('')
  const [espera, setEspera] = useState(lerEntrada) // pedido de entrada esperando resposta

  useEffect(() => {
    let ativo = true
    const carregar = async () => {
      if (!Number.isInteger(numero) || !/^[a-f0-9]{16}$/.test(codigo)) return setInvalida(true)
      // Já está numa comanda neste celular (desta mesa ou de outra)? Oferece continuar.
      const salva = lerComanda()
      if (salva) {
        try {
          const c = await verComanda(salva)
          if (c.status === 'fechada') guardarComanda(null)
          else if (ativo) setAtual(salva)
        } catch (e) {
          if (e instanceof NaoEncontrada) guardarComanda(null)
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

  // Esperando quem abriu a comanda responder
  useEffect(() => {
    if (!espera) return
    let ativo = true
    const encerrar = (aviso: string) => {
      guardarEntrada(null)
      setEspera(null)
      setErro(aviso)
    }
    const consultar = async () => {
      try {
        const { situacao } = await verEntrada(espera)
        if (!ativo || situacao === 'pendente') return
        if (situacao === 'aceita') {
          guardarEntrada(null)
          guardarComanda(espera)
          navigate('/cardapio', { replace: true })
        } else {
          encerrar(situacao === 'fechada' ? 'Essa comanda já foi fechada.' : `${espera.nome} não aceitou sua entrada.`)
        }
      } catch (e) {
        if (ativo && e instanceof NaoEncontrada) encerrar('Esse pedido não vale mais. Digite o PIN de novo.')
      }
    }
    consultar()
    const t = setInterval(consultar, 4000)
    return () => {
      ativo = false
      clearInterval(t)
    }
  }, [espera, navigate])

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

  const pedirParaEntrar = async (e: FormEvent) => {
    e.preventDefault()
    if (nomeConvidado.trim().length < 2) return setErro('Digite seu nome.')
    if (!/^\d{4}$/.test(pin)) return setErro('Digite o PIN de 4 números da comanda.')
    setOcupado(true)
    setErro('')
    try {
      const entrada = { ...(await pedirEntrada(numero, codigo, nomeConvidado.trim(), pin)), codigo }
      guardarEntrada(entrada)
      setEspera(entrada)
    } catch (e) {
      setErro((e as Error).message)
    } finally {
      setPin('')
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
            <p>Comanda de <b>{atual.nome}</b>, mesa {atual.mesa}. Para trocar, saia dela em “Ver minha comanda”.</p>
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

        {espera && !atual && (
          <section className="bloco revelar" role="status">
            <h3>Esperando {espera.nome} aceitar</h3>
            <p>O pedido apareceu no celular de quem abriu a comanda. Assim que aceitar, o cardápio abre aqui.</p>
            <div className="mesa-acoes">
              <button type="button" className="btn btn-ghost" onClick={() => { guardarEntrada(null); setEspera(null) }}>Desistir</button>
            </div>
          </section>
        )}

        {mesa && mesa.aberta && !atual && !espera && (
          <>
            <form className="bloco revelar" onSubmit={abrir}>
              <h3>Abra sua comanda</h3>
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

            <form className="bloco revelar" onSubmit={pedirParaEntrar}>
              <h3>Ou entre na comanda de alguém</h3>
              <p className="mesa-dica">Peça o PIN para quem abriu a comanda. Vale também para comanda de outra mesa.</p>
              <label className="rotulo" htmlFor="nome-convidado">Seu nome</label>
              <input
                id="nome-convidado"
                className="campo"
                placeholder="Ex.: Pedro"
                value={nomeConvidado}
                maxLength={40}
                autoComplete="given-name"
                onChange={(e) => setNomeConvidado(e.target.value)}
              />
              <label className="rotulo" htmlFor="pin-comanda">PIN da comanda</label>
              <div className="mesa-pin">
                <input
                  id="pin-comanda"
                  className="campo"
                  placeholder="0000"
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={4}
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
                />
                <button type="submit" className="btn btn-primary" disabled={ocupado || pin.length < 4}>Pedir para entrar</button>
              </div>
            </form>
          </>
        )}

        {erro && <p className="erro-envio" role="alert">{erro}</p>}
      </main>
    </>
  )
}
