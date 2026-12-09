// Uso (dentro da pasta back-end):  npm run db:criar
// Cria as tabelas que ainda não existem e, se o cardápio estiver vazio, coloca o cardápio inicial
// (src/cardapioInicial.json). Não apaga nem altera nada que já exista.

require('dotenv').config({ path: require('path').resolve(__dirname, '../.env'), quiet: true })
const sequelize = require('../src/database')
const { ItemCardapio } = require('../src/models')
const inicial = require('../src/cardapioInicial.json')

async function criar() {
    await sequelize.sync()
    console.log('Tabelas prontas.')

    if ((await ItemCardapio.count()) === 0) {
        const ordem = {}
        await ItemCardapio.bulkCreate(
            inicial.itens.map(({ desc, ...i }) => ({ ...i, descricao: desc, ordem: (ordem[i.categoria] = (ordem[i.categoria] ?? 0) + 1) }))
        )
        console.log(`Cardápio inicial criado (${inicial.itens.length} itens).`)
    } else {
        console.log('O cardápio já tem itens: nada foi alterado.')
    }
}

criar()
    .catch((error) => {
        console.error('Erro ao criar as tabelas:', error.message)
        process.exitCode = 1
    })
    .finally(() => sequelize.close())
