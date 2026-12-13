const { Op } = require('sequelize')
const config = require('./config')
const { Pedido, Registro } = require('./models')

// LGPD: dados pessoais dos clientes só ficam guardados enquanto são necessários.
// "Anonimizar" = apagar nome, telefone, endereço e observações, mas manter itens e valores
// (o dashboard continua contando as vendas, sem saber de quem foram).

const NOME_APAGADO = 'Cliente (dados apagados)'
const DIA_MS = 86_400_000

const jaApagado = (p) => p.clienteTelefone === ''

// Pedido ainda em andamento: os dados são necessários para entregar
const emAndamento = (p) => p.etapa < 3 && !p.motivoRecusa

async function anonimizar(pedido, transaction) {
    await pedido.update({
        clienteNome: NOME_APAGADO,
        clienteTelefone: '',
        endereco: null,
        referencia: null,
        // A observação do item pode ter dado pessoal ("apto 302, interfone do João")
        itens: pedido.itens.map((i) => ({ ...i, obs: '' }))
    }, { transaction })
}

// Roda ao ligar o servidor e a cada 6 horas
async function limparDadosAntigos() {
    const limitePedidos = new Date(Date.now() - config.retencaoDias * DIA_MS)
    const antigos = await Pedido.findAll({
        where: { createdAt: { [Op.lt]: limitePedidos }, clienteTelefone: { [Op.ne]: '' } },
        limit: 1000
    })
    for (const p of antigos) await anonimizar(p)

    // Histórico da equipe (tem IP): guardado por 1 ano
    const registrosApagados = await Registro.destroy({
        where: { createdAt: { [Op.lt]: new Date(Date.now() - 365 * DIA_MS) } }
    })

    return { pedidos: antigos.length, registros: registrosApagados }
}

function agendarLimpeza() {
    const rodar = () =>
        limparDadosAntigos()
            .then(({ pedidos, registros }) => {
                if (pedidos || registros) console.log(`LGPD: ${pedidos} pedido(s) anonimizado(s), ${registros} registro(s) antigo(s) apagado(s)`)
            })
            .catch((error) => console.error('LGPD: falha na limpeza automática:', error.message))
    rodar()
    setInterval(rodar, 6 * 60 * 60 * 1000).unref()
}

module.exports = { NOME_APAGADO, jaApagado, emAndamento, anonimizar, limparDadosAntigos, agendarLimpeza }
