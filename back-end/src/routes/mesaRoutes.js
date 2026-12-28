const express = require('express')
const crypto = require('crypto')
const { Op } = require('sequelize')
const router = express.Router()
const sequelize = require('./../database')
const { Mesa, Comanda, PedidoMesa, EntradaComanda, ItemCardapio } = require('./../models')
const { autenticarLoja, autenticarGerente, autenticarEquipe } = require('./../middlewares/autenticar')
const { validar } = require('./../middlewares/validar')
const { limiteComandas, limitePin, limitePedidosMesa } = require('./../middlewares/limites')
const {
    paramsMesa, paramsComanda, paramsEntrada, queryMesa, queryComanda, abrirComanda, entrarComanda,
    pedidoNaMesa, acaoComanda, acaoEntrada, respostaEntrada, acaoPedidoMesa, novasMesas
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

// Comanda pela chave secreta do celular: a de quem abriu ou a de um convidado já aceito.
// "convidado" fica vazio quando é o celular que abriu a comanda.
async function comandaDaChave(id, chave) {
    const comanda = await Comanda.findByPk(id, { include: [{ model: Mesa, as: 'mesa' }] })
    if (comanda && !iguais(comanda.chave, chave)) {
        comanda.convidado = await EntradaComanda.findOne({ where: { comandaId: id, chave, status: 'aceita' } })
    }
    if (!comanda || (!iguais(comanda.chave, chave) && !comanda.convidado)) throw new ErroApi(404, 'Comanda não encontrada')
    return comanda
}

// Chave cujo PIN nenhuma outra comanda em aberto usa: o PIN sozinho precisa achar a comanda certa
async function chaveComPinLivre() {
    const emUso = new Set((await Comanda.findAll({ where: { status: EM_ABERTO }, attributes: ['chave'] })).map((c) => pinDaChave(c.chave)))
    let chave = novaChave()
    for (let i = 0; i < 50 && emUso.has(pinDaChave(chave)); i++) chave = novaChave()
    return chave
}

const entradaParaApi = (e) => ({ id: e.id, nome: e.nome, mesa: e.mesa })

// Aceita ou recusa um pedido de entrada, só se ainda estiver pendente
async function responderEntrada(id, comandaId, acao) {
    const [alterados] = await EntradaComanda.update(
        { status: acao === 'aceitar' ? 'aceita' : 'recusada' },
        { where: { id, status: 'pendente', ...(comandaId && { comandaId }) } }
    )
    if (!alterados) throw new ErroApi(409, 'Esse pedido de entrada já foi respondido')
}

// Conferem o código do QR e a chave ANTES dos limites de uso (ver limites.js)
const conferirMesa = tratar(async (req, res, next) => {
    req.mesa = await mesaDoQr(req.validado.params.numero, req.validado.body.codigo)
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
    itens: p.itens.map(({ quem, por, mesa, ...item }) => item),
    // Pedido feito por um convidado: quem pediu e em que mesa entregar
    ...(p.itens[0]?.por && { por: p.itens[0].por, mesa: p.itens[0].mesa }),
    total: Number(p.total),
    etapa: p.etapa,
    ...(p.cancelado && { cancelado: true })
})

// Quanto cada pessoa da comanda consumiu (cancelados não contam). Separa pelo convidado, e não
// pelo nome: duas "Ana" na mesma conta aparecem separadas. Quem abriu a comanda vem primeiro.
function consumoPorPessoa(comanda, pedidos) {
    const pessoas = new Map([['dono', { nome: comanda.nome, itens: 0, total: 0 }]])
    for (const p of pedidos) {
        if (p.cancelado) continue
        const { quem, por } = p.itens[0] ?? {}
        const id = quem ?? 'dono'
        if (!pessoas.has(id)) pessoas.set(id, { nome: por, itens: 0, total: 0 })
        const pessoa = pessoas.get(id)
        pessoa.itens += p.itens.reduce((s, i) => s + i.qtd, 0)
        pessoa.total = centavos(pessoa.total + Number(p.total))
    }
    return [...pessoas.values()]
}

// O que o celular do cliente vê (sem a chave)
async function comandaParaCliente(comanda) {
    const pedidos = await PedidoMesa.findAll({ where: { comandaId: comanda.id }, order: [['createdAt', 'ASC']] })
    return {
        id: comanda.id,
        nome: comanda.nome,
        mesa: comanda.mesa.numero,
        status: comanda.status,
        // Só quem abriu vê o PIN
        ...(!comanda.convidado && { pin: pinDaChave(comanda.chave) }),
        pedidos: pedidos.map(pedidoParaApi),
        consumo: consumoPorPessoa(comanda, pedidos),
        total: totalDe(pedidos)
    }
}

// ---------- cliente (site do cardápio) ----------

// Confere o QR Code e diz se a loja está recebendo pedidos
router.get('/mesas/:numero', validar({ params: paramsMesa, query: queryMesa }), tratar(async (req, res) => {
    const mesa = await mesaDoQr(req.validado.params.numero, req.validado.query.codigo)
    res.json({ numero: mesa.numero, aberta: lojaAberta() })
}))

// Abre uma comanda nova na mesa. Fica "aguardando" até o garçom liberar.
router.post('/mesas/:numero/comandas', validar({ params: paramsMesa, body: abrirComanda }), conferirMesa, limiteComandas, tratar(async (req, res) => {
    const { nome } = req.validado.body
    const mesa = req.mesa
    if (!lojaAberta()) return res.status(409).json({ error: LOJA_FECHADA })
    const abertas = await Comanda.count({ where: { mesaId: mesa.id, status: EM_ABERTO } })
    if (abertas >= 12) return res.status(409).json({ error: 'Esta mesa já tem muitas comandas abertas. Chame o garçom.' })
    const comanda = await Comanda.create({ mesaId: mesa.id, nome, chave: await chaveComPinLivre() })
    comanda.mesa = mesa
    res.status(201).json({ chave: comanda.chave, ...(await comandaParaCliente(comanda)) })
}))

// Pede para entrar na comanda de alguém, de qualquer mesa, com o PIN dela.
// Acertar o PIN não basta: quem abriu a comanda (ou o garçom) precisa aceitar.
router.post('/mesas/:numero/entrar', validar({ params: paramsMesa, body: entrarComanda }), conferirMesa, limitePin, tratar(async (req, res) => {
    const { nome, pin } = req.validado.body
    if (!lojaAberta()) return res.status(409).json({ error: LOJA_FECHADA })
    const abertas = await Comanda.findAll({ where: { status: EM_ABERTO }, include: [{ model: Mesa, as: 'mesa' }] })
    const comanda = abertas.find((c) => iguais(pinDaChave(c.chave), pin))
    if (!comanda) return res.status(403).json({ error: 'PIN errado. Peça o número para quem abriu a comanda.' })
    const pendentes = await EntradaComanda.count({ where: { comandaId: comanda.id, status: 'pendente' } })
    if (pendentes >= 5) return res.status(409).json({ error: 'Essa comanda já tem muitos pedidos de entrada. Espere a pessoa responder.' })
    const entrada = await EntradaComanda.create({ comandaId: comanda.id, mesa: req.mesa.numero, nome, chave: novaChave() })
    res.status(201).json({ id: comanda.id, chave: entrada.chave, nome: comanda.nome, mesa: comanda.mesa.numero })
}))

// O convidado espera a resposta: pendente, aceita, recusada ou fechada (a conta fechou antes)
router.get('/comandas/:id/entrada', validar({ params: paramsComanda, query: queryComanda }), tratar(async (req, res) => {
    const entrada = await EntradaComanda.findOne({
        where: { comandaId: req.validado.params.id, chave: req.validado.query.chave },
        include: [{ model: Comanda, as: 'comanda' }]
    })
    if (!entrada) throw new ErroApi(404, 'Pedido de entrada não encontrado')
    res.json({ situacao: entrada.comanda.status === 'fechada' ? 'fechada' : entrada.status })
}))

// Quem está esperando para entrar. Só o celular que abriu a comanda recebe a lista.
router.get('/comandas/:id/entradas', validar({ params: paramsComanda, query: queryComanda }), tratar(async (req, res) => {
    const comanda = await comandaDaChave(req.validado.params.id, req.validado.query.chave)
    if (comanda.convidado || comanda.status === 'fechada') return res.json({ dono: false, entradas: [] })
    const entradas = await EntradaComanda.findAll({ where: { comandaId: comanda.id, status: 'pendente' }, order: [['id', 'ASC']] })
    res.json({ dono: true, entradas: entradas.map(entradaParaApi) })
}))

// Quem abriu a comanda aceita ou recusa
router.patch('/comandas/:id/entradas/:entradaId', validar({ params: paramsEntrada, body: respostaEntrada }), conferirChave, tratar(async (req, res) => {
    const { comanda } = req
    if (comanda.convidado) return res.status(403).json({ error: 'Só quem abriu a comanda pode aceitar' })
    if (comanda.status === 'fechada') return res.status(409).json({ error: 'Essa comanda já foi fechada' })
    await responderEntrada(req.validado.params.entradaId, comanda.id, req.validado.body.acao)
    res.json({ ok: true })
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
    const { convidado } = comanda
    const itens = []
    for (const i of pedidos) {
        const item = doCardapio.get(i.itemId)
        if (!item || !item.ativo) return res.status(409).json({ error: 'Um item do seu pedido não está disponível agora. Tire do carrinho e tente de novo.' })
        itens.push({ itemId: item.id, nome: item.nome, preco: Number(item.preco), qtd: i.qtd, obs: i.obs, ...(convidado && { quem: convidado.id, por: convidado.nome, mesa: convidado.mesa }) })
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
    const pendentes = await EntradaComanda.findAll({ where: { comandaId: comandas.map((c) => c.id), status: 'pendente' }, order: [['id', 'ASC']] })
    const porMesa = new Map()
    for (const c of comandas) {
        if (!porMesa.has(c.mesa.numero)) porMesa.set(c.mesa.numero, { numero: c.mesa.numero, comandas: [] })
        porMesa.get(c.mesa.numero).comandas.push({
            id: c.id,
            nome: c.nome,
            status: c.status,
            pin: pinDaChave(c.chave),
            criadaEm: new Date(c.createdAt).getTime(),
            entradas: pendentes.filter((e) => e.comandaId === c.id).map(entradaParaApi),
            pedidos: c.pedidos.map(pedidoParaApi),
            consumo: consumoPorPessoa(c, c.pedidos),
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

// Garçom responde um pedido de entrada (ex.: o celular de quem abriu a comanda descarregou)
router.patch('/painel/entradas/:id', autenticarLoja, validar({ params: paramsComanda, body: acaoEntrada }), tratar(async (req, res) => {
    await responderEntrada(req.validado.params.id, null, req.validado.body.acao)
    res.json({ ok: true })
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
