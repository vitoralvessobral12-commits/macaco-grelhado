const express = require('express')
const { Op } = require('sequelize')
const router = express.Router()
const { Pedido } = require('./../models')
const { autenticarGerente } = require('./../middlewares/autenticar')
const { validar } = require('./../middlewares/validar')
const { queryPeriodo } = require('./../esquemas')
const { tratar } = require('./../tratar')

// Login do dashboard: em contaRoutes.js (só gerente).

// Pedidos de um período (?de=<ms>&ate=<ms>), para os números e gráficos do dashboard.
// O período é calculado no navegador, no fuso de quem está vendo.
router.get('/dashboard/pedidos', autenticarGerente, validar({ query: queryPeriodo }), tratar(async (req, res) => {
    const { de, ate } = req.validado.query
    const pedidos = await Pedido.findAll({
        where: { createdAt: { [Op.gte]: new Date(de), [Op.lt]: new Date(ate) } },
        order: [['createdAt', 'DESC']]
    })
    // Sem a chave secreta do cliente nem o telefone: o financeiro não precisa disso
    res.json(
        pedidos.map((p) => {
            const { chave, cliente, ...resto } = p.paraApi()
            return { ...resto, cliente: { nome: cliente.nome } }
        })
    )
}))

module.exports = router
