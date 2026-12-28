// Comunicação do painel com a API + guarda do token de login.

export const URL_API = (
  import.meta.env.VITE_URL_API ||
    // Só em desenvolvimento cai no mesmo computador; em produção a variável é obrigatória
    (import.meta.env.DEV ? `${window.location.protocol}//${window.location.hostname}:4002` : '')
).replace(/\/$/, '')

export type ItemPedido = { itemId: string; nome: string; preco: number; qtd: number; obs: string }

export type Pedido = {
  id: string
  criadoEm: number
  atualizadoEm: number
  cliente: { nome: string; telefone: string }
  tipo: 'entrega' | 'retirada'
  bairro?: string
  endereco?: string
  referencia?: string
  pagamento: 'pix' | 'credito' | 'debito' | 'dinheiro' | 'cartao' // 'cartao': pedidos antigos
  trocoPara?: number
  itens: ItemPedido[]
  subtotal: number
  frete: number
  total: number
  etapa: number // 0 enviado · 1 aceito · 2 saiu/pronto · 3 entregue/retirado
  recusado?: { motivo: string }
}

export type Acao = 'aceitar' | 'recusar' | 'avancar'

// Dois acessos separados, cada um com o seu login e o seu token:
// "painel" (atendente, pedidos) e "dashboard" (gerente, faturamento).
export type Acesso = 'painel' | 'dashboard'

const CHAVE_TOKEN: Record<Acesso, string> = { painel: 'mg_painel_token', dashboard: 'mg_dashboard_token' }
const CHAVE_CONTA: Record<Acesso, string> = { painel: 'mg_painel_conta', dashboard: 'mg_dashboard_conta' }

// Quem está logado (só para mostrar o nome; quem decide o acesso é sempre o servidor)
export type Conta = { id: number; nome: string; email: string; papel: 'gerente' | 'atendente' }

export const lerConta = (acesso: Acesso = 'painel'): Conta | null => {
  try {
    return JSON.parse(localStorage.getItem(CHAVE_CONTA[acesso]) || 'null')
  } catch {
    return null
  }
}

export const lerToken = (acesso: Acesso = 'painel') => {
  try {
    return localStorage.getItem(CHAVE_TOKEN[acesso])
  } catch {
    return null
  }
}

export const sair = (acesso: Acesso = 'painel') => {
  try {
    localStorage.removeItem(CHAVE_TOKEN[acesso])
    localStorage.removeItem(CHAVE_CONTA[acesso])
  } catch {
    /* nada a limpar */
  }
}

// Erro de sessão (token ausente/expirado): quem chamou deve mandar para o login.
export class SessaoExpirada extends Error {}

async function chamar<T>(caminho: string, opcoes: RequestInit = {}, acesso: Acesso = 'painel'): Promise<T> {
  const token = lerToken(acesso)
  let resposta: Response
  try {
    resposta = await fetch(`${URL_API}${caminho}`, {
      ...opcoes,
      headers: {
        'Content-Type': 'application/json',
        ...(opcoes.headers as Record<string, string>),
        ...(token && { Authorization: `Bearer ${token}` }),
      },
    })
  } catch {
    throw new Error('Sem conexão com o servidor.')
  }
  const corpo = await resposta.json().catch(() => ({}))
  if (resposta.status === 401 && !caminho.endsWith('/login')) {
    sair(acesso)
    throw new SessaoExpirada(corpo.error)
  }
  if (!resposta.ok) throw new Error(corpo.error || 'Algo deu errado.')
  return corpo as T
}

export async function entrar(usuario: string, senha: string, acesso: Acesso = 'painel') {
  const { token, usuario: conta } = await chamar<{ token: string; usuario: Conta }>(`/${acesso}/login`, {
    method: 'POST',
    body: JSON.stringify({ usuario, senha }),
  })
  localStorage.setItem(CHAVE_TOKEN[acesso], token)
  localStorage.setItem(CHAVE_CONTA[acesso], JSON.stringify(conta))
}

