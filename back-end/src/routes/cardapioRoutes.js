const express = require('express')
const router = express.Router()
const { rateLimit } = require('express-rate-limit')
const { LimiteNoBanco } = require('./../middlewares/limiteNoBanco')
const sequelize = require('./../database')
const { ItemCardapio } = require('./../models')
const { autenticarEquipe } = require('./../middlewares/autenticar')
const { validar } = require('./../middlewares/validar')
const { paramsItem, itemCardapio, MAX_DESTAQUES } = require('./../esquemas')
const { tipoReal, salvarFoto } = require('./../fotos')
const { ErroApi, tratar } = require('./../tratar')
const { registrar, diferencas } = require('./../contas')
const { CATEGORIAS } = require('./../categorias')

// Cardápio: o cliente lê; atendente e gerente editam pelo painel.

const PREFIXO = { burgers: 'b', combos: 'c', acompanhamentos: 'a', bebidas: 'd' }

const ORDEM = [['ordem', 'ASC'], ['createdAt', 'ASC']]

// Campos do formulário (validados) → colunas da tabela
const paraColunas = ({ desc, tag, foto, posicaoFoto, ...resto }) => ({
    ...resto,
    descricao: desc,
    tag: tag || null,
    foto: foto || null,
    posicaoFoto: posicaoFoto || null
})

// Próximo código livre da categoria (b8, b9...)
async function novoIdItem(categoria, transaction) {
    const prefixo = PREFIXO[categoria]
    const usados = new Set((await ItemCardapio.findAll({ attributes: ['id'], transaction })).map((i) => i.id))
    for (let n = 1; n < 100; n++) if (!usados.has(`${prefixo}${n}`)) return `${prefixo}${n}`
    throw new ErroApi(409, 'Essa categoria já tem itens demais')
}

async function conferirDestaques(transaction) {
    const total = await ItemCardapio.count({ where: { destaque: true, ativo: true }, transaction })
    if (total > MAX_DESTAQUES) {
        throw new ErroApi(409, `Já existem ${MAX_DESTAQUES} destaques. Tire a estrela de outro item antes.`)
    }
}

// ---------- público (site do cardápio e landing) ----------
router.get('/cardapio', tratar(async (req, res) => {
    // Pausados não aparecem para o cliente
    const itens = await ItemCardapio.findAll({ where: { ativo: true }, order: ORDEM })
    res.set('Cache-Control', 'no-store').json({ categorias: CATEGORIAS, itens: itens.map((i) => i.paraApi()) })
}))

// ---------- equipe (painel e dashboard) ----------
router.get('/painel/cardapio', autenticarEquipe, tratar(async (req, res) => {
    const itens = await ItemCardapio.findAll({ order: ORDEM })
    res.json({ categorias: CATEGORIAS, itens: itens.map((i) => i.paraApi()) })
}))

// Criar e editar rodam numa transação: se passar de 5 destaques, nada é gravado
router.post('/painel/cardapio/itens', autenticarEquipe, validar({ body: itemCardapio }), tratar(async (req, res) => {
    const item = await sequelize.transaction(async (transaction) => {
        const dados = paraColunas(req.validado.body)
        const ordem = (await ItemCardapio.max('ordem', { where: { categoria: dados.categoria }, transaction })) ?? 0
        const novo = await ItemCardapio.create({ ...dados, id: await novoIdItem(dados.categoria, transaction), ordem: ordem + 1 }, { transaction })
        await conferirDestaques(transaction)
        return novo
    })
    await registrar(req, 'item.criar', item.nome, { preco: item.preco, categoria: item.categoria })
    res.status(201).json(item.paraApi())
}))

const CAMPOS_REGISTRADOS = ['nome', 'desc', 'preco', 'categoria', 'tag', 'foto', 'destaque', 'ativo']

router.put('/painel/cardapio/itens/:id', autenticarEquipe, validar({ params: paramsItem, body: itemCardapio }), tratar(async (req, res) => {
    let antes
    const item = await sequelize.transaction(async (transaction) => {
        const atual = await ItemCardapio.findByPk(req.validado.params.id, { transaction })
        if (!atual) throw new ErroApi(404, 'Item não encontrado')
        antes = atual.paraApi()
        // Mudar de categoria não troca o código (b1, c2...)
        await atual.update(paraColunas(req.validado.body), { transaction })
        await conferirDestaques(transaction)
        return atual
    })
    const mudou = diferencas(antes, item.paraApi(), CAMPOS_REGISTRADOS)
    if (mudou) await registrar(req, 'item.editar', item.nome, mudou)
    res.json(item.paraApi())
}))

router.delete('/painel/cardapio/itens/:id', autenticarEquipe, validar({ params: paramsItem }), tratar(async (req, res) => {
    const item = await ItemCardapio.findByPk(req.validado.params.id)
    if (!item) throw new ErroApi(404, 'Item não encontrado')
    await item.destroy()
    await registrar(req, 'item.excluir', item.nome, { preco: item.preco })
    res.status(204).end()
}))

// ---------- envio de foto ----------
// O painel já reduz a foto antes de enviar (~200 kb); aceita até 3 MB por segurança.
const limiteFotos = rateLimit({
    store: new LimiteNoBanco('fotos'),
    passOnStoreError: true,
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'Muitas fotos enviadas. Espere alguns minutos.' }
})

router.post(
    '/painel/cardapio/foto',
    autenticarEquipe,
    limiteFotos,
    express.raw({ type: ['image/jpeg', 'image/png', 'image/webp'], limit: '3mb' }),
    tratar(async (req, res) => {
        const tipo = tipoReal(req.body)
        if (!tipo) throw new ErroApi(400, 'O arquivo não é uma foto JPG, PNG ou WEBP')
        const url = await salvarFoto(req.body, tipo, `${req.protocol}://${req.get('host')}`)
        res.status(201).json({ url })
    })
)

module.exports = router
