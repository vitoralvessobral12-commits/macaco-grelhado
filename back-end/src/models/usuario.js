const { DataTypes } = require('sequelize')
const sequelize = require('./../database')

// Conta de quem trabalha na loja. O gerente cria as contas dos atendentes no dashboard.
const Usuario = sequelize.define('Usuario', {

    id: {
        type: DataTypes.INTEGER.UNSIGNED,
        primaryKey: true,
        autoIncrement: true
    },

    nome: {
        type: DataTypes.STRING(60),
        allowNull: false
    },

    email: {
        type: DataTypes.STRING(100),
        allowNull: false,
        unique: true
    },

    // Nunca a senha em si: só o hash do bcrypt
    senhaHash: {
        type: DataTypes.STRING(72),
        allowNull: false
    },

    // gerente: tudo (dashboard, equipe, cardápio, pedidos) · atendente: pedidos e cardápio
    papel: {
        type: DataTypes.ENUM('gerente', 'atendente'),
        allowNull: false,
        defaultValue: 'atendente'
    },

    ativo: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true
    },

    // Vai no token de login. Trocar a senha, desativar ou mudar o papel soma 1 aqui,
    // e todos os logins antigos daquela pessoa deixam de valer na hora.
    versaoToken: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        defaultValue: 0
    },

    ultimoAcesso: DataTypes.DATE

}, {
    tableName: 'usuarios'
})

// O que pode sair na API (sem o hash da senha nem a versão do token)
Usuario.prototype.paraApi = function () {
    const u = this.get({ plain: true })
    return {
        id: u.id,
        nome: u.nome,
        email: u.email,
        papel: u.papel,
        ativo: u.ativo,
        ultimoAcesso: u.ultimoAcesso ? new Date(u.ultimoAcesso).getTime() : null,
        criadoEm: new Date(u.createdAt).getTime()
    }
}

module.exports = Usuario
