// Frete por distância, para bairros que NÃO estão na tabela de entrega.js.
// Regra da loja: até 5 km, R$ 8; cada km a mais, + R$ 2 (km quebrado conta inteiro: 12,3 km = 13 km).
// Entrega até 15 km da loja. Exemplo: 12 km → R$ 8 + 7 × R$ 2 = R$ 22.
//
// Como mede: acha o endereço no mapa (OpenStreetMap / Nominatim) e calcula o caminho pelas ruas
// (serviço de rotas OSRM). Se o serviço de rotas falhar, usa a linha reta como reserva.
// Os dois são gratuitos e sem chave. É o SERVIDOR que calcula: o valor do navegador não vale.

const LOJA = { lat: -3.6872313, lon: -40.344236 } // R. Oriano Mendes, 217 – Centro
const REGRA = { kmBase: 5, valorBase: 8, porKm: 2, kmMaximo: 15 }

const AGENTE = 'cardapio-delivery/1.0' // o Nominatim pede um nome de aplicativo em cada busca
const TEMPO_MAXIMO = 4000

// Valor do frete para uma distância em km, ou null se passa do limite
function valorPorDistancia(km) {
    if (km > REGRA.kmMaximo) return null
    const kmCobrados = Math.max(Math.ceil(km - 1e-9), 0)
    return REGRA.valorBase + Math.max(kmCobrados - REGRA.kmBase, 0) * REGRA.porKm
}

// Linha reta entre dois pontos (fórmula de Haversine), em km
function linhaReta(a, b) {
    const rad = (g) => (g * Math.PI) / 180
    const dLat = rad(b.lat - a.lat)
    const dLon = rad(b.lon - a.lon)
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2
    return 6371 * 2 * Math.asin(Math.sqrt(h))
}

async function buscarJson(url, cabecalhos = {}) {
    const resposta = await fetch(url, { headers: cabecalhos, signal: AbortSignal.timeout(TEMPO_MAXIMO) })
    if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`)
    return resposta.json()
}

// Endereço → coordenadas. Tenta a rua com número, a rua sem número e, por último, o centro do bairro.
async function localizar(endereco, bairro) {
    const m = String(endereco).match(/^(.*?)[,\s]+(\d+[a-zA-Z]?)\s*$/)
    const rua = (m ? m[1] : endereco).trim()
    const tentativas = [
        m && { street: `${m[2]} ${rua}`, city: 'Sobral', state: 'Ceará' },
        rua.length >= 3 && { street: rua, city: 'Sobral', state: 'Ceará' },
        bairro && { q: `${bairro}, Sobral, Ceará` }
    ].filter(Boolean)
    for (const busca of tentativas) {
        const params = new URLSearchParams({ ...busca, countrycodes: 'br', format: 'json', limit: '1' })
        try {
            const [achado] = await buscarJson(`https://nominatim.openstreetmap.org/search?${params}`, { 'User-Agent': AGENTE, 'Accept-Language': 'pt-BR' })
            if (achado) return { lat: Number(achado.lat), lon: Number(achado.lon) }
        } catch {
            // tenta a próxima forma
        }
    }
    return null
}

// Distância pelas ruas, em km (ou pela linha reta, se o serviço de rotas falhar)
async function distanciaAteLoja(destino) {
    try {
        const dados = await buscarJson(
            `https://router.project-osrm.org/route/v1/driving/${LOJA.lon},${LOJA.lat};${destino.lon},${destino.lat}?overview=false`
        )
        const metros = dados?.routes?.[0]?.distance
        if (dados.code === 'Ok' && Number.isFinite(metros)) return { km: metros / 1000, pelasRuas: true }
    } catch {
        // segue para a linha reta
    }
    return { km: linhaReta(LOJA, destino), pelasRuas: false }
}

// Guarda os cálculos por 1 h: o mesmo endereço não busca de novo (e respeita o limite do serviço gratuito)
const memoria = new Map()
const UMA_HORA = 3_600_000

// Resultado: { ok: true, km, frete, pelasRuas } ou { ok: false, erro }
async function fretePorDistancia(endereco, bairro) {
    const chave = `${endereco}|${bairro}`.toLowerCase()
    const guardado = memoria.get(chave)
    if (guardado && guardado.ate > Date.now()) return guardado.resultado

    const destino = await localizar(endereco, bairro)
    let resultado
    if (!destino) {
        resultado = { ok: false, erro: 'Não achamos esse endereço no mapa para calcular a entrega. Confira a rua ou chame a loja no WhatsApp.' }
    } else {
        const { km, pelasRuas } = await distanciaAteLoja(destino)
        const frete = valorPorDistancia(km)
        const kmTexto = km.toFixed(1).replace('.', ',')
        resultado = frete === null
            ? { ok: false, erro: `Esse endereço fica a ${kmTexto} km da loja, e entregamos até ${REGRA.kmMaximo} km. Você pode retirar na loja.` }
            : { ok: true, km: Math.round(km * 10) / 10, frete, pelasRuas }
    }
    if (memoria.size > 500) memoria.clear()
    memoria.set(chave, { ate: Date.now() + UMA_HORA, resultado })
    return resultado
}

module.exports = { REGRA, valorPorDistancia, fretePorDistancia, linhaReta }
