const { DataTypes } = require('sequelize')
const sequelize = require('./../database')

// Pedido de alguém para entrar na comanda de outra pessoa (ex.: o filho na comanda do pai).
// Quem abriu a comanda (ou o garçom) aceita ou recusa. Cada convidado tem a própria chave:
// com ela pede na conta, mas não vê o PIN nem aprova outras pessoas.
const EntradaComanda = sequelize.define('EntradaComanda', {

    id: {
        type: DataTypes.INTEGER.UNSIGNED,
        primaryKey: true,
        autoIncrement: true
    },

    comandaId: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false
    },

    // Número da mesa onde o convidado está sentado (pode ser outra): é lá que o garçom entrega
    mesa: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false
    },

    nome: {
        type: DataTypes.STRING(40),
        allowNull: false
    },

    chave: {
        type: DataTypes.CHAR(32),
        allowNull: false
    },

    status: {
        type: DataTypes.ENUM('pendente', 'aceita', 'recusada'),
        allowNull: false,
        defaultValue: 'pendente'
    }

}, {
    tableName: 'entradas_comanda',
    indexes: [{ fields: ['comandaId', 'status'] }]
})

module.exports = EntradaComanda
