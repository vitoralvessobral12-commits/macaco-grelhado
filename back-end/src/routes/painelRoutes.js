const express = require('express')
const jwt = require('jsonwebtoken')
const { Op } = require('sequelize')
const router = express.Router()
const config = require('./../config')
const { Pedido } = require('./../models')
const { autenticarLoja } = require('./../middlewares/autenticar')
const { validar } = require('./../middlewares/validar')
const { limiteLoginPainel } = require('./../middlewares/limites')
const { login, paramsPedido, acaoPedido } = require('./../esquemas')
const { loginConfere } = require('./../seguranca')
const { ErroApi, tratar } = require('./../tratar')

const ULTIMA_ETAPA = 3
const DIA_MS = 86_400_000

// A loja não precisa da chave secreta do cliente: tira das respostas do painel
const semChave = (pedido) => {
    const { chave, ...resto } = pedido.paraApi()
    return resto
}

// Login do painel (atendente): usuário e senha definidos no .env
router.post('/painel/login', limiteLoginPainel, validar({ body: login }), (req, res) => {
    const { usuario, senha } = req.validado.body

    if (!loginConfere(config.painel, usuario, senha)) {
        return res.status(401).json({ error: 'Usuário ou senha incorretos' })
    }

    const token = jwt.sign({ usuario, papel: 'atendente' }, config.jwtSecret, { algorithm: 'HS256', expiresIn: config.duracaoToken.atendente })
    res.json({ token, usuario })
})

// Daqui para baixo, só com login.
// Pedidos em aberto (de qualquer dia) + os das últimas 48 h, para a coluna "Finalizados".
router.get('/painel/pedidos', autenticarLoja, tratar(async (req, res) => {
    const pedidos = await Pedido.findAll({
        where: {
            [Op.or]: [
                { etapa: { [Op.lt]: ULTIMA_ETAPA }, motivoRecusa: null },
                { createdAt: { [Op.gte]: new Date(Date.now() - 2 * DIA_MS) } }
            ]
        },
        order: [['createdAt', 'DESC']],
        limit: 300
    })
    res.json(pedidos.map(semChave))
}))

// Muda o pedido só se ele ainda estiver na etapa esperada: se dois atendentes clicarem
// ao mesmo tempo, só um clique vale (o outro recebe "já foi aceito").
async function mudarSeEstiverEm(id, etapaEsperada, alteracoes, mensagemConflito) {
    const [alterados] = await Pedido.update(alteracoes, { where: { id, etapa: etapaEsperada, motivoRecusa: null } })
    if (!alterados) throw new ErroApi(409, mensagemConflito)
    return Pedido.findByPk(id)
}

// Ações da loja sobre um pedido
router.patch('/painel/pedidos/:id', autenticarLoja, validar({ params: paramsPedido, body: acaoPedido }), tratar(async (req, res) => {
    const pedido = await Pedido.findByPk(req.validado.params.id)

    if (!pedido) {
        return res.status(404).json({ error: 'Pedido não encontrado' })
    }

    const { acao, motivo } = req.validado.body

    if (pedido.motivoRecusa || pedido.etapa >= ULTIMA_ETAPA) {
        return res.status(409).json({ error: 'Esse pedido já foi finalizado' })
    }

    if (acao === 'aceitar' || acao === 'recusar') {
        if (pedido.etapa !== 0) {
            return res.status(409).json({ error: 'Esse pedido já foi aceito' })
        }
        const alteracoes = acao === 'aceitar' ? { etapa: 1 } : { motivoRecusa: motivo || 'A loja não pôde aceitar o pedido.' }
        return res.json(semChave(await mudarSeEstiverEm(pedido.id, 0, alteracoes, 'Esse pedido já foi atualizado por outra pessoa')))
    }

    // acao === 'avancar': saiu para entrega / pronto para retirar, e depois concluído
    if (pedido.etapa === 0) {
        return res.status(409).json({ error: 'Aceite o pedido primeiro' })
    }
    res.json(semChave(await mudarSeEstiverEm(pedido.id, pedido.etapa, { etapa: pedido.etapa + 1 }, 'Esse pedido já foi atualizado por outra pessoa')))
}))

module.exports = router
