const { DataTypes } = require('sequelize')
const sequelize = require('./../database')

// Item do cardápio, editado pela equipe no painel. O id é curto e diz a categoria (b1, c2, a3, d4).
const ItemCardapio = sequelize.define('ItemCardapio', {

    id: {
        type: DataTypes.STRING(3),
        primaryKey: true
    },

    categoria: {
        type: DataTypes.ENUM('burgers', 'combos', 'acompanhamentos', 'bebidas'),
        allowNull: false
    },

    nome: {
        type: DataTypes.STRING(60),
        allowNull: false
    },

    descricao: {
        type: DataTypes.STRING(200),
        allowNull: false,
        defaultValue: ''
    },

    preco: {
        type: DataTypes.DECIMAL(8, 2),
        allowNull: false
    },

    tag: DataTypes.STRING(24),
    foto: DataTypes.STRING(500),
    posicaoFoto: DataTypes.STRING(20),

    destaque: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false
    },

    ativo: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true
    },

    // Ordem dentro da categoria (os itens novos vão para o fim)
    ordem: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0
    }

}, {
    tableName: 'itens_cardapio'
})

// Formato da API (o campo "desc" é o mesmo que os sites já usam)
ItemCardapio.prototype.paraApi = function () {
    const i = this.get({ plain: true })
    return {
        id: i.id,
        categoria: i.categoria,
        nome: i.nome,
        desc: i.descricao,
        preco: i.preco,
        ...(i.tag && { tag: i.tag }),
        ...(i.foto && { foto: i.foto }),
        ...(i.posicaoFoto && { posicaoFoto: i.posicaoFoto }),
        destaque: i.destaque,
        ativo: i.ativo
    }
}

module.exports = ItemCardapio
