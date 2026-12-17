const { DataTypes } = require('sequelize')
const sequelize = require('./../database')

// Cada envio do cliente pela comanda (ex.: "2 King Kong sem salada + 1 Coca 1 L").
// 0 = anotado, 1 = na grelha, 2 = servido na mesa
const PedidoMesa = sequelize.define('PedidoMesa', {

    id: {
        type: DataTypes.INTEGER.UNSIGNED,
        primaryKey: true,
        autoIncrement: true
    },

    comandaId: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false
    },

    // [{ itemId, nome, preco, qtd, obs }]: nome e preço do momento do pedido
    itens: {
        type: DataTypes.JSON,
        allowNull: false
    },

    total: { type: DataTypes.DECIMAL(10, 2), allowNull: false },

    etapa: {
        type: DataTypes.TINYINT.UNSIGNED,
        allowNull: false,
        defaultValue: 0
    },

    // Cancelado pelo garçom (pedido errado ou repetido): não entra na conta
    cancelado: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false
    }

}, {
    tableName: 'pedidos_mesa',
    indexes: [{ fields: ['comandaId'] }]
})

module.exports = PedidoMesa
