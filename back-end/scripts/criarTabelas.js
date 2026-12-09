// Uso (dentro da pasta back-end):  npm run db:criar
// - Cria as tabelas que ainda não existem.
// - Cardápio vazio: coloca o cardápio inicial (src/cardapioInicial.json).
// - Sem nenhuma conta: cria o primeiro gerente (GERENTE_USUARIO/GERENTE_SENHA) e, se houver,
//   o primeiro atendente (PAINEL_USUARIO/PAINEL_SENHA). Depois disso, as contas são cuidadas
//   pelo gerente no dashboard e essas variáveis podem sair do .env.
// Não apaga nem altera nada que já exista.

require('dotenv').config({ path: require('path').resolve(__dirname, '../.env'), quiet: true })
const sequelize = require('../src/database')
const { ItemCardapio, Usuario } = require('../src/models')
const { novoUsuario } = require('../src/esquemas')
const { gerarHash } = require('../src/contas')
const inicial = require('../src/cardapioInicial.json')

const producao = process.env.NODE_ENV === 'production'

async function criarConta(nome, email, senha, papel) {
    const conferido = novoUsuario.safeParse({ nome, email, senha, papel })
    if (!conferido.success) {
        const motivo = conferido.error.issues[0].message
        // Em produção, senha fraca não entra. No computador, só avisa.
        if (producao) throw new Error(`Conta ${email} não criada: ${motivo}`)
        console.warn(`⚠️  ${email}: ${motivo} (aceito só porque não é produção)`)
    }
    await Usuario.create({ nome, email: email.trim().toLowerCase(), papel, senhaHash: await gerarHash(senha) })
    console.log(`Conta criada: ${email} (${papel})`)
}

async function criar() {
    await sequelize.sync()
    console.log('Tabelas prontas.')

    if ((await ItemCardapio.count()) === 0) {
        const ordem = {}
        await ItemCardapio.bulkCreate(
            inicial.itens.map(({ desc, ...i }) => ({ ...i, descricao: desc, ordem: (ordem[i.categoria] = (ordem[i.categoria] ?? 0) + 1) }))
        )
        console.log(`Cardápio inicial criado (${inicial.itens.length} itens).`)
    } else {
        console.log('O cardápio já tem itens: nada foi alterado.')
    }

    if ((await Usuario.count()) === 0) {
        const { GERENTE_USUARIO, GERENTE_SENHA, PAINEL_USUARIO, PAINEL_SENHA } = process.env
        if (!GERENTE_USUARIO || !GERENTE_SENHA) {
            throw new Error('Nenhuma conta no banco: defina GERENTE_USUARIO e GERENTE_SENHA no .env para criar o primeiro gerente')
        }
        await criarConta('Gerente', GERENTE_USUARIO, GERENTE_SENHA, 'gerente')
        if (PAINEL_USUARIO && PAINEL_SENHA) await criarConta('Atendente', PAINEL_USUARIO, PAINEL_SENHA, 'atendente')
    } else {
        console.log('Já existem contas: nada foi alterado.')
    }
}

criar()
    .catch((error) => {
        console.error('Erro ao preparar o banco:', error.message)
        process.exitCode = 1
    })
    .finally(() => sequelize.close())
