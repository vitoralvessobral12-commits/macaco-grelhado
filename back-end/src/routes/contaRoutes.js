const express = require('express')
const router = express.Router()
const { validar } = require('./../middlewares/validar')
const { autenticarEquipe } = require('./../middlewares/autenticar')
const { limiteLoginPainel, limiteLoginDashboard } = require('./../middlewares/limites')
const { login, trocarSenha } = require('./../esquemas')
const { conferirLogin, emitirToken, registrar, gerarHash } = require('./../contas')
const { tratar } = require('./../tratar')
const bcrypt = require('bcrypt')

// Login da equipe e "minha conta".
// - /painel/login: qualquer conta ativa (atendente ou gerente) → pedidos e cardápio
// - /dashboard/login: só gerente → financeiro, equipe e histórico

const dadosConta = (u) => ({ id: u.id, nome: u.nome, email: u.email, papel: u.papel })

function rotaLogin(escopo, limite, podeEntrar) {
    return [
        limite,
        validar({ body: login }),
        tratar(async (req, res) => {
            const { usuario: email, senha } = req.validado.body
            const conta = await conferirLogin(email, senha)

            if (!conta || !podeEntrar(conta)) {
                await registrar(req, 'login.falhou', email, { tela: escopo }, conta ?? null)
                // Mesma mensagem para todos os casos: não revela se o e-mail existe
                return res.status(401).json({ error: 'Usuário ou senha incorretos' })
            }

            await conta.update({ ultimoAcesso: new Date() })
            await registrar(req, 'login', escopo, null, conta)
            res.json({ token: emitirToken(conta, escopo), usuario: dadosConta(conta) })
        })
    ]
}

router.post('/painel/login', ...rotaLogin('painel', limiteLoginPainel, () => true))
router.post('/dashboard/login', ...rotaLogin('dashboard', limiteLoginDashboard, (c) => c.papel === 'gerente'))

// Quem está logado (para mostrar o nome no topo do painel)
router.get('/conta', autenticarEquipe, (req, res) => {
    res.json(dadosConta(req.usuario))
})

// Trocar a própria senha. Derruba os outros logins da pessoa e devolve um token novo para esta tela.
router.post('/conta/senha', limiteLoginPainel, autenticarEquipe, validar({ body: trocarSenha }), tratar(async (req, res) => {
    const { atual, nova } = req.validado.body
    if (!(await bcrypt.compare(atual, req.usuario.senhaHash))) {
        return res.status(400).json({ error: 'A senha atual não confere' })
    }
    if (atual === nova) {
        return res.status(400).json({ error: 'A senha nova precisa ser diferente da atual' })
    }
    await req.usuario.update({ senhaHash: await gerarHash(nova), versaoToken: req.usuario.versaoToken + 1 })
    await registrar(req, 'conta.trocar_senha', req.usuario.email)
    res.json({ token: emitirToken(req.usuario, req.escopo) })
}))

module.exports = router
