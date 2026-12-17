const { DataTypes } = require('sequelize')
const sequelize = require('./../database')

// Comanda de uma mesa. Uma mesa pode ter várias (festa, grupos que pagam separado).
// "aguardando": aberta pelo cliente, esperando o garçom liberar (os pedidos ficam guardados)
// "aberta": liberada, os pedidos vão direto para a cozinha
// "fechada": conta fechada pelo garçom
const Comanda = sequelize.define('Comanda', {

    id: {
        type: DataTypes.INTEGER.UNSIGNED,
        primaryKey: true,
        autoIncrement: true
    },

    mesaId: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false
    },

    // Nome que o cliente digitou (ex.: "Ana" ou "Aniversário do João")
    nome: {
        type: DataTypes.STRING(40),
        allowNull: false
    },

    // Chave secreta guardada no celular de quem abriu ou entrou na comanda
    chave: {
        type: DataTypes.CHAR(32),
        allowNull: false
    },

    status: {
        type: DataTypes.ENUM('aguardando', 'aberta', 'fechada'),
        allowNull: false,
        defaultValue: 'aguardando'
    },

    fechadaEm: DataTypes.DATE

}, {
    tableName: 'comandas',
    indexes: [{ fields: ['mesaId', 'status'] }, { fields: ['status'] }]
})

module.exports = Comanda
