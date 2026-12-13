// Lê o .env desta pasta, mesmo se o servidor for iniciado de outro diretório
require('dotenv').config({ path: require('path').resolve(__dirname, '.env'), quiet: true })

// API do Macaco Grelhado: recebe os pedidos do cardápio, entrega para o painel da loja
// e guarda tudo no MySQL. O Express é montado em src/app.js.

// Confere as variáveis do .env antes de tudo (o servidor não sobe se faltar alguma)
const config = require('./src/config')
const sequelize = require('./src/database')
const app = require('./src/app')
const { agendarLimpeza } = require('./src/privacidade')

if (process.env.VERCEL) {
    // Publicado no Vercel: cada requisição roda numa função; o Vercel só precisa do app.
    // A limpeza da LGPD roda pelo Cron do Vercel (vercel.json → /cron/lgpd), não por timer.
    module.exports = app
} else {
    // No computador (ou num servidor comum): só começa a atender depois de conectar ao banco
    sequelize
        .authenticate()
        .then(() => {
            app.listen(config.porta, () => {
                console.log(`Servidor do Macaco Grelhado rodando na porta ${config.porta}`)
            })
            // LGPD: apaga sozinho os dados pessoais de pedidos antigos
            agendarLimpeza()
        })
        .catch((error) => {
            // Só a mensagem: o erro completo pode trazer host e usuário do banco
            console.error('Não foi possível conectar ao banco:', error.message)
            process.exit(1)
        })
}