// Trocar a própria senha: os outros logins da pessoa caem, e esta tela recebe um login novo
export async function trocarMinhaSenha(acesso: Acesso, atual: string, nova: string) {
  const { token } = await chamar<{ token: string }>('/conta/senha', { method: 'POST', body: JSON.stringify({ atual, nova }) }, acesso)
  localStorage.setItem(CHAVE_TOKEN[acesso], token)
}

// ---------- Equipe (só gerente, pelo dashboard) ----------
export type Usuario = Conta & { ativo: boolean; ultimoAcesso: number | null; criadoEm: number }
export type NovoUsuario = { nome: string; email: string; senha: string; papel: Conta['papel'] }
export type AlteracaoUsuario = Partial<{ nome: string; papel: Conta['papel']; ativo: boolean; senha: string }>
export type Registro = { id: number; quando: number; quem: string; acao: string; alvo: string; detalhes: Record<string, unknown> | null }

export const listarUsuarios = () => chamar<Usuario[]>('/dashboard/usuarios', {}, 'dashboard')

export const criarUsuario = (dados: NovoUsuario) =>
  chamar<Usuario>('/dashboard/usuarios', { method: 'POST', body: JSON.stringify(dados) }, 'dashboard')

export const alterarUsuario = (id: number, dados: AlteracaoUsuario) =>
  chamar<Usuario>(`/dashboard/usuarios/${id}`, { method: 'PATCH', body: JSON.stringify(dados) }, 'dashboard')

export const listarRegistros = (limite = 150) => chamar<Registro[]>(`/dashboard/registros?limite=${limite}`, {}, 'dashboard')

export const listarPedidos = () => chamar<Pedido[]>('/painel/pedidos')

export const executarAcao = (id: string, acao: Acao, motivo?: string) =>
  chamar<Pedido>(`/painel/pedidos/${id}`, { method: 'PATCH', body: JSON.stringify({ acao, motivo }) })

// Dashboard (só gerente): pedidos criados entre "de" e "ate" (em milissegundos)
export const pedidosDoPeriodo = (de: number, ate: number) =>
  chamar<Pedido[]>(`/dashboard/pedidos?de=${de}&ate=${ate}`, {}, 'dashboard')

// ---------- Cardápio (atendente e gerente editam) ----------
export type CategoriaCardapio = 'burgers' | 'combos' | 'acompanhamentos' | 'bebidas'

export type ItemCardapio = {
  id: string
  categoria: CategoriaCardapio
  nome: string
  desc: string
  preco: number
  tag?: string
  foto?: string
  posicaoFoto?: string
  destaque: boolean
  ativo: boolean
}

export type DadosItem = Omit<ItemCardapio, 'id'>

export const MAX_DESTAQUES = 5

export const listarCardapio = (acesso: Acesso) =>
  chamar<{ categorias: { slug: CategoriaCardapio; nome: string }[]; itens: ItemCardapio[] }>('/painel/cardapio', {}, acesso)

export const salvarItem = (acesso: Acesso, dados: DadosItem, id?: string) =>
  chamar<ItemCardapio>(id ? `/painel/cardapio/itens/${id}` : '/painel/cardapio/itens', {
    method: id ? 'PUT' : 'POST',
    body: JSON.stringify(dados),
  }, acesso)

export const apagarItem = (acesso: Acesso, id: string) =>
  chamar<void>(`/painel/cardapio/itens/${id}`, { method: 'DELETE' }, acesso)

export const enviarFoto = (acesso: Acesso, foto: Blob) =>
  chamar<{ url: string }>('/painel/cardapio/foto', { method: 'POST', body: foto, headers: { 'Content-Type': foto.type } }, acesso)

// Endereço do site do cardápio: as fotos iniciais ficam lá (/fotos/...), as novas já vêm com o endereço completo.
export const URL_CARDAPIO = (
  import.meta.env.VITE_URL_CARDAPIO ||
    (import.meta.env.DEV ? `${window.location.protocol}//${window.location.hostname}:5181` : '')
).replace(/\/$/, '')

export const enderecoFoto = (foto?: string) => (!foto ? '' : foto.startsWith('/') ? `${URL_CARDAPIO}${foto}` : foto)

