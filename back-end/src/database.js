const { Sequelize } = require('sequelize')
const config = require('./config')

// Conexão com o MySQL (MySQL da máquina em desenvolvimento; um serviço na nuvem em produção).
// Banco fora da máquina: sempre com criptografia (TLS) e conferindo o certificado do servidor.
// - TiDB Cloud: certificado público, já reconhecido pelo Node. DB_SSL_CA fica vazio.
// - Provedor com certificado próprio (ex.: Aiven): cole o CA em DB_SSL_CA (aceita "\n" literal, numa linha só).
const ca = config.banco.ssl ? config.banco.ssl.replace(/\\n/g, '\n') : null

// MySQL 8 da própria máquina, sem TLS: depois de reiniciar, o login precisa buscar a chave pública
// do servidor. Na mesma máquina não há rede no meio, então é seguro; com host remoto, nunca.
const local = ['localhost', '127.0.0.1', '::1'].includes(config.banco.host)

const sequelize = new Sequelize(config.banco.nome, config.banco.usuario, config.banco.senha, {
    host: config.banco.host,
    port: config.banco.porta,
    dialect: 'mysql',
    dialectModule: require('mysql2'),
    logging: false,
    timezone: '+00:00', // datas sempre em UTC no banco; o navegador mostra no fuso de quem vê
    // No Vercel cada função abre a sua conexão: poucas por função, para não estourar o limite da Aiven
    pool: { max: process.env.VERCEL ? 2 : 5, min: 0, idle: 10000, acquire: 30000 },
    dialectOptions: {
        ...((ca || !local) && { ssl: { ...(ca && { ca }), minVersion: 'TLSv1.2', rejectUnauthorized: true } }),
        ...(!ca && local && { allowPublicKeyRetrieval: true }),
        decimalNumbers: true // DECIMAL volta como número (36.9), não como texto ("36.90")
    }
})

module.exports = sequelize
