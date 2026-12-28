// Carrega todos os models de uma vez
const Pedido = require('./pedido')
const ItemCardapio = require('./itemCardapio')
const Usuario = require('./usuario')
const Registro = require('./registro')
const Mesa = require('./mesa')
const Comanda = require('./comanda')
const PedidoMesa = require('./pedidoMesa')
const EntradaComanda = require('./entradaComanda')

Mesa.hasMany(Comanda, { foreignKey: 'mesaId', as: 'comandas' })
Comanda.belongsTo(Mesa, { foreignKey: 'mesaId', as: 'mesa' })
Comanda.hasMany(PedidoMesa, { foreignKey: 'comandaId', as: 'pedidos' })
PedidoMesa.belongsTo(Comanda, { foreignKey: 'comandaId', as: 'comanda' })
Comanda.hasMany(EntradaComanda, { foreignKey: 'comandaId', as: 'entradas' })
EntradaComanda.belongsTo(Comanda, { foreignKey: 'comandaId', as: 'comanda' })

module.exports = { Pedido, ItemCardapio, Usuario, Registro, Mesa, Comanda, PedidoMesa, EntradaComanda }
