const express = require('express')
const crypto = require('crypto')
const { Op } = require('sequelize')
const router = express.Router()
const sequelize = require('./../database')
const { Mesa, Comanda, PedidoMesa, ItemCardapio } = require('./../models')
const { autenticarLoja, autenticarGerente, autenticarEquipe } = require('./../middlewares/autenticar')
const { validar } = require('./../middlewares/validar')
const { limiteComandas, limitePin, limitePedidosMesa } = require('./../middlewares/limites')
const {
    paramsMesa, paramsComanda, paramsMesaComanda, queryMesa, queryComanda, abrirComanda, entrarComanda,
    pedidoNaMesa, acaoComanda, acaoPedidoMesa, novasMesas
} = require('./../esquemas')
const { iguais, novaChave, pinDaChave } = require('./../seguranca')
const { ErroApi, tratar } = require('./../tratar')
const { registrar } = require('./../contas')
const { lojaAberta } = require('./../horario')

// Comanda pelo celular: o cliente escaneia o QR Code da mesa, abre (ou entra numa) comanda
// com o nome dele e pede pelo cardápio. O garçom libera a comanda e fecha a conta no painel.

const centavos = (v) => Math.round(v * 100) / 100
const novoCodigo = () => crypto.randomBytes(8).toString('hex')
const LOJA_FECHADA = 'A loja está fechada agora. Pedidos das 17h15 às 22h (fechado às quartas).'
const EM_ABERTO = { [Op.ne]: 'fechada' }

// Mesa pelo número + código do QR. Mesma resposta para "não existe" e "código errado".
async function mesaDoQr(numero, codigo) {
    const mesa = await Mesa.findOne({ where: { numero } })
    if (!mesa || !mesa.ativa || !iguais(mesa.codigo, codigo)) throw new ErroApi(404, 'Mesa não encontrada. Escaneie o QR Code da mesa de novo.')
    return mesa
}

// Comanda pela chave secreta do celular
async function comandaDaChave(id, chave) {
    const comanda = await Comanda.findByPk(id, { include: [{ model: Mesa, as: 'mesa' }] })
    if (!comanda || !iguais(comanda.chave, chave)) throw new ErroApi(404, 'Comanda não encontrada')
    return comanda
}

// Conferem o código do QR e a chave ANTES dos limites de uso (ver limites.js)
const conferirMesa = tratar(async (req, res, next) => {
    req.mesa = await mesaDoQr(req.validado.params.numero, req.validado.body.codigo)
    next()
})
const conferirComandaDaMesa = tratar(async (req, res, next) => {
    req.comanda = await Comanda.findOne({ where: { id: req.validado.params.id, mesaId: req.mesa.id, status: EM_ABERTO } })
    if (!req.comanda) throw new ErroApi(404, 'Essa comanda já foi fechada. Abra uma nova.')
    next()
})
const conferirChave = tratar(async (req, res, next) => {
    req.comanda = await comandaDaChave(req.validado.params.id, req.validado.body.chave)
    next()
})

const totalDe = (pedidos) => centavos(pedidos.filter((p) => !p.cancelado).reduce((s, p) => s + Number(p.total), 0))

const pedidoParaApi = (p) => ({
    id: p.id,
    criadoEm: new Date(p.createdAt).getTime(),
    itens: p.itens,
    total: Number(p.total),
    etapa: p.etapa,
    ...(p.cancelado && { cancelado: true })
})

// O que o celular do cliente vê (sem a chave)
async function comandaParaCliente(comanda) {
    const pedidos = await PedidoMesa.findAll({ where: { comandaId: comanda.id }, order: [['createdAt', 'ASC']] })
    return {
        id: comanda.id,
        nome: comanda.nome,
        mesa: comanda.mesa.numero,
        status: comanda.status,
        pin: pinDaChave(comanda.chave),
        pedidos: pedidos.map(pedidoParaApi),
        total: totalDe(pedidos)
    }
}

// ---------- cliente (site do cardápio) ----------

