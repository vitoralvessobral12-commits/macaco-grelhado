const { z } = require('zod')

// Formato aceito em cada rota (validação de entrada com Zod).
// Tudo que não estiver aqui é descartado; textos têm tamanho máximo.

const texto = (max, msg) => z.string({ error: msg }).trim().max(max, msg)

// ---------- parâmetros e query ----------
const paramsPedido = z.object({
    id: z.string().regex(/^\d{1,9}$/, 'Pedido não encontrado').transform(Number)
})

// Chave secreta do pedido: só quem fez o pedido tem (vai no link de acompanhamento)
const queryAcompanhar = z.object({
    chave: z.string({ error: 'Pedido não encontrado' }).regex(/^[a-f0-9]{32}$/, 'Pedido não encontrado')
})

const DIA_MS = 86_400_000
const queryPeriodo = z
    .object({
        de: z.coerce.number({ error: 'Período inválido' }).int().nonnegative(),
        ate: z.coerce.number({ error: 'Período inválido' }).int().nonnegative()
    })
    .refine((q) => q.de <= q.ate, 'Período inválido')
    .refine((q) => q.ate - q.de <= 400 * DIA_MS, 'Escolha um período de até 400 dias')

// ---------- corpos ----------
const login = z.object({
    usuario: z.string({ error: 'Informe o e-mail' }).trim().toLowerCase().max(100, 'E-mail inválido'),
    senha: z.string({ error: 'Informe a senha' }).min(1, 'Informe a senha').max(100, 'Senha inválida')
})

// ---------- contas da equipe ----------
// Senhas que aparecem no topo das listas de vazamentos (inclui as de teste da prévia)
const SENHAS_FRACAS = new Set([
    '12345678', '123456789', '1234567890', '87654321', '11111111', '00000000', 'senha123', 'senha1234',
    'password', 'password1', 'qwerty123', 'abc12345', 'macaco123', 'macacogrelhado', 'gerente123', 'atendente1'
])

const senhaForte = z
    .string({ error: 'Informe a senha' })
    .min(8, 'A senha precisa ter pelo menos 8 caracteres')
    .max(72, 'Senha muito longa (até 72 caracteres)')
    .refine((s) => /[a-zA-Z]/.test(s) && /\d/.test(s), 'Use letras e números na senha')
    .refine((s) => !SENHAS_FRACAS.has(s.toLowerCase()), 'Essa senha é muito comum. Escolha outra.')

const email = z.string({ error: 'Informe o e-mail' }).trim().toLowerCase().max(100, 'E-mail muito longo').email('E-mail inválido')
const nomePessoa = texto(60, 'Nome muito longo').min(2, 'Informe o nome')

const paramsUsuario = z.object({
    id: z.string().regex(/^\d{1,9}$/, 'Conta não encontrada').transform(Number)
})

const novoUsuario = z
    .object({ nome: nomePessoa, email, senha: senhaForte, papel: z.enum(['gerente', 'atendente'], { error: 'Escolha o papel' }) })
    .refine((u) => !u.senha.toLowerCase().includes(u.email.split('@')[0]), 'A senha não pode conter o e-mail')

const alterarUsuario = z
    .object({
        nome: nomePessoa.optional(),
        papel: z.enum(['gerente', 'atendente']).optional(),
        ativo: z.boolean().optional(),
        senha: senhaForte.optional()
    })
    .refine((u) => Object.keys(u).length > 0, 'Nada para alterar')

const trocarSenha = z.object({
    atual: z.string({ error: 'Informe a senha atual' }).min(1, 'Informe a senha atual').max(100),
    nova: senhaForte
})

const queryRegistros = z.object({
    limite: z.coerce.number().int().min(1).max(500).default(150)
})

const acaoPedido = z.object({
    acao: z.enum(['aceitar', 'recusar', 'avancar'], { error: 'Ação inválida' }),
    motivo: texto(200, 'Motivo muito longo').optional()
})

const itemPedido = z.object({
    itemId: z.string().regex(/^[a-z]\d{1,2}$/, 'Item inválido'),
    nome: texto(60, 'Item inválido').min(1, 'Item inválido'),
    preco: z.number({ error: 'Preço inválido' }).min(0).max(1000),
    qtd: z.number({ error: 'Quantidade inválida' }).int().min(1, 'Quantidade inválida').max(50, 'Quantidade inválida'),
    obs: texto(140, 'Observação muito longa').default('')
})

const novoPedido = z
    .object({
        cliente: z.object({
            nome: texto(60, 'Nome muito longo').min(2, 'Informe nome e telefone'),
            telefone: z.string({ error: 'Informe nome e telefone' }).trim().regex(/^[\d\s()+-]{10,20}$/, 'Telefone inválido')
        }, { error: 'Informe nome e telefone' }),
        tipo: z.enum(['entrega', 'retirada'], { error: 'Escolha entrega ou retirada' }),
        bairro: texto(60, 'Bairro inválido').optional(),
        endereco: texto(120, 'Endereço muito longo').optional(),
        referencia: texto(120, 'Referência muito longa').optional(),
        pagamento: z.enum(['pix', 'credito', 'debito', 'dinheiro'], { error: 'Escolha a forma de pagamento' }),
        trocoPara: z.number().min(0).max(10000).optional(),
        itens: z.array(itemPedido, { error: 'O pedido está vazio' }).min(1, 'O pedido está vazio').max(30, 'Pedido grande demais'),
        // Ignorado: o servidor calcula o frete pelo bairro (fica aceito só para versões antigas do site)
        frete: z.number().optional()
    })
    .refine((p) => p.tipo === 'retirada' || (p.bairro && p.endereco && p.endereco.length >= 5), 'Informe bairro, rua e número')

