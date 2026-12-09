const bcrypt = require('bcrypt')
const jwt = require('jsonwebtoken')
const config = require('./config')
const { Usuario, Registro } = require('./models')

// Contas da equipe: senha com bcrypt, token de login e registro de alterações.

const CUSTO_BCRYPT = 12 // ~250 ms por tentativa: lento de propósito para quem tenta adivinhar senhas

// Hash de mentira, usado quando o e-mail não existe: a resposta demora o mesmo tanto,
// e não dá para descobrir quais e-mails têm conta pelo tempo de resposta.
const HASH_FALSO = bcrypt.hashSync('conta-que-nao-existe', CUSTO_BCRYPT)

const gerarHash = (senha) => bcrypt.hash(senha, CUSTO_BCRYPT)

// Escopo: "painel" (pedidos e cardápio) ou "dashboard" (gerente: financeiro e equipe)
const DURACAO = { painel: config.duracaoToken.atendente, dashboard: config.duracaoToken.gerente }

// Confere e-mail e senha. Devolve a conta ou null (e-mail errado, senha errada ou conta desativada).
async function conferirLogin(email, senha) {
    const usuario = await Usuario.findOne({ where: { email } })
    const confere = await bcrypt.compare(senha, usuario?.senhaHash ?? HASH_FALSO)
    return confere && usuario?.ativo ? usuario : null
}

function emitirToken(usuario, escopo) {
    return jwt.sign(
        { sub: String(usuario.id), papel: usuario.papel, escopo, v: usuario.versaoToken },
        config.jwtSecret,
        { algorithm: 'HS256', expiresIn: DURACAO[escopo] }
    )
}

// Guarda quem fez o quê. Um erro aqui não pode derrubar a ação principal: só vai para o log.
async function registrar(req, acao, alvo = '', detalhes = null, quem = req.usuario) {
    try {
        await Registro.create({
            usuarioId: quem?.id ?? null,
            usuarioNome: quem?.nome ?? 'desconhecido',
            acao,
            alvo: String(alvo).slice(0, 120),
            detalhes,
            ip: req.ip
        })
    } catch (error) {
        console.error('Não foi possível gravar o registro:', error.message)
    }
}

// Só os campos que mudaram, no formato { campo: [antes, depois] }
function diferencas(antes, depois, campos) {
    const mudou = {}
    for (const c of campos) {
        const a = antes[c] ?? null
        const d = depois[c] ?? null
        if (a !== d) mudou[c] = [a, d]
    }
    return Object.keys(mudou).length ? mudou : null
}

module.exports = { gerarHash, conferirLogin, emitirToken, registrar, diferencas }
