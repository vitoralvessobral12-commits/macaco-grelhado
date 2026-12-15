const crypto = require('crypto')
const sequelize = require('./../database')

// Guarda os contadores do limite por IP no MySQL, e não na memória.
// Por quê: no Vercel a API roda em várias cópias ao mesmo tempo, cada uma com a sua memória.
// Na memória, quem ataca o login espalha as tentativas entre as cópias e o limite vale menos.
// No banco, todas as cópias contam juntas.
// O IP não é gravado: só um hash dele (LGPD), e a linha some quando a janela de tempo acaba.

let tabelaPronta = null
const garantirTabela = () =>
    (tabelaPronta ??= sequelize
        .query(
            `CREATE TABLE IF NOT EXISTS limites_ip (
                chave CHAR(64) NOT NULL PRIMARY KEY,
                contagem INT NOT NULL,
                expira BIGINT NOT NULL,
                INDEX idx_limites_expira (expira)
            )`
        )
        .catch((erro) => {
            tabelaPronta = null // tenta de novo na próxima requisição
            throw erro
        }))

class LimiteNoBanco {
    // prefixo: separa os contadores de cada limite (login do painel, pedidos...)
    constructor(prefixo) {
        this.prefixo = prefixo
        this.localKeys = false
    }

    init(opcoes) {
        this.janelaMs = opcoes.windowMs
    }

    chave(ip) {
        return crypto.createHash('sha256').update(`${this.prefixo}:${ip}`).digest('hex')
    }

    async increment(ip) {
        await garantirTabela()
        const agora = Date.now()
        const chave = this.chave(ip)
        // Janela vencida recomeça do 1; senão soma 1. (No MySQL as atribuições leem o valor antigo da linha.)
        await sequelize.query(
            `INSERT INTO limites_ip (chave, contagem, expira) VALUES (:chave, 1, :nova)
             ON DUPLICATE KEY UPDATE
                contagem = IF(expira <= :agora, 1, contagem + 1),
                expira = IF(expira <= :agora, :nova, expira)`,
            { replacements: { chave, agora, nova: agora + this.janelaMs } }
        )
        const [[linha]] = await sequelize.query('SELECT contagem, expira FROM limites_ip WHERE chave = :chave', { replacements: { chave } })
        // De vez em quando apaga as linhas vencidas para a tabela não crescer
        if (Math.random() < 0.02) sequelize.query('DELETE FROM limites_ip WHERE expira < :agora', { replacements: { agora } }).catch(() => {})
        return { totalHits: Number(linha.contagem), resetTime: new Date(Number(linha.expira)) }
    }

    async decrement(ip) {
        await garantirTabela()
        await sequelize.query('UPDATE limites_ip SET contagem = GREATEST(contagem - 1, 0) WHERE chave = :chave', {
            replacements: { chave: this.chave(ip) }
        })
    }

    async resetKey(ip) {
        await garantirTabela()
        await sequelize.query('DELETE FROM limites_ip WHERE chave = :chave', { replacements: { chave: this.chave(ip) } })
    }
}

module.exports = { LimiteNoBanco }
