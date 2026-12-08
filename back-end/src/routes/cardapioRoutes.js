const express = require('express')
const router = express.Router()
const { rateLimit } = require('express-rate-limit')
const { lerCardapio, alterarCardapio, salvarFoto } = require('./../armazenamentoCardapio')
const { autenticarEquipe } = require('./../middlewares/autenticar')
const { validar } = require('./../middlewares/validar')
const { paramsItem, itemCardapio, MAX_DESTAQUES } = require('./../esquemas')

// Cardápio: o cliente lê; atendente e gerente editam pelo painel.

class ErroCardapio extends Error {
    constructor(status, mensagem) {
        super(mensagem)
        this.status = status
    }
}

const PREFIXO = { burgers: 'b', combos: 'c', acompanhamentos: 'a', bebidas: 'd' }

// Próximo código livre da categoria (b8, b9...), no mesmo formato dos pedidos
function novoIdItem(itens, categoria) {
    const prefixo = PREFIXO[categoria]
    const usados = new Set(itens.map((i) => i.id))
    for (let n = 1; n < 100; n++) if (!usados.has(`${prefixo}${n}`)) return `${prefixo}${n}`
    throw new ErroCardapio(409, 'Essa categoria já tem itens demais')
}

function conferirDestaques(itens) {
    const total = itens.filter((i) => i.destaque && i.ativo).length
    if (total > MAX_DESTAQUES) {
        throw new ErroCardapio(409, `Já existem ${MAX_DESTAQUES} destaques. Tire a estrela de outro item antes.`)
    }
}

// Responde os erros esperados (destaques, item sumido) e deixa os outros para o tratamento geral
const tratar = (fn) => async (req, res, next) => {
    try {
        await fn(req, res)
    } catch (error) {
        if (error instanceof ErroCardapio) return res.status(error.status).json({ error: error.message })
        next(error)
    }
}

// ---------- público (site do cardápio e landing) ----------
router.get('/cardapio', tratar(async (req, res) => {
    const { categorias, itens } = await lerCardapio()
    // Pausados não aparecem para o cliente
    res.set('Cache-Control', 'no-store').json({ categorias, itens: itens.filter((i) => i.ativo) })
}))

// ---------- equipe (painel e dashboard) ----------
router.get('/painel/cardapio', autenticarEquipe, tratar(async (req, res) => {
    res.json(await lerCardapio())
}))

router.post('/painel/cardapio/itens', autenticarEquipe, validar({ body: itemCardapio }), tratar(async (req, res) => {
    const item = await alterarCardapio((c) => {
        const novo = { id: novoIdItem(c.itens, req.validado.body.categoria), ...req.validado.body }
        c.itens.push(novo)
        conferirDestaques(c.itens)
        return novo
    })
    res.status(201).json(item)
}))

router.put('/painel/cardapio/itens/:id', autenticarEquipe, validar({ params: paramsItem, body: itemCardapio }), tratar(async (req, res) => {
    const item = await alterarCardapio((c) => {
        const i = c.itens.findIndex((x) => x.id === req.validado.params.id)
        if (i === -1) throw new ErroCardapio(404, 'Item não encontrado')
        // A categoria faz parte do código (b1, c2...): mudar de categoria não troca o código
        c.itens[i] = { id: c.itens[i].id, ...req.validado.body }
        conferirDestaques(c.itens)
        return c.itens[i]
    })
    res.json(item)
}))

router.delete('/painel/cardapio/itens/:id', autenticarEquipe, validar({ params: paramsItem }), tratar(async (req, res) => {
    await alterarCardapio((c) => {
        const antes = c.itens.length
        c.itens = c.itens.filter((x) => x.id !== req.validado.params.id)
        if (c.itens.length === antes) throw new ErroCardapio(404, 'Item não encontrado')
    })
    res.status(204).end()
}))

// ---------- envio de foto ----------
// O painel já reduz a foto antes de enviar (~200 kb); aceita até 3 MB por segurança.
const limiteFotos = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'Muitas fotos enviadas. Espere alguns minutos.' }
})

// Confere o tipo REAL pelos primeiros bytes do arquivo (não confia no nome nem no cabeçalho)
function tipoReal(dados) {
    if (dados.length < 12) return null
    if (dados[0] === 0xff && dados[1] === 0xd8 && dados[2] === 0xff) return 'image/jpeg'
    if (dados.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png'
    if (dados.toString('ascii', 0, 4) === 'RIFF' && dados.toString('ascii', 8, 12) === 'WEBP') return 'image/webp'
    return null
}

router.post(
    '/painel/cardapio/foto',
    autenticarEquipe,
    limiteFotos,
    express.raw({ type: ['image/jpeg', 'image/png', 'image/webp'], limit: '3mb' }),
    tratar(async (req, res) => {
        if (!Buffer.isBuffer(req.body) || !req.body.length) throw new ErroCardapio(400, 'Envie uma foto JPG, PNG ou WEBP')
        const tipo = tipoReal(req.body)
        if (!tipo) throw new ErroCardapio(400, 'O arquivo não é uma foto JPG, PNG ou WEBP')
        const url = await salvarFoto(req.body, tipo, `${req.protocol}://${req.get('host')}`)
        res.status(201).json({ url })
    })
)

module.exports = router
