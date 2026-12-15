// Confere no ViaCEP (base dos Correios) em que bairro fica a rua do pedido.
// Assim o cliente não escolhe "Centro" (frete mais barato) com uma rua de outro bairro.
// Se o ViaCEP estiver fora do ar ou não conhecer a rua, não dá para conferir: o pedido segue
// (a loja ainda vê o endereço completo no painel). Nunca trava a loja por causa de um serviço de fora.

const normalizar = (t) => String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim().toLowerCase()

// "Rua X, 120" → "Rua X"
const soRua = (endereco) => String(endereco).replace(/[,\s]+\d+[a-zA-Z]?\s*$/, '').trim()

// Bairros em que a rua existe em Sobral, ou null se não deu para saber
async function bairrosDaRua(endereco) {
    const rua = soRua(endereco)
    if (rua.length < 3) return null
    try {
        const resposta = await fetch(`https://viacep.com.br/ws/CE/Sobral/${encodeURIComponent(rua)}/json/`, {
            signal: AbortSignal.timeout(3000)
        })
        if (!resposta.ok) return null
        const lista = await resposta.json()
        if (!Array.isArray(lista)) return null
        // O ViaCEP devolve ruas "parecidas": só vale a que tem exatamente o mesmo nome
        const mesmas = lista.filter((r) => r.logradouro && normalizar(r.logradouro) === normalizar(rua) && r.bairro)
        if (!mesmas.length) return null
        return [...new Set(mesmas.map((r) => r.bairro))]
    } catch {
        return null
    }
}

module.exports = { bairrosDaRua, normalizar }