// Comandas em aberto da mesa, para o cliente entrar numa ou abrir outra
router.get('/mesas/:numero', validar({ params: paramsMesa, query: queryMesa }), tratar(async (req, res) => {
    const mesa = await mesaDoQr(req.validado.params.numero, req.validado.query.codigo)
    const comandas = await Comanda.findAll({ where: { mesaId: mesa.id, status: EM_ABERTO }, order: [['createdAt', 'ASC']] })
    res.json({
        numero: mesa.numero,
        aberta: lojaAberta(),
        comandas: comandas.map((c) => ({ id: c.id, nome: c.nome, status: c.status }))
    })
}))

// Abre uma comanda nova na mesa. Fica "aguardando" até o garçom liberar.
router.post('/mesas/:numero/comandas', validar({ params: paramsMesa, body: abrirComanda }), conferirMesa, limiteComandas, tratar(async (req, res) => {
    const { nome } = req.validado.body
    const mesa = req.mesa
    if (!lojaAberta()) return res.status(409).json({ error: LOJA_FECHADA })
    const abertas = await Comanda.count({ where: { mesaId: mesa.id, status: EM_ABERTO } })
    if (abertas >= 12) return res.status(409).json({ error: 'Esta mesa já tem muitas comandas abertas. Chame o garçom.' })
    const comanda = await Comanda.create({ mesaId: mesa.id, nome, chave: novaChave() })
    comanda.mesa = mesa
    res.status(201).json({ chave: comanda.chave, ...(await comandaParaCliente(comanda)) })
}))

// Entra numa comanda que já existe na mesa (ex.: amigos pedindo na mesma conta).
// Pede o PIN: uma foto antiga do QR Code não basta para pedir na conta dos outros.
router.post('/mesas/:numero/comandas/:id/entrar', validar({ params: paramsMesaComanda, body: entrarComanda }), conferirMesa, conferirComandaDaMesa, limitePin, tratar(async (req, res) => {
    const { comanda, mesa } = req
    if (!iguais(pinDaChave(comanda.chave), req.validado.body.pin)) {
        return res.status(403).json({ error: 'PIN errado. Peça o número para quem abriu a comanda.' })
    }
    comanda.mesa = mesa
    res.json({ chave: comanda.chave, ...(await comandaParaCliente(comanda)) })
}))

// O cliente acompanha a comanda (o que já pediu, o que está na grelha e o total)
router.get('/comandas/:id', validar({ params: paramsComanda, query: queryComanda }), tratar(async (req, res) => {
    const comanda = await comandaDaChave(req.validado.params.id, req.validado.query.chave)
    res.json(await comandaParaCliente(comanda))
}))

// O cliente envia itens para a comanda. Nome e preço vêm do cardápio do banco.
router.post('/comandas/:id/pedidos', validar({ params: paramsComanda, body: pedidoNaMesa }), conferirChave, limitePedidosMesa, tratar(async (req, res) => {
    const { comanda } = req
    if (comanda.status === 'fechada') return res.status(409).json({ error: 'Essa comanda já foi fechada. Abra uma nova pelo QR Code da mesa.' })
    if (!lojaAberta()) return res.status(409).json({ error: LOJA_FECHADA })

    const pedidos = req.validado.body.itens
    const doCardapio = new Map((await ItemCardapio.findAll({ where: { id: [...new Set(pedidos.map((i) => i.itemId))] } })).map((i) => [i.id, i]))
    const itens = []
    for (const i of pedidos) {
        const item = doCardapio.get(i.itemId)
        if (!item || !item.ativo) return res.status(409).json({ error: 'Um item do seu pedido não está disponível agora. Tire do carrinho e tente de novo.' })
        itens.push({ itemId: item.id, nome: item.nome, preco: Number(item.preco), qtd: i.qtd, obs: i.obs })
    }

    await PedidoMesa.create({ comandaId: comanda.id, itens, total: centavos(itens.reduce((s, i) => s + i.preco * i.qtd, 0)) })
    res.status(201).json(await comandaParaCliente(comanda))
}))

// ---------- painel (garçom e cozinha) ----------

