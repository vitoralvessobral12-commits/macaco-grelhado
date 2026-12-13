const express = require('express')
const router = express.Router()
const { Pedido, ItemCardapio } = require('./../models')
const sequelize = require('./../database')
const { validar } = require('./../middlewares/validar')
const { limitePedidos, limiteExclusao } = require('./../middlewares/limites')
const { paramsPedido, queryAcompanhar, novoPedido } = require('./../esquemas')
const { iguais, novaChave } = require('./../seguranca')
const { tratar } = require('./../tratar')
const { registrar } = require('./../contas')
const { jaApagado, emAndamento, anonimizar } = require('./../privacidade')

// Rotas públicas: usadas pelo site do cardápio (cliente)

const centavos = (v) => Math.round(v * 100) / 100

// Cliente envia o pedido
router.post('/pedidos', limitePedidos, validar({ body: novoPedido }), tratar(async (req, res) => {
    const { cliente, tipo, bairro, endereco, referencia, pagamento, trocoPara, frete } = req.validado.body

    // Nome e preço vêm do cardápio do banco, não do navegador (o cliente não consegue mudar o valor)
    const ids = [...new Set(req.validado.body.itens.map((i) => i.itemId))]
    const doCardapio = new Map((await ItemCardapio.findAll({ where: { id: ids } })).map((i) => [i.id, i]))
    const itens = []
    for (const i of req.validado.body.itens) {
        const item = doCardapio.get(i.itemId)
        if (!item || !item.ativo) {
            return res.status(409).json({ error: `${i.nome} não está disponível agora. Tire do carrinho e tente de novo.` })
        }
        itens.push({ itemId: item.id, nome: item.nome, preco: item.preco, qtd: i.qtd, obs: i.obs })
    }

    // O total é sempre refeito aqui a partir dos itens
    const subtotal = centavos(itens.reduce((soma, i) => soma + i.preco * i.qtd, 0))
    const valorFrete = tipo === 'entrega' ? frete : 0

    const pedido = await Pedido.create({
        chave: novaChave(),
        clienteNome: cliente.nome,
        clienteTelefone: cliente.telefone,
        tipo,
        ...(tipo === 'entrega' && { bairro, endereco, referencia: referencia || '' }),
        pagamento,
        ...(pagamento === 'dinheiro' && trocoPara && { trocoPara }),
        itens,
        subtotal,
        frete: valorFrete,
        total: centavos(subtotal + valorFrete)
    })

    res.status(201).json(pedido.paraApi())
}))

// Cliente acompanha o pedido: precisa do número E da chave secreta (/pedidos/482?chave=...).
// Sem a chave, trocar o número não mostra o pedido (nem nome, telefone e endereço) de outra pessoa.
router.get('/pedidos/:id', validar({ params: paramsPedido, query: queryAcompanhar }), tratar(async (req, res) => {
    const pedido = await Pedido.findByPk(req.validado.params.id)

    // Mesma resposta para "não existe" e "chave errada", para não revelar quais números existem
    if (!pedido || !iguais(pedido.chave, req.validado.query.chave)) {
        return res.status(404).json({ error: 'Pedido não encontrado' })
    }

    res.json(pedido.paraApi())
}))

// LGPD: o cliente pede para apagar os dados dele.
// Prova de que é o dono: o número do pedido + a chave secreta do link de acompanhamento.
// Apaga nome, telefone e endereço deste pedido e dos outros já finalizados com o mesmo telefone.
router.delete('/pedidos/:id', limiteExclusao, validar({ params: paramsPedido, query: queryAcompanhar }), tratar(async (req, res) => {
    const pedido = await Pedido.findByPk(req.validado.params.id)
    if (!pedido || !iguais(pedido.chave, req.validado.query.chave)) {
        return res.status(404).json({ error: 'Pedido não encontrado' })
    }
    if (jaApagado(pedido)) return res.json({ apagados: 0 })
    if (emAndamento(pedido)) {
        return res.status(409).json({ error: 'Seu pedido ainda está em andamento. Depois que ele for entregue, você pode apagar seus dados.' })
    }

    const apagados = await sequelize.transaction(async (transaction) => {
        const doCliente = await Pedido.findAll({
            where: { clienteTelefone: pedido.clienteTelefone },
            transaction,
            lock: transaction.LOCK.UPDATE
        })
        const finalizados = doCliente.filter((p) => !emAndamento(p))
        for (const p of finalizados) await anonimizar(p, transaction)
        return finalizados.length
    })

    // Fica no histórico que a exclusão foi feita (sem guardar o dado apagado)
    await registrar(req, 'lgpd.exclusao', `Pedido #${pedido.id}`, { pedidos: apagados }, { id: null, nome: 'Cliente' })
    res.json({ apagados })
}))

module.exports = router
