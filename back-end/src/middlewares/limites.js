const { rateLimit } = require('express-rate-limit')
const { LimiteNoBanco } = require('./limiteNoBanco')

// Limite de requisições por IP (rate limiting).
const QUINZE_MIN = 15 * 60 * 1000

const resposta = (mensagem) => ({ error: mensagem })

// Geral: fica na memória (é só contra enxurrada; o painel consulta muito e não vale ir ao banco a cada vez).
// Folgado, porque o painel consulta os pedidos a cada 2 s (~450 por 15 min)
// e o cliente acompanha o pedido a cada 3 s.
const consultaComanda = (req) => req.method === 'GET' && req.path.startsWith('/comandas/')
const limiteGeral = rateLimit({
    windowMs: QUINZE_MIN,
    limit: 1000,
    skip: consultaComanda,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: resposta('Muitas requisições. Espere alguns minutos e tente de novo.')
})

// Celulares nas mesas: consultam a comanda a cada poucos segundos e dividem o Wi-Fi da loja (mesmo IP).
// Têm um limite só deles, para um salão cheio não bloquear a loja.
const limiteConsultaComanda = rateLimit({
    windowMs: QUINZE_MIN,
    limit: 8000,
    skip: (req) => !consultaComanda(req),
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: resposta('Muitas requisições. Espere alguns minutos e tente de novo.')
})

// Login: 10 tentativas ERRADAS a cada 15 min por IP.
// Um contador para cada tela, para erros no painel não bloquearem o login do gerente.
const criarLimiteLogin = (nome) =>
    rateLimit({
        store: new LimiteNoBanco(nome),
        passOnStoreError: true, // banco fora do ar: não trava a loja por causa do contador
        windowMs: QUINZE_MIN,
        limit: 10,
        skipSuccessfulRequests: true,
        standardHeaders: 'draft-8',
        legacyHeaders: false,
        message: resposta('Muitas tentativas de login. Espere 15 minutos e tente de novo.')
    })
const limiteLoginPainel = criarLimiteLogin('login-painel')
const limiteLoginDashboard = criarLimiteLogin('login-dashboard')

// Novos pedidos: evita alguém encher o painel da loja com pedidos falsos
const limitePedidos = rateLimit({
    store: new LimiteNoBanco('pedidos'),
    passOnStoreError: true,
    windowMs: QUINZE_MIN,
    limit: 15,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: resposta('Muitos pedidos seguidos. Se precisar, chame a loja no WhatsApp.')
})

// Exclusão de dados (LGPD): poucas por IP, para ninguém ficar testando chaves
const limiteExclusao = rateLimit({
    store: new LimiteNoBanco('exclusao'),
    passOnStoreError: true,
    windowMs: QUINZE_MIN,
    limit: 10,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: resposta('Muitas tentativas. Espere alguns minutos ou chame a loja no WhatsApp.')
})

// Consulta de frete: usa serviços de mapa gratuitos de fora, então tem limite por IP
const limiteFrete = rateLimit({
    store: new LimiteNoBanco('frete'),
    passOnStoreError: true,
    windowMs: QUINZE_MIN,
    limit: 40,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: resposta('Muitas consultas de entrega. Espere alguns minutos e tente de novo.')
})

// Mesas: no salão, todos os clientes usam o mesmo Wi-Fi (mesmo IP). Por isso o limite
// conta por mesa e por comanda, e não por IP (senão um sábado cheio bloquearia a loja).
// Estes limites rodam DEPOIS de conferir o código do QR ou a chave da comanda: quem não tem
// o código não consegue gastar o limite e travar a mesa dos outros.
// Abrir comanda: até 30 por mesa a cada 15 min.
const limiteComandas = rateLimit({
    store: new LimiteNoBanco('comandas'),
    passOnStoreError: true,
    windowMs: QUINZE_MIN,
    limit: 30,
    keyGenerator: (req) => `mesa:${req.mesa.id}`,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: resposta('Muitas tentativas nesta mesa. Chame o garçom.')
})

// PIN para entrar na comanda de alguém: 10 erros por mesa a cada 15 min (são 10 mil combinações,
// e acertar só envia o pedido: quem abriu a comanda ainda precisa aceitar).
// Só trava a entrada de gente nova; quem já está numa comanda continua pedindo.
const limitePin = rateLimit({
    store: new LimiteNoBanco('pin-comanda'),
    passOnStoreError: true,
    windowMs: QUINZE_MIN,
    limit: 10,
    skipSuccessfulRequests: true,
    keyGenerator: (req) => `pin-mesa:${req.mesa.id}`,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: resposta('Muitos PINs errados. Espere 15 minutos ou abra a sua comanda.')
})

// Pedidos pela comanda: até 20 envios por comanda a cada 15 min
const limitePedidosMesa = rateLimit({
    store: new LimiteNoBanco('pedidos-mesa'),
    passOnStoreError: true,
    windowMs: QUINZE_MIN,
    limit: 20,
    keyGenerator: (req) => `comanda:${req.comanda.id}`,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: resposta('Muitos pedidos seguidos nesta comanda. Chame o garçom.')
})

module.exports = { limiteComandas, limitePin, limitePedidosMesa, limiteFrete, limiteGeral, limiteConsultaComanda, limiteLoginPainel, limiteLoginDashboard, limitePedidos, limiteExclusao }
