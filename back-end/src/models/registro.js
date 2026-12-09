const { DataTypes } = require('sequelize')
const sequelize = require('./../database')

// Registro de alterações (auditoria): quem fez o quê e quando.
// Ex.: "Ana mudou o preço do King Kong de R$ 36,90 para R$ 38,90".
// Só cresce: ninguém edita nem apaga registros pela API.
const Registro = sequelize.define('Registro', {

    id: {
        type: DataTypes.INTEGER.UNSIGNED,
        primaryKey: true,
        autoIncrement: true
    },

    // Quem fez (nulo em tentativas de login de quem não tem conta)
    usuarioId: DataTypes.INTEGER.UNSIGNED,

    // Nome guardado na hora: continua legível mesmo se a conta mudar de nome depois
    usuarioNome: {
        type: DataTypes.STRING(60),
        allowNull: false
    },

    // Ex.: item.editar, pedido.aceitar, usuario.criar, login.falhou
    acao: {
        type: DataTypes.STRING(40),
        allowNull: false
    },

    // Em quem/no quê: "King Kong", "Pedido #482", "ana@loja.com"
    alvo: {
        type: DataTypes.STRING(120),
        allowNull: false,
        defaultValue: ''
    },

    // Detalhes da mudança, ex.: { preco: [36.9, 38.9] }
    detalhes: DataTypes.JSON,

    ip: DataTypes.STRING(45)

}, {
    tableName: 'registros',
    updatedAt: false,
    indexes: [{ fields: ['createdAt'] }, { fields: ['usuarioId'] }]
})

module.exports = Registro
