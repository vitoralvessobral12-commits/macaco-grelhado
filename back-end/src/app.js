// Monta o Express com todas as proteções e rotas (sem ligar o servidor).
// Separado do app.js da raiz para os testes automáticos usarem o mesmo app.

const config = require('./config')
const express = require('express')
const cors = require('cors')
const helmet = require('helmet')
const sequelize = require('./database')
require('./models')
const { limiteGeral, limiteConsultaComanda } = require('./middlewares/limites')
const { usarBlob, PASTA_FOTOS } = require('./fotos')
const { limparDadosAntigos } = require('./privacidade')
const { iguais } = require('./seguranca')

const pedidoRoutes = require('./routes/pedidoRoutes')
const painelRoutes = require('./routes/painelRoutes')
const dashboardRoutes = require('./routes/dashboardRoutes')
const cardapioRoutes = require('./routes/cardapioRoutes')
const contaRoutes = require('./routes/contaRoutes')
const equipeRoutes = require('./routes/equipeRoutes')
const mesaRoutes = require('./routes/mesaRoutes')

const app = express()

// Atrás do proxy do Vercel: usa o IP real do visitante (necessário para o limite por IP)
app.set('trust proxy', 1)
app.disable('x-powered-by')

// Cabeçalhos de segurança (a API só responde JSON, então a política pode ser bem fechada)
app.use(helmet())

// CORS: só os sites da loja podem chamar a API (CORS_ORIGINS no .env).
// Em desenvolvimento, sem CORS_ORIGINS, libera tudo para testar pelo celular na rede local.
app.use(
    cors({
        origin: config.origens.length ? config.origens : !config.producao,
        methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
        allowedHeaders: ['Content-Type', 'Authorization']
    })
)

app.use(express.json({ limit: '10kb' }))

// Para o monitoramento (UptimeRobot): confere também o banco, para avisar se ele cair
app.get('/health', async (req, res) => {
    try {
        await sequelize.query('SELECT 1')
        res.json({ status: 'ok' })
    } catch {
        res.status(503).json({ status: 'sem banco' })
    }
})

// LGPD no Vercel: o Cron do Vercel chama esta rota 1 vez por dia (vercel.json).
// Só com o segredo CRON_SECRET, que o próprio Vercel manda no cabeçalho Authorization.
app.get('/cron/lgpd', async (req, res) => {
    const segredo = process.env.CRON_SECRET
    if (!segredo || !iguais(req.get('authorization') || '', `Bearer ${segredo}`)) {
        return res.status(401).json({ error: 'Não autorizado' })
    }
    try {
        res.json(await limparDadosAntigos())
    } catch (error) {
        console.error('LGPD: falha na limpeza:', error.message)
        res.status(500).json({ error: 'Falha na limpeza' })
    }
})

app.use(limiteGeral)
app.use(limiteConsultaComanda)

// Sem o Vercel Blob (no computador), as fotos enviadas pelo painel ficam em data/fotos/
if (!usarBlob) {
    app.use('/fotos-enviadas', (req, res, next) => {
        res.set('Cross-Origin-Resource-Policy', 'cross-origin') // deixa o site do cardápio mostrar a foto
        next()
    }, express.static(PASTA_FOTOS, { fallthrough: false, dotfiles: 'deny' }))
}

app.use(contaRoutes)
app.use(pedidoRoutes)
app.use(painelRoutes)
app.use(dashboardRoutes)
app.use(cardapioRoutes)
app.use(equipeRoutes)
app.use(mesaRoutes)

app.use((req, res) => {
    res.status(404).json({ error: 'Rota não encontrada' })
})

// Erros: o cliente recebe só uma mensagem genérica; o detalhe fica no log do servidor
app.use((error, req, res, next) => {
    const status = error.status || error.statusCode || 500
    if (status >= 500) console.error(config.producao ? `${req.method} ${req.path}: ${error.message}` : error)
    res.status(status).json({ error: status >= 500 ? 'Erro interno do servidor' : 'Requisição inválida' })
})

module.exports = app
