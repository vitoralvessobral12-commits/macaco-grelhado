import { useState } from 'react'
import type { FormEvent } from 'react'
import { trocarMinhaSenha } from '../api'
import type { Acesso } from '../api'

type Props = { acesso: Acesso; onFechar: () => void; onTrocada: () => void }

// Trocar a própria senha. Os logins abertos em outros aparelhos caem na hora.
export function ModalSenha({ acesso, onFechar, onTrocada }: Props) {
  const [atual, setAtual] = useState('')
  const [nova, setNova] = useState('')
  const [repetir, setRepetir] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)

  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    if (nova !== repetir) return setErro('As duas senhas novas não são iguais.')
    setErro(null)
    setSalvando(true)
    try {
      await trocarMinhaSenha(acesso, atual, nova)
      onTrocada()
    } catch (err) {
      setErro((err as Error).message)
      setSalvando(false)
    }
  }

  return (
    <div className="modal-fundo" onClick={onFechar}>
      <form className="modal modal-senha" role="dialog" aria-modal="true" aria-labelledby="titulo-senha" onClick={(e) => e.stopPropagation()} onSubmit={enviar}>
        <h2 id="titulo-senha" className="display">Minha senha</h2>
        <p>Pelo menos 8 caracteres, com letras e números. Os seus logins em outros aparelhos serão encerrados.</p>
        <label htmlFor="senha-atual">Senha atual</label>
        <input id="senha-atual" className="campo" type="password" autoComplete="current-password" value={atual} onChange={(e) => setAtual(e.target.value)} required />
        <label htmlFor="senha-nova">Senha nova</label>
        <input id="senha-nova" className="campo" type="password" autoComplete="new-password" minLength={8} value={nova} onChange={(e) => setNova(e.target.value)} required />
        <label htmlFor="senha-repetir">Repita a senha nova</label>
        <input id="senha-repetir" className="campo" type="password" autoComplete="new-password" value={repetir} onChange={(e) => setRepetir(e.target.value)} required />
        {erro && <p className="login-erro" role="alert">{erro}</p>}
        <div className="modal-acoes">
          <button type="button" className="btn btn-ghost" onClick={onFechar}>Cancelar</button>
          <button type="submit" className="btn btn-primary" disabled={salvando}>{salvando ? 'Salvando…' : 'Trocar senha'}</button>
        </div>
      </form>
    </div>
  )
}
