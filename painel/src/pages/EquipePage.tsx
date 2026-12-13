import { useCallback, useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { SessaoExpirada, alterarUsuario, brl, criarUsuario, lerConta, listarRegistros, listarUsuarios } from '../api'
import type { Conta, Registro, Usuario } from '../api'
import { ModalSenha } from '../components/ModalSenha'
import '../equipe.css'

// "/dashboard/equipe" (só gerente): contas da equipe e histórico de alterações.

const PAPEL: Record<Conta['papel'], string> = { gerente: '👑 Gerente', atendente: '🧑‍🍳 Atendente' }

// Senha aleatória fácil de ditar: 10 caracteres sem letras parecidas (l/1, O/0)
function gerarSenha() {
  const letras = 'abcdefghjkmnpqrstuvwxyz'
  const numeros = '23456789'
  const sorteio = crypto.getRandomValues(new Uint32Array(10))
  const s = [...sorteio].map((n, i) => (i % 3 === 2 ? numeros[n % numeros.length] : letras[n % letras.length])).join('')
  return s
}

const quandoFoi = (ms: number | null) => {
  if (!ms) return 'nunca entrou'
  const min = Math.floor((Date.now() - ms) / 60000)
  if (min < 1) return 'agora'
  if (min < 60) return `há ${min} min`
  if (min < 1440) return `há ${Math.floor(min / 60)} h`
  return new Date(ms).toLocaleDateString('pt-BR')
}

const valor = (v: unknown) => (typeof v === 'number' ? brl(v) : v === true ? 'sim' : v === false ? 'não' : v == null || v === '' ? '—' : String(v))

const NOMES_CAMPO: Record<string, string> = { preco: 'preço', desc: 'descrição', foto: 'foto', nome: 'nome', categoria: 'categoria', tag: 'etiqueta', destaque: 'destaque', ativo: 'disponível', papel: 'papel', senha: 'senha' }

// Texto legível de cada registro, ex.: "editou King Kong — preço: R$ 36,90 → R$ 38,90"
function descrever(r: Registro) {
  const d = (r.detalhes ?? {}) as Record<string, unknown>
  const mudancas = Object.entries(d)
    .filter(([campo, v]) => Array.isArray(v) && campo !== 'etapa')
    .map(([campo, v]) => {
      const [a, b] = v as [unknown, unknown]
      if (campo === 'foto') return 'trocou a foto'
      if (campo === 'ativo' && r.acao.startsWith('usuario.')) return b ? 'reativada' : 'desativada'
      if (campo === 'ativo') return b ? 'voltou a ficar disponível' : 'pausado'
      if (campo === 'destaque') return b ? 'entrou nos destaques' : 'saiu dos destaques'
      return `${NOMES_CAMPO[campo] ?? campo}: ${valor(a)} → ${valor(b)}`
    })
  const ETAPAS = ['', 'aceito', 'saiu / pronto', 'entregue / retirado']
  switch (r.acao) {
    case 'login': return { icone: '🔓', texto: `entrou no ${r.alvo === 'dashboard' ? 'dashboard' : 'painel'}` }
    case 'login.falhou': return { icone: '⛔', texto: `tentou entrar como ${r.alvo} com senha errada`, alerta: true }
    case 'conta.trocar_senha': return { icone: '🔑', texto: 'trocou a própria senha' }
    case 'item.criar': return { icone: '➕', texto: `adicionou ${r.alvo} ao cardápio (${valor(d.preco)})` }
    case 'item.editar': return { icone: '✏️', texto: `editou ${r.alvo}${mudancas.length ? ' — ' + mudancas.join(' · ') : ''}` }
    case 'item.excluir': return { icone: '🗑️', texto: `excluiu ${r.alvo} do cardápio`, alerta: true }
    case 'pedido.aceitar': return { icone: '✅', texto: `aceitou o ${r.alvo}` }
    case 'pedido.recusar': return { icone: '❌', texto: `recusou o ${r.alvo} (${valor(d.motivo)})` }
    case 'pedido.avancar': return { icone: '➡️', texto: `${r.alvo}: ${ETAPAS[(d.etapa as number[])?.[1] ?? 0] ?? 'avançou'}` }
    case 'usuario.criar': return { icone: '👤', texto: `criou a conta de ${valor(d.nome)} (${r.alvo}) como ${valor(d.papel)}` }
    case 'usuario.alterar': return { icone: '👤', texto: `alterou a conta ${r.alvo}${mudancas.length ? ' — ' + mudancas.join(' · ') : ''}${d.senha ? ' · senha trocada' : ''}`, alerta: d.ativo !== undefined }
    case 'lgpd.exclusao': return { icone: '🔒', texto: `pediu para apagar os dados pessoais (${r.alvo}${typeof d.pedidos === 'number' ? `, ${d.pedidos} pedido(s)` : ''})` }
    default: return { icone: '•', texto: `${r.acao} ${r.alvo}` }
  }
}

const FILTROS = [
  { id: 'tudo', nome: 'Tudo', prefixo: '' },
  { id: 'cardapio', nome: '🍔 Cardápio', prefixo: 'item.' },
  { id: 'pedidos', nome: '🧾 Pedidos', prefixo: 'pedido.' },
  { id: 'equipe', nome: '👥 Equipe', prefixo: 'usuario.' },
  { id: 'acessos', nome: '🔓 Acessos', prefixo: 'login' },
  { id: 'privacidade', nome: '🔒 Privacidade', prefixo: 'lgpd.' },
] as const

export default function EquipePage() {
  const navigate = useNavigate()
  const eu = lerConta('dashboard')
  const [usuarios, setUsuarios] = useState<Usuario[] | null>(null)
  const [registros, setRegistros] = useState<Registro[]>([])
  const [filtro, setFiltro] = useState<(typeof FILTROS)[number]['id']>('tudo')
  const [novo, setNovo] = useState({ nome: '', email: '', senha: '', papel: 'atendente' as Conta['papel'] })
  const [senhaCriada, setSenhaCriada] = useState<{ email: string; senha: string } | null>(null)
  const [trocandoSenha, setTrocandoSenha] = useState<Usuario | null>(null)
  const [senhaNova, setSenhaNova] = useState('')
  const [minhaSenha, setMinhaSenha] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [tentativasErradas, setTentativasErradas] = useState(0)

  const tratarErro = useCallback(
    (e: unknown) => {
      if (e instanceof SessaoExpirada) return navigate('/dashboard/login', { replace: true })
      setErro((e as Error).message)
    },
    [navigate],
  )

  // Busca contas e histórico; conta também as tentativas de login erradas das últimas 24 h
  const buscar = useCallback(
    () =>
      Promise.all([listarUsuarios(), listarRegistros()])
        .then(([u, r]) => {
          setUsuarios(u)
          setRegistros(r)
          const umDiaAtras = Date.now() - 86_400_000
          setTentativasErradas(r.filter((x) => x.acao === 'login.falhou' && x.quando > umDiaAtras).length)
        })
        .catch(tratarErro),
    [tratarErro],
  )
  const carregar = buscar

  useEffect(() => {
    buscar()
  }, [buscar])

  useEffect(() => {
    if (!aviso) return
    const t = setTimeout(() => setAviso(null), 3000)
    return () => clearTimeout(t)
  }, [aviso])

  const registrosVisiveis = useMemo(() => {
    const f = FILTROS.find((x) => x.id === filtro)!
    return registros.filter((r) => !f.prefixo || r.acao.startsWith(f.prefixo))
  }, [registros, filtro])


  const criar = async (e: FormEvent) => {
    e.preventDefault()
    setErro(null)
    setOcupado(true)
    try {
      const conta = await criarUsuario({ ...novo, nome: novo.nome.trim(), email: novo.email.trim() })
      setSenhaCriada({ email: conta.email, senha: novo.senha })
      setNovo({ nome: '', email: '', senha: '', papel: 'atendente' })
      await carregar()
    } catch (err) {
      tratarErro(err)
    } finally {
      setOcupado(false)
    }
  }

  const alterar = async (u: Usuario, dados: Parameters<typeof alterarUsuario>[1], mensagem: string) => {
    setErro(null)
    setOcupado(true)
    try {
      await alterarUsuario(u.id, dados)
      setAviso(mensagem)
      await carregar()
      return true
    } catch (err) {
      tratarErro(err)
      return false
    } finally {
      setOcupado(false)
    }
  }

  const salvarSenhaNova = async (e: FormEvent) => {
    e.preventDefault()
    if (!trocandoSenha) return
    if (await alterar(trocandoSenha, { senha: senhaNova }, `Senha de ${trocandoSenha.nome} trocada`)) {
      setSenhaCriada({ email: trocandoSenha.email, senha: senhaNova })
      setTrocandoSenha(null)
      setSenhaNova('')
    }
  }

  return (
    <div className="painel equipe">
      <header className="painel-topo">
        <div className="painel-marca">
          <img src="/logo.png" alt="" />
          <div>
            <h1 className="display">Equipe</h1>
            <span className="dash-sub">Contas de acesso e histórico de alterações{eu ? ` · ${eu.nome}` : ''}</span>
          </div>
        </div>
        <div className="painel-botoes">
          <Link to="/dashboard" className="btn btn-ghost btn-sm">← Dashboard</Link>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setMinhaSenha(true)}>🔑 Minha senha</button>
        </div>
      </header>

      <main className="equipe-conteudo">
        {erro && <p className="aviso-erro" role="alert" onClick={() => setErro(null)}>⚠️ {erro}</p>}
        {tentativasErradas >= 5 && (
          <p className="aviso-seguranca" role="status">🛡️ {tentativasErradas} tentativas de login com senha errada nas últimas 24 h. Veja em “Acessos” no histórico.</p>
        )}

        <div className="equipe-grade">
          {/* ---------- contas ---------- */}
          <section className="equipe-cartao">
            <h2>👥 Contas</h2>
            {usuarios === null ? (
              <p className="carregando">Carregando…</p>
            ) : (
              <ul className="lista-contas">
                {usuarios.map((u) => (
                  <li key={u.id} className={u.ativo ? '' : 'inativa'}>
                    <div className="conta-info">
                      <b>{u.nome} {u.id === eu?.id && <span className="voce">você</span>}</b>
                      <span>{u.email}</span>
                      <small>{u.ativo ? `Último acesso: ${quandoFoi(u.ultimoAcesso)}` : 'Desativada'}</small>
                    </div>
                    <div className="conta-acoes">
                      <select
                        className="campo"
                        value={u.papel}
                        disabled={ocupado || u.id === eu?.id || !u.ativo}
                        onChange={(e) => alterar(u, { papel: e.target.value as Conta['papel'] }, `${u.nome} agora é ${e.target.value}`)}
                        aria-label={`Papel de ${u.nome}`}
                      >
                        <option value="atendente">{PAPEL.atendente}</option>
                        <option value="gerente">{PAPEL.gerente}</option>
                      </select>
                      <button type="button" className="btn btn-ghost btn-sm" disabled={ocupado || !u.ativo} onClick={() => { setTrocandoSenha(u); setSenhaNova(gerarSenha()) }}>🔑 Nova senha</button>
                      {u.id !== eu?.id && (
                        u.ativo ? (
                          <button type="button" className="btn btn-perigo-borda btn-sm" disabled={ocupado} onClick={() => alterar(u, { ativo: false }, `${u.nome} desativado(a). O login foi encerrado.`)}>Desativar</button>
                        ) : (
                          <button type="button" className="btn btn-sucesso btn-sm" disabled={ocupado} onClick={() => alterar(u, { ativo: true }, `${u.nome} reativado(a)`)}>Reativar</button>
                        )
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}

            <form className="nova-conta" onSubmit={criar}>
              <h3>➕ Nova conta</h3>
              <div className="nova-conta-campos">
                <input className="campo" placeholder="Nome" value={novo.nome} onChange={(e) => setNovo({ ...novo, nome: e.target.value })} required />
                <input className="campo" type="email" placeholder="E-mail" value={novo.email} onChange={(e) => setNovo({ ...novo, email: e.target.value })} required />
                <div className="senha-gerada">
                  <input className="campo" placeholder="Senha (mín. 8, letras e números)" value={novo.senha} onChange={(e) => setNovo({ ...novo, senha: e.target.value })} required minLength={8} />
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setNovo({ ...novo, senha: gerarSenha() })}>🎲 Gerar</button>
                </div>
                <select className="campo" value={novo.papel} onChange={(e) => setNovo({ ...novo, papel: e.target.value as Conta['papel'] })}>
                  <option value="atendente">{PAPEL.atendente} (pedidos e cardápio)</option>
                  <option value="gerente">{PAPEL.gerente} (tudo, inclusive financeiro)</option>
                </select>
              </div>
              <button type="submit" className="btn btn-primary" disabled={ocupado}>Criar conta</button>
            </form>
          </section>

          {/* ---------- histórico ---------- */}
          <section className="equipe-cartao">
            <h2>🕓 Histórico de alterações</h2>
            <div className="dash-filtros" role="group" aria-label="Filtrar histórico">
              {FILTROS.map((f) => (
                <button type="button" key={f.id} className={`chip${filtro === f.id ? ' on' : ''}`} onClick={() => setFiltro(f.id)}>{f.nome}</button>
              ))}
            </div>
            {registrosVisiveis.length === 0 ? (
              <p className="grafico-vazio">Nada registrado ainda.</p>
            ) : (
              <ol className="historico">
                {registrosVisiveis.map((r) => {
                  const d = descrever(r)
                  return (
                    <li key={r.id} className={d.alerta ? 'alerta' : ''}>
                      <span className="hist-icone" aria-hidden="true">{d.icone}</span>
                      <div>
                        <p><b>{r.quem === 'desconhecido' ? 'Alguém' : r.quem}</b> {d.texto}</p>
                        <time dateTime={new Date(r.quando).toISOString()}>
                          {new Date(r.quando).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                        </time>
                      </div>
                    </li>
                  )
                })}
              </ol>
            )}
          </section>
        </div>
      </main>

      {aviso && <p className="editor-toast" role="status">{aviso}</p>}

      {/* Senha criada: mostra uma vez só, para o gerente passar à pessoa */}
      {senhaCriada && (
        <div className="modal-fundo" onClick={() => setSenhaCriada(null)}>
          <div className="modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <h2 className="display">Senha pronta</h2>
            <p>Passe para a pessoa pessoalmente ou pelo WhatsApp. Ela pode trocar depois em “Minha senha”. Esta senha <b>não aparece de novo</b>.</p>
            <div className="senha-mostrada">
              <span>{senhaCriada.email}</span>
              <code>{senhaCriada.senha}</code>
            </div>
            <div className="modal-acoes">
              <button type="button" className="btn btn-ghost" onClick={() => navigator.clipboard?.writeText(senhaCriada.senha).then(() => setAviso('Senha copiada'))}>📋 Copiar</button>
              <button type="button" className="btn btn-primary" onClick={() => setSenhaCriada(null)}>Pronto</button>
            </div>
          </div>
        </div>
      )}

      {trocandoSenha && (
        <div className="modal-fundo" onClick={() => setTrocandoSenha(null)}>
          <form className="modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()} onSubmit={salvarSenhaNova}>
            <h2 className="display">Nova senha</h2>
            <p>Para {trocandoSenha.nome}. O login atual dessa pessoa será encerrado.</p>
            <div className="senha-gerada">
              <input className="campo" value={senhaNova} onChange={(e) => setSenhaNova(e.target.value)} minLength={8} required aria-label="Senha nova" />
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSenhaNova(gerarSenha())}>🎲 Gerar</button>
            </div>
            <div className="modal-acoes">
              <button type="button" className="btn btn-ghost" onClick={() => setTrocandoSenha(null)}>Cancelar</button>
              <button type="submit" className="btn btn-primary" disabled={ocupado}>Salvar senha</button>
            </div>
          </form>
        </div>
      )}

      {minhaSenha && <ModalSenha acesso="dashboard" onFechar={() => setMinhaSenha(false)} onTrocada={() => { setMinhaSenha(false); setAviso('Senha trocada. Os outros aparelhos foram desconectados.'); carregar() }} />}
    </div>
  )
}
