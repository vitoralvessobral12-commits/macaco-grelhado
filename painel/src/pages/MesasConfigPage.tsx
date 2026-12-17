import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { SessaoExpirada, criarMesas, desativarMesa, linkDaMesa, listarMesasCadastro, sair, trocarCodigoMesa } from '../api'
import type { MesaCadastro } from '../api'
import { ModalConfirmar } from '../components/ModalConfirmar'
import { qrSvg } from '../qr'

type Pergunta = { tipo: 'codigo' | 'desativar'; mesa: MesaCadastro } | null

// "/dashboard/mesas": o gerente cadastra as mesas e imprime os QR Codes para colar nelas.
export default function MesasConfigPage() {
  const navigate = useNavigate()
  const [mesas, setMesas] = useState<MesaCadastro[] | null>(null)
  const [de, setDe] = useState('1')
  const [ate, setAte] = useState('20')
  const [erro, setErro] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [pergunta, setPergunta] = useState<Pergunta>(null)

  const tratar = useCallback(
    (e: unknown) => {
      if (e instanceof SessaoExpirada) {
        sair('dashboard')
        navigate('/dashboard/login', { replace: true })
      } else setErro((e as Error).message)
    },
    [navigate],
  )

  useEffect(() => {
    listarMesasCadastro().then(setMesas).catch(tratar)
  }, [tratar])

  const criar = async (e: FormEvent) => {
    e.preventDefault()
    setOcupado(true)
    setErro(null)
    try {
      setMesas(await criarMesas(Number(de), Number(ate)))
    } catch (e) {
      tratar(e)
    } finally {
      setOcupado(false)
    }
  }

  const responder = async () => {
    if (!pergunta) return
    setOcupado(true)
    setErro(null)
    try {
      const m = pergunta.tipo === 'codigo' ? await trocarCodigoMesa(pergunta.mesa.numero) : await desativarMesa(pergunta.mesa.numero)
      setMesas((lista) => lista?.map((x) => (x.numero === m.numero ? m : x)) ?? null)
    } catch (e) {
      tratar(e)
    } finally {
      setOcupado(false)
      setPergunta(null)
    }
  }

  const ativas = mesas?.filter((m) => m.ativa) ?? []

  return (
    <div className="painel">
      <header className="painel-topo nao-imprimir">
        <div className="painel-marca">
          <img src="/logo.png" alt="" />
          <div>
            <h1 className="display">Mesas e QR Codes</h1>
            <span className="conta-logada">{ativas.length} mesas ativas</span>
          </div>
        </div>
        <div className="painel-botoes">
          <Link to="/dashboard" className="btn btn-ghost btn-sm">← Dashboard</Link>
          {ativas.length > 0 && (
            <button type="button" className="btn btn-primary btn-sm" onClick={() => window.print()}>Imprimir QR Codes</button>
          )}
        </div>
      </header>

      <form className="mesas-criar nao-imprimir" onSubmit={criar}>
        <p>Crie as mesas pelo número. Cada uma ganha um QR Code próprio: o cliente escaneia e já pede pela mesa certa.</p>
        <label>
          Da mesa
          <input className="campo" type="number" min={1} max={999} value={de} onChange={(e) => setDe(e.target.value)} />
        </label>
        <label>
          até a
          <input className="campo" type="number" min={1} max={999} value={ate} onChange={(e) => setAte(e.target.value)} />
        </label>
        <button type="submit" className="btn btn-primary" disabled={ocupado}>Criar mesas</button>
      </form>

      {erro && <p className="aviso-erro nao-imprimir" role="alert" onClick={() => setErro(null)}>{erro}</p>}

      {mesas === null ? (
        <p className="carregando">Carregando mesas…</p>
      ) : mesas.length === 0 ? (
        <p className="carregando">Nenhuma mesa ainda. Crie acima (ex.: da 1 até a 20).</p>
      ) : (
        <main className="qr-grade">
          {mesas.map((m) => (
            <figure key={m.numero} className={`qr-cartao ${m.ativa ? '' : 'inativa nao-imprimir'}`}>
              <figcaption>
                <span>Mesa</span>
                <b className="display">{m.numero}</b>
              </figcaption>
              {m.ativa ? (
                <div className="qr-img" role="img" aria-label={`QR Code da mesa ${m.numero}`} dangerouslySetInnerHTML={{ __html: qrSvg(linkDaMesa(m)) }} />
              ) : (
                <p className="qr-inativa">Desativada</p>
              )}
              <p className="qr-instrucao">Aponte a câmera e peça pelo celular</p>
              {/* Só na tela: para onde o QR leva (conferir antes de imprimir) */}
              {m.ativa && (
                <a className="qr-link nao-imprimir" href={linkDaMesa(m)} target="_blank" rel="noreferrer">
                  {linkDaMesa(m).replace(/^https?:\/\//, '')}
                </a>
              )}
              <div className="qr-acoes nao-imprimir">
                {m.ativa ? (
                  <>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPergunta({ tipo: 'codigo', mesa: m })}>Trocar QR</button>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPergunta({ tipo: 'desativar', mesa: m })}>Desativar</button>
                  </>
                ) : (
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setDe(String(m.numero)); setAte(String(m.numero)) }}>Reativar</button>
                )}
              </div>
            </figure>
          ))}
        </main>
      )}

      {pergunta && (
        <ModalConfirmar
          titulo={pergunta.tipo === 'codigo' ? `Trocar o QR da mesa ${pergunta.mesa.numero}?` : `Desativar a mesa ${pergunta.mesa.numero}?`}
          rotulo={pergunta.tipo === 'codigo' ? 'Trocar QR Code' : 'Desativar mesa'}
          perigo
          ocupado={ocupado}
          onConfirmar={responder}
          onCancelar={() => setPergunta(null)}
        >
          <p>
            {pergunta.tipo === 'codigo'
              ? 'O QR Code colado na mesa para de funcionar. Imprima o novo e troque na mesa.'
              : 'O QR Code dessa mesa para de funcionar. Dá para reativar depois.'}
          </p>
        </ModalConfirmar>
      )}
    </div>
  )
}
