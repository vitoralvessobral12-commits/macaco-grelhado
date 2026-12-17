const { DataTypes } = require('sequelize')
const sequelize = require('./../database')

// Mesa do salão. O QR Code colado nela abre o cardápio já com o número e o código secreto
// (/mesa/12?c=...). Sem o código certo, ninguém pede "pela mesa 12" de casa.
const Mesa = sequelize.define('Mesa', {

    id: {
        type: DataTypes.INTEGER.UNSIGNED,
        primaryKey: true,
        autoIncrement: true
    },

    numero: {
        type: DataTypes.SMALLINT.UNSIGNED,
        allowNull: false,
        unique: true
    },

    // Trocado pelo gerente no dashboard quando quiser (os QR Codes antigos param de funcionar)
    codigo: {
        type: DataTypes.CHAR(16),
        allowNull: false
    },

    // Mesa desativada não aceita comandas novas (o QR para de funcionar)
    ativa: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true
    }

}, {
    tableName: 'mesas'
})

module.exports = Mesa
