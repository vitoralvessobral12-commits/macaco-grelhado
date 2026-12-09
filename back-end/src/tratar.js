// Erro esperado de regra de negócio (ex.: "já existem 5 destaques"): vira resposta com status e mensagem.
class ErroApi extends Error {
    constructor(status, mensagem) {
        super(mensagem)
        this.status = status
    }
}

// Envolve rotas assíncronas: ErroApi vira resposta; o resto vai para o tratamento geral de erros
// (que responde só "Erro interno" e registra o detalhe no log do servidor).
const tratar = (fn) => async (req, res, next) => {
    try {
        await fn(req, res, next)
    } catch (error) {
        if (error instanceof ErroApi) return res.status(error.status).json({ error: error.message })
        next(error)
    }
}

module.exports = { ErroApi, tratar }
