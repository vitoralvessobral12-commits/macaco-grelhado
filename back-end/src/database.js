const { Sequelize } = require('sequelize')
const config = require('./config')

// Conexão com o MySQL (Aiven em produção; MySQL da máquina em desenvolvimento).
// Certificado CA do provedor em DB_SSL_CA: aceita "\n" literal, para caber numa linha só no Render.
const ca = config.banco.ssl ? config.banco.ssl.replace(/\\n/g, '\n') : null

const sequelize = new Sequelize(config.banco.nome, config.banco.usuario, config.banco.senha, {
    host: config.banco.host,
    port: config.banco.porta,
    dialect: 'mysql',
    dialectModule: require('mysql2'),
    logging: false,
    timezone: '+00:00', // datas sempre em UTC no banco; o navegador mostra no fuso de quem vê
    pool: { max: 5, min: 0, idle: 10000, acquire: 30000 },
    dialectOptions: {
        ...(ca && { ssl: { ca, rejectUnauthorized: true } }),
        decimalNumbers: true // DECIMAL volta como número (36.9), não como texto ("36.90")
    }
})

module.exports = sequelize