export const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

// ---------- Mesas (comanda pelo QR Code da mesa) ----------
export type PedidoMesa = { id: number; criadoEm: number; itens: ItemPedido[]; total: number; etapa: number; cancelado?: boolean; por?: string; mesa?: number }
export type ComandaPainel = { id: number; nome: string; status: 'aguardando' | 'aberta'; pin: string; criadaEm: number; entradas: { id: number; nome: string; mesa: number }[]; pedidos: PedidoMesa[]; consumo: { nome: string; itens: number; total: number }[]; total: number }
export type MesaPainel = { numero: number; comandas: ComandaPainel[] }

export const listarMesas = (acesso: Acesso = 'painel') => chamar<MesaPainel[]>('/painel/mesas', {}, acesso)

// Resumo da mesa numa linha: o que o garçom precisa fazer primeiro
export function situacaoMesa(m: MesaPainel): { texto: string; classe: 'atencao' | 'grelha' | 'ok' } {
  const esperando = m.comandas.filter((c) => c.status === 'aguardando').length
  if (esperando) return { texto: esperando > 1 ? `${esperando} comandas para liberar` : 'Comanda para liberar', classe: 'atencao' }
  const pedidos = m.comandas.flatMap((c) => c.pedidos).filter((p) => !p.cancelado)
  const novos = pedidos.filter((p) => p.etapa === 0).length
  if (novos) return { texto: novos > 1 ? `${novos} pedidos novos` : '1 pedido novo', classe: 'atencao' }
  if (pedidos.some((p) => p.etapa === 1)) return { texto: 'Na grelha', classe: 'grelha' }
  return { texto: pedidos.length ? 'Tudo servido' : 'Sem pedidos', classe: 'ok' }
}

export const totalMesa = (m: MesaPainel) => m.comandas.reduce((s, c) => s + c.total, 0)

// Tudo o que já chegou das mesas: serve para saber quando tocar o alerta
export const chavesDasMesas = (mesas: MesaPainel[]) =>
  mesas.flatMap((m) => m.comandas.flatMap((c) => [`c${c.id}`, ...c.pedidos.map((p) => `p${p.id}`)]))

export const agirNaComanda = (id: number, acao: 'liberar' | 'fechar') =>
  chamar<{ total: number }>(`/painel/comandas/${id}`, { method: 'PATCH', body: JSON.stringify({ acao }) })

export const responderEntrada = (id: number, acao: 'aceitar' | 'recusar') =>
  chamar<{ ok: true }>(`/painel/entradas/${id}`, { method: 'PATCH', body: JSON.stringify({ acao }) })

export const fecharMesa = (numero: number) => chamar<{ total: number }>(`/painel/mesas/${numero}/fechar`, { method: 'POST' })

export const agirNoPedidoMesa = (id: number, acao: 'avancar' | 'cancelar') =>
  chamar<{ ok: true }>(`/painel/pedidos-mesa/${id}`, { method: 'PATCH', body: JSON.stringify({ acao }) })

// Cadastro das mesas e QR Codes (só gerente, pelo dashboard)
export type MesaCadastro = { numero: number; codigo: string; ativa: boolean }

export const listarMesasCadastro = () => chamar<MesaCadastro[]>('/dashboard/mesas', {}, 'dashboard')

export const criarMesas = (de: number, ate: number) =>
  chamar<MesaCadastro[]>('/dashboard/mesas', { method: 'POST', body: JSON.stringify({ de, ate }) }, 'dashboard')

export const trocarCodigoMesa = (numero: number) =>
  chamar<MesaCadastro>(`/dashboard/mesas/${numero}/codigo`, { method: 'POST' }, 'dashboard')

export const desativarMesa = (numero: number) =>
  chamar<MesaCadastro>(`/dashboard/mesas/${numero}`, { method: 'DELETE' }, 'dashboard')

// Endereço que vai no QR Code de cada mesa
export const linkDaMesa = (m: MesaCadastro) => `${URL_CARDAPIO}/mesa/${m.numero}?c=${m.codigo}`
