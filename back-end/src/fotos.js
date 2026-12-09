const fs = require('fs')
const path = require('path')
const crypto = require('crypto')

// Fotos do cardápio enviadas pelo painel.
// - Publicado: Vercel Blob (BLOB_READ_WRITE_TOKEN), que não se perde quando o servidor reinicia.
// - No computador (sem o token): pasta data/fotos/, servida em /fotos-enviadas.

const usarBlob = !!process.env.BLOB_READ_WRITE_TOKEN
const PASTA_FOTOS = path.resolve(__dirname, '../data/fotos')

const EXTENSAO = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }

// Confere o tipo REAL pelos primeiros bytes do arquivo (não confia no nome nem no cabeçalho)
function tipoReal(dados) {
    if (!Buffer.isBuffer(dados) || dados.length < 12) return null
    if (dados[0] === 0xff && dados[1] === 0xd8 && dados[2] === 0xff) return 'image/jpeg'
    if (dados.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png'
    if (dados.toString('ascii', 0, 4) === 'RIFF' && dados.toString('ascii', 8, 12) === 'WEBP') return 'image/webp'
    return null
}

// Guarda uma foto já conferida e devolve o endereço público dela.
// baseLocal: endereço do próprio servidor, usado só sem o Vercel Blob.
async function salvarFoto(dados, tipo, baseLocal) {
    const nome = `${crypto.randomBytes(12).toString('hex')}.${EXTENSAO[tipo]}`
    if (usarBlob) {
        const { put } = require('@vercel/blob')
        const r = await put(`fotos/${nome}`, dados, { access: 'public', contentType: tipo, addRandomSuffix: false })
        return r.url
    }
    fs.mkdirSync(PASTA_FOTOS, { recursive: true })
    fs.writeFileSync(path.join(PASTA_FOTOS, nome), dados)
    return `${baseLocal}/fotos-enviadas/${nome}`
}

module.exports = { tipoReal, salvarFoto, usarBlob, PASTA_FOTOS }
