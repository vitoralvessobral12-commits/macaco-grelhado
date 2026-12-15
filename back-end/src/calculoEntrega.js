const { bairroAtendido } = require('./entrega')
const { bairrosDaRua, normalizar } = require('./enderecos')
const { fretePorDistancia } = require('./frete')

// Calcula a entrega de um endereço. Usado na consulta do site (/frete) e de novo na hora do pedido
// (o valor da consulta não é confiado: o pedido sempre recalcula).
// 1. Confere no ViaCEP se a rua é mesmo do bairro informado.
// 2. Bairro da tabela (entrega.js): frete fixo.
// 3. Outro bairro: frete pela distância (frete.js), até 15 km.
// Resultado: { ok: true, bairro, frete, modo: 'bairro' | 'distancia', km? } ou { ok: false, erro }
async function calcularEntrega(endereco, bairroInformado) {
    const daRua = await bairrosDaRua(endereco)
    if (daRua && !daRua.some((b) => normalizar(b) === normalizar(bairroInformado))) {
        return { ok: false, erro: `Essa rua fica no bairro ${daRua.join(' / ')}. Escolha a rua de novo na lista.` }
    }
    const nomeBairro = daRua?.find((b) => normalizar(b) === normalizar(bairroInformado)) ?? bairroInformado

    const tabela = bairroAtendido(nomeBairro)
    if (tabela) return { ok: true, bairro: tabela.nome, frete: tabela.frete, modo: 'bairro' }

    const distancia = await fretePorDistancia(endereco, nomeBairro)
    if (!distancia.ok) return distancia
    return { ok: true, bairro: nomeBairro, frete: distancia.frete, km: distancia.km, modo: 'distancia' }
}

module.exports = { calcularEntrega }
