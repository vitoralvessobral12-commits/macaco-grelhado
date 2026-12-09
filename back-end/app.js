// Lê o .env desta pasta, mesmo se o servidor for iniciado de outro diretório
require('dotenv').config({ path: require('path').resolve(__dirname, '.env'), quiet: true })

// API do Macaco Grelhado: recebe os pedidos do cardápio, entrega para o painel da loja
// e guarda tudo no MySQL. O Express é montado em src/app.js.

// Confere as variáveis do .env antes de tudo (o servidor não sobe se faltar alguma)
const config = require('./src/config')
const sequelize = require('./src/database')
const app = require('./src/app')

// Só começa a atender depois de conectar ao banco
sequelize
    .authenticate()
    .then(() => {
        app.listen(config.porta, () => {
            console.log(`Servidor do Macaco Grelhado rodando na porta ${config.porta}`)
        })
    })
    .catch((error) => {
        // Só a mensagem: o erro completo pode trazer host e usuário do banco
        console.error('Não foi possível conectar ao banco:', error.message)
        process.exit(1)
    })