// Mesas com comandas em aberto, cada uma com os pedidos e o total.
// O gerente também vê pelo dashboard (só leitura: liberar e fechar é pelo painel).
router.get('/painel/mesas', autenticarEquipe, tratar(async (req, res) => {
    const comandas = await Comanda.findAll({
        where: { status: EM_ABERTO },
        include: [{ model: Mesa, as: 'mesa' }, { model: PedidoMesa, as: 'pedidos' }],
        order: [['createdAt', 'ASC'], [{ model: PedidoMesa, as: 'pedidos' }, 'createdAt', 'ASC']]
    })
    const porMesa = new Map()
    for (const c of comandas) {
        if (!porMesa.has(c.mesa.numero)) porMesa.set(c.mesa.numero, { numero: c.mesa.numero, comandas: [] })
        porMesa.get(c.mesa.numero).comandas.push({
            id: c.id,
            nome: c.nome,
            status: c.status,
            pin: pinDaChave(c.chave),
            criadaEm: new Date(c.createdAt).getTime(),
            pedidos: c.pedidos.map(pedidoParaApi),
            total: totalDe(c.pedidos)
        })
    }
    res.json([...porMesa.values()].sort((a, b) => a.numero - b.numero))
}))

// Liberar (os pedidos vão para a cozinha) ou fechar a conta de uma comanda
router.patch('/painel/comandas/:id', autenticarLoja, validar({ params: paramsComanda, body: acaoComanda }), tratar(async (req, res) => {
    const { acao } = req.validado.body
    const comanda = await Comanda.findByPk(req.validado.params.id, { include: [{ model: Mesa, as: 'mesa' }] })
    if (!comanda) return res.status(404).json({ error: 'Comanda não encontrada' })
    const esperado = acao === 'liberar' ? 'aguardando' : EM_ABERTO
    const alteracoes = acao === 'liberar' ? { status: 'aberta' } : { status: 'fechada', fechadaEm: new Date() }
    // Só muda se ainda estiver como esperado: dois garçons clicando juntos não fecham duas vezes
    const [alterados] = await Comanda.update(alteracoes, { where: { id: comanda.id, status: esperado } })
    if (!alterados) return res.status(409).json({ error: 'Essa comanda já foi atualizada por outra pessoa' })
    const total = totalDe(await PedidoMesa.findAll({ where: { comandaId: comanda.id } }))
    await registrar(req, `comanda.${acao}`, `Mesa ${comanda.mesa.numero} · ${comanda.nome}`, acao === 'fechar' ? { total } : null)
    res.json({ ok: true, total })
}))

// Fechar a mesa toda (todas as comandas em aberto dela)
router.post('/painel/mesas/:numero/fechar', autenticarLoja, validar({ params: paramsMesa }), tratar(async (req, res) => {
    const mesa = await Mesa.findOne({ where: { numero: req.validado.params.numero } })
    if (!mesa) return res.status(404).json({ error: 'Mesa não encontrada' })
    const total = await sequelize.transaction(async (transaction) => {
        const comandas = await Comanda.findAll({
            where: { mesaId: mesa.id, status: EM_ABERTO },
            include: [{ model: PedidoMesa, as: 'pedidos' }],
            transaction,
            lock: transaction.LOCK.UPDATE
        })
        if (!comandas.length) throw new ErroApi(409, 'Essa mesa não tem comandas abertas')
        await Comanda.update({ status: 'fechada', fechadaEm: new Date() }, { where: { id: comandas.map((c) => c.id) }, transaction })
        return centavos(comandas.reduce((s, c) => s + totalDe(c.pedidos), 0))
    })
    await registrar(req, 'mesa.fechar', `Mesa ${mesa.numero}`, { total })
    res.json({ ok: true, total })
}))

