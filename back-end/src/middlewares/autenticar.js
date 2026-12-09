const jwt = require('jsonwebtoken')
const config = require('./../config')
const { Usuario } = require('./../models')

// Confere o token do cabeçalho "Authorization: Bearer <token>" E a conta no banco:
// conta desativada, senha trocada ou papel mudado derrubam o login na hora (versaoToken).
async function lerConta(req) {
    const [esquema, token] = (req.headers.authorization || '').split(' ')
    if (esquema !== 'Bearer' || !token) return null

    let dados
    try {
        dados = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] })
    } catch {
        return null
    }

    // Token antigo (de antes das contas) ou mal formado: é só pedir login de novo
    if (!/^\d{1,9}$/.test(String(dados.sub)) || !Number.isInteger(dados.v)) return null

    const usuario = await Usuario.findByPk(Number(dados.sub))
    if (!usuario || !usuario.ativo || usuario.versaoToken !== dados.v || usuario.papel !== dados.papel) return null
    return { usuario, escopo: dados.escopo }
}

// Cria o middleware: "permitir" recebe a conta e o escopo do token e diz se pode passar
function exigir(permitir, mensagem) {
    return async (req, res, next) => {
        try {
            const conta = await lerConta(req)
            if (!conta || !permitir(conta.usuario, conta.escopo)) {
                return res.status(401).json({ error: mensagem })
            }
            req.usuario = conta.usuario
            req.escopo = conta.escopo
            next()
        } catch (error) {
            next(error)
        }
    }
}

// Painel de pedidos: qualquer pessoa da equipe que entrou pelo painel
const autenticarLoja = exigir((u, escopo) => escopo === 'painel', 'Sessão expirada, faça login novamente')

// Dashboard (financeiro e equipe): só gerente, e só com o login do dashboard
const autenticarGerente = exigir((u, escopo) => escopo === 'dashboard' && u.papel === 'gerente', 'Faça login no dashboard')

// Cardápio e "minha senha": qualquer pessoa da equipe, pelo painel ou pelo dashboard
const autenticarEquipe = exigir((u, escopo) => escopo === 'painel' || escopo === 'dashboard', 'Sessão expirada, faça login novamente')

module.exports = { autenticarLoja, autenticarGerente, autenticarEquipe }
