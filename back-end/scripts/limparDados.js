// npm run lgpd:limpar — roda na hora a mesma limpeza que o servidor faz a cada 6 horas
require('dotenv').config({ path: require('path').resolve(__dirname, '..', '.env'), quiet: true })
const config = require('./../src/config')
const sequelize = require('./../src/database')
const { limparDadosAntigos } = require('./../src/privacidade')

limparDadosAntigos()
    .then(({ pedidos, registros }) => console.log(`Pedidos com mais de ${config.retencaoDias} dias anonimizados: ${pedidos}. Registros com mais de 1 ano apagados: ${registros}.`))
    .catch((error) => { console.error('Falhou:', error.message); process.exitCode = 1 })
    .finally(() => sequelize.close())