// Pedido da comanda: avançar (anotado, na grelha, servido) ou cancelar (pedido errado)
router.patch('/painel/pedidos-mesa/:id', autenticarLoja, validar({ params: paramsComanda, body: acaoPedidoMesa }), tratar(async (req, res) => {
    const { acao } = req.validado.body
    const pedido = await PedidoMesa.findByPk(req.validado.params.id, { include: [{ model: Comanda, as: 'comanda', include: [{ model: Mesa, as: 'mesa' }] }] })
    if (!pedido || pedido.comanda.status === 'fechada') return res.status(404).json({ error: 'Pedido não encontrado' })
    if (pedido.cancelado) return res.status(409).json({ error: 'Esse pedido já foi cancelado' })
    if (acao === 'avancar' && pedido.comanda.status === 'aguardando') return res.status(409).json({ error: 'Libere a comanda primeiro' })
    if (acao === 'avancar' && pedido.etapa >= 2) return res.status(409).json({ error: 'Esse pedido já foi servido' })

    const alteracoes = acao === 'avancar' ? { etapa: pedido.etapa + 1 } : { cancelado: true }
    const [alterados] = await PedidoMesa.update(alteracoes, { where: { id: pedido.id, etapa: pedido.etapa, cancelado: false } })
    if (!alterados) return res.status(409).json({ error: 'Esse pedido já foi atualizado por outra pessoa' })
    if (acao === 'cancelar') {
        await registrar(req, 'pedidoMesa.cancelar', `Mesa ${pedido.comanda.mesa.numero} · ${pedido.comanda.nome}`, { total: Number(pedido.total) })
    }
    res.json({ ok: true })
}))

// ---------- dashboard (gerente cadastra as mesas e imprime os QR Codes) ----------

const mesaParaGerente = (m) => ({ numero: m.numero, codigo: m.codigo, ativa: m.ativa })

router.get('/dashboard/mesas', autenticarGerente, tratar(async (req, res) => {
    const mesas = await Mesa.findAll({ order: [['numero', 'ASC']] })
    res.json(mesas.map(mesaParaGerente))
}))

// Cria (ou reativa) as mesas de "de" até "ate"
router.post('/dashboard/mesas', autenticarGerente, validar({ body: novasMesas }), tratar(async (req, res) => {
    const { de, ate } = req.validado.body
    const numeros = Array.from({ length: ate - de + 1 }, (_, i) => de + i)
    const existentes = await Mesa.findAll({ where: { numero: numeros } })
    const jaTem = new Set(existentes.map((m) => m.numero))
    await Mesa.update({ ativa: true }, { where: { numero: numeros, ativa: false } })
    await Mesa.bulkCreate(numeros.filter((n) => !jaTem.has(n)).map((numero) => ({ numero, codigo: novoCodigo() })))
    await registrar(req, 'mesas.criar', `Mesas ${de} a ${ate}`)
    const mesas = await Mesa.findAll({ order: [['numero', 'ASC']] })
    res.status(201).json(mesas.map(mesaParaGerente))
}))

// Troca o código do QR (o QR antigo para de funcionar; imprima o novo)
router.post('/dashboard/mesas/:numero/codigo', autenticarGerente, validar({ params: paramsMesa }), tratar(async (req, res) => {
    const mesa = await Mesa.findOne({ where: { numero: req.validado.params.numero } })
    if (!mesa) return res.status(404).json({ error: 'Mesa não encontrada' })
    await mesa.update({ codigo: novoCodigo() })
    await registrar(req, 'mesa.novoCodigo', `Mesa ${mesa.numero}`)
    res.json(mesaParaGerente(mesa))
}))

// Desativa a mesa (o QR para de funcionar). Só sem comandas abertas.
router.delete('/dashboard/mesas/:numero', autenticarGerente, validar({ params: paramsMesa }), tratar(async (req, res) => {
    const mesa = await Mesa.findOne({ where: { numero: req.validado.params.numero } })
    if (!mesa) return res.status(404).json({ error: 'Mesa não encontrada' })
    if (await Comanda.count({ where: { mesaId: mesa.id, status: EM_ABERTO } })) {
        return res.status(409).json({ error: 'Essa mesa tem comandas abertas. Feche a conta antes.' })
    }
    await mesa.update({ ativa: false })
    await registrar(req, 'mesa.desativar', `Mesa ${mesa.numero}`)
    res.json(mesaParaGerente(mesa))
}))

module.exports = router
