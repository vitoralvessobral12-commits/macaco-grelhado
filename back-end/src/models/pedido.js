const { DataTypes } = require('sequelize')
const sequelize = require('./../database')

// Um pedido do cardápio. O "id" é o número falado no telefone ("pedido 482").
const Pedido = sequelize.define('Pedido', {

    id: {
        type: DataTypes.INTEGER.UNSIGNED,
        primaryKey: true,
        autoIncrement: true
    },

    // Chave secreta: só quem fez o pedido consegue acompanhar (vai no link de acompanhamento)
    chave: {
        type: DataTypes.CHAR(32),
        allowNull: false
    },

    clienteNome: {
        type: DataTypes.STRING(60),
        allowNull: false
    },

    clienteTelefone: {
        type: DataTypes.STRING(20),
        allowNull: false
    },

    tipo: {
        type: DataTypes.ENUM('entrega', 'retirada'),
        allowNull: false
    },

    bairro: DataTypes.STRING(60),
    endereco: DataTypes.STRING(120),
    referencia: DataTypes.STRING(120),

    pagamento: {
        // "cartao": pedidos antigos, de antes de separar crédito e débito
        type: DataTypes.ENUM('pix', 'credito', 'debito', 'dinheiro', 'cartao'),
        allowNull: false
    },

    trocoPara: DataTypes.DECIMAL(10, 2),

    // [{ itemId, nome, preco, qtd, obs }]: guarda nome e preço do momento da compra
    itens: {
        type: DataTypes.JSON,
        allowNull: false
    },

    subtotal: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
    frete: { type: DataTypes.DECIMAL(10, 2), allowNull: false, defaultValue: 0 },
    total: { type: DataTypes.DECIMAL(10, 2), allowNull: false },

    // 0 = enviado, 1 = aceito (na grelha), 2 = saiu para entrega / pronto, 3 = entregue / retirado
    etapa: {
        type: DataTypes.TINYINT.UNSIGNED,
        allowNull: false,
        defaultValue: 0
    },

    motivoRecusa: DataTypes.STRING(200),

    // Vendas de demonstração (npm run demo:vendas), para o dashboard não ficar vazio
    demo: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false
    }

}, {
    tableName: 'pedidos',
    indexes: [{ fields: ['createdAt'] }, { fields: ['etapa'] }]
})

// Formato que a API sempre devolveu (os sites não precisam mudar)
Pedido.prototype.paraApi = function () {
    const p = this.get({ plain: true })
    return {
        id: String(p.id),
        chave: p.chave,
        criadoEm: new Date(p.createdAt).getTime(),
        atualizadoEm: new Date(p.updatedAt).getTime(),
        cliente: { nome: p.clienteNome, telefone: p.clienteTelefone },
        tipo: p.tipo,
        ...(p.tipo === 'entrega' && { bairro: p.bairro, endereco: p.endereco, referencia: p.referencia || '' }),
        pagamento: p.pagamento,
        ...(p.trocoPara != null && { trocoPara: p.trocoPara }),
        itens: p.itens,
        subtotal: p.subtotal,
        frete: p.frete,
        total: p.total,
        etapa: p.etapa,
        ...(p.motivoRecusa && { recusado: { motivo: p.motivoRecusa } }),
        ...(p.demo && { demo: true }),
        ...(p.clienteTelefone === '' && { dadosApagados: true })
    }
}

module.exports = Pedido