// Consulta do frete antes de fechar o pedido (o site mostra o valor; o pedido recalcula)
const consultaFrete = z.object({
    endereco: texto(120, 'Endereço muito longo').min(3, 'Informe a rua'),
    bairro: texto(60, 'Bairro inválido').min(2, 'Informe o bairro')
})

// ---------- cardápio (editado no painel) ----------
const CATEGORIAS = ['burgers', 'combos', 'acompanhamentos', 'bebidas']
const MAX_DESTAQUES = 5

const paramsItem = z.object({
    id: z.string().regex(/^[a-z]\d{1,2}$/, 'Item não encontrado')
})

// Foto: endereço https (Vercel Blob), do próprio servidor (em desenvolvimento) ou das fotos do site (/fotos/...)
const foto = z
    .string()
    .trim()
    .max(500, 'Endereço da foto muito longo')
    .regex(/^(https?:\/\/|\/fotos\/)[^\s"'<>]+$/, 'Foto inválida')

const itemCardapio = z.object({
    categoria: z.enum(CATEGORIAS, { error: 'Escolha a categoria' }),
    nome: texto(60, 'Nome muito longo (até 60 letras)').min(2, 'Informe o nome'),
    desc: texto(200, 'Descrição muito longa (até 200 letras)').default(''),
    preco: z
        .number({ error: 'Informe o preço' })
        .min(0.5, 'Informe o preço')
        .max(1000, 'Preço muito alto')
        .transform((v) => Math.round(v * 100) / 100),
    tag: texto(24, 'Etiqueta muito longa (até 24 letras)').optional(),
    foto: foto.optional(),
    posicaoFoto: z.string().regex(/^[a-z]+( \d{1,3}%)?$/, 'Enquadramento inválido').optional(),
    destaque: z.boolean().default(false),
    ativo: z.boolean().default(true)
})

// ---------- mesas e comandas ----------
const paramsMesa = z.object({
    numero: z.string().regex(/^\d{1,3}$/, 'Mesa não encontrada').transform(Number)
})
const paramsComanda = z.object({
    id: z.string().regex(/^\d{1,9}$/, 'Comanda não encontrada').transform(Number)
})
const paramsEntrada = paramsComanda.extend({
    entradaId: z.string().regex(/^\d{1,9}$/, 'Pedido de entrada não encontrado').transform(Number)
})

// Código secreto do QR Code da mesa e chave secreta da comanda (guardada no celular)
const codigoMesa = z.string({ error: 'Mesa não encontrada' }).regex(/^[a-f0-9]{16}$/, 'Mesa não encontrada')
const chaveComanda = z.string({ error: 'Comanda não encontrada' }).regex(/^[a-f0-9]{32}$/, 'Comanda não encontrada')

const queryMesa = z.object({ codigo: codigoMesa })
const queryComanda = z.object({ chave: chaveComanda })

const abrirComanda = z.object({
    codigo: codigoMesa,
    nome: texto(40, 'Nome muito longo (até 40 letras)').min(2, 'Informe seu nome')
})
const entrarComanda = z.object({
    codigo: codigoMesa,
    nome: texto(40, 'Nome muito longo (até 40 letras)').min(2, 'Informe seu nome'),
    pin: z.string({ error: 'Digite o PIN de 4 números da comanda' }).regex(/^\d{4}$/, 'Digite o PIN de 4 números da comanda')
})

// Na mesa, o servidor busca nome e preço no cardápio: o navegador manda só o item e a quantidade
const pedidoNaMesa = z.object({
    chave: chaveComanda,
    itens: z
        .array(
            z.object({
                itemId: z.string().regex(/^[a-z]\d{1,2}$/, 'Item inválido'),
                qtd: z.number({ error: 'Quantidade inválida' }).int().min(1, 'Quantidade inválida').max(50, 'Quantidade inválida'),
                obs: texto(140, 'Observação muito longa').default('')
            }),
            { error: 'O pedido está vazio' }
        )
        .min(1, 'O pedido está vazio')
        .max(30, 'Pedido grande demais')
})

const acaoComanda = z.object({ acao: z.enum(['liberar', 'fechar'], { error: 'Ação inválida' }) })
const acaoEntrada = z.object({ acao: z.enum(['aceitar', 'recusar'], { error: 'Ação inválida' }) })
const respostaEntrada = acaoEntrada.extend({ chave: chaveComanda })
const acaoPedidoMesa = z.object({ acao: z.enum(['avancar', 'cancelar'], { error: 'Ação inválida' }) })
const novasMesas = z
    .object({
        de: z.number({ error: 'Informe as mesas' }).int().min(1, 'Mesa inválida').max(999, 'Mesa inválida'),
        ate: z.number({ error: 'Informe as mesas' }).int().min(1, 'Mesa inválida').max(999, 'Mesa inválida')
    })
    .refine((m) => m.de <= m.ate, 'A primeira mesa precisa ser menor ou igual à última')
    .refine((m) => m.ate - m.de < 200, 'Crie até 200 mesas de uma vez')

module.exports = {
    paramsPedido, queryAcompanhar, queryPeriodo, login, acaoPedido, novoPedido, consultaFrete,
    paramsItem, itemCardapio, MAX_DESTAQUES,
    paramsUsuario, novoUsuario, alterarUsuario, trocarSenha, queryRegistros,
    paramsMesa, paramsComanda, paramsEntrada, queryMesa, queryComanda, abrirComanda, entrarComanda,
    pedidoNaMesa, acaoComanda, acaoEntrada, respostaEntrada, acaoPedidoMesa, novasMesas
}
