const express = require('express')
const router = express.Router()
const { Usuario, Registro } = require('./../models')
const { autenticarGerente } = require('./../middlewares/autenticar')
const { validar } = require('./../middlewares/validar')
const { paramsUsuario, novoUsuario, alterarUsuario, queryRegistros } = require('./../esquemas')
const { gerarHash, registrar, diferencas } = require('./../contas')
const { ErroApi, tratar } = require('./../tratar')

// Equipe (só gerente, pelo dashboard): criar contas, desativar, trocar senha e papel,
// e ver o histórico de alterações.

router.get('/dashboard/usuarios', autenticarGerente, tratar(async (req, res) => {
    const usuarios = await Usuario.findAll({ order: [['ativo', 'DESC'], ['papel', 'ASC'], ['nome', 'ASC']] })
    res.json(usuarios.map((u) => u.paraApi()))
}))

router.post('/dashboard/usuarios', autenticarGerente, validar({ body: novoUsuario }), tratar(async (req, res) => {
    const { nome, email, senha, papel } = req.validado.body
    if (await Usuario.findOne({ where: { email } })) {
        throw new ErroApi(409, 'Já existe uma conta com esse e-mail')
    }
    const usuario = await Usuario.create({ nome, email, papel, senhaHash: await gerarHash(senha) })
    await registrar(req, 'usuario.criar', email, { nome, papel })
    res.status(201).json(usuario.paraApi())
}))

router.patch('/dashboard/usuarios/:id', autenticarGerente, validar({ params: paramsUsuario, body: alterarUsuario }), tratar(async (req, res) => {
    const alvo = await Usuario.findByPk(req.validado.params.id)
    if (!alvo) throw new ErroApi(404, 'Conta não encontrada')

    const { nome, papel, ativo, senha } = req.validado.body
    const ehVoce = alvo.id === req.usuario.id

    // Proteções para a loja nunca ficar sem gerente
    if (ehVoce && (ativo === false || papel === 'atendente')) {
        throw new ErroApi(409, 'Você não pode desativar nem rebaixar a sua própria conta')
    }
    if (alvo.papel === 'gerente' && alvo.ativo && (ativo === false || papel === 'atendente')) {
        const gerentesAtivos = await Usuario.count({ where: { papel: 'gerente', ativo: true } })
        if (gerentesAtivos <= 1) throw new ErroApi(409, 'A loja precisa de pelo menos um gerente ativo')
    }

    const antes = alvo.paraApi()
    const mudancas = {
        ...(nome !== undefined && { nome }),
        ...(papel !== undefined && { papel }),
        ...(ativo !== undefined && { ativo }),
        ...(senha !== undefined && { senhaHash: await gerarHash(senha) })
    }
    // Senha nova, conta desativada ou papel diferente: derruba os logins dessa pessoa na hora
    if (senha !== undefined || ativo === false || (papel !== undefined && papel !== alvo.papel)) {
        mudancas.versaoToken = alvo.versaoToken + 1
    }
    await alvo.update(mudancas)

    const detalhes = diferencas(antes, alvo.paraApi(), ['nome', 'papel', 'ativo']) ?? {}
    if (senha !== undefined) detalhes.senha = 'trocada pelo gerente'
    await registrar(req, 'usuario.alterar', alvo.email, detalhes)
    res.json(alvo.paraApi())
}))

// Histórico de alterações, do mais novo para o mais antigo
router.get('/dashboard/registros', autenticarGerente, validar({ query: queryRegistros }), tratar(async (req, res) => {
    const registros = await Registro.findAll({ order: [['id', 'DESC']], limit: req.validado.query.limite })
    res.json(
        registros.map((r) => ({
            id: r.id,
            quando: new Date(r.createdAt).getTime(),
            quem: r.usuarioNome,
            acao: r.acao,
            alvo: r.alvo,
            detalhes: r.detalhes
        }))
    )
}))

module.exports = router
