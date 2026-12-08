const fs = require('fs')
const path = require('path')
const crypto = require('crypto')
const inicial = require('./cardapioInicial.json')

// Cardápio editável pelo painel (itens, preços, fotos e destaques).
// - Publicado: guarda no Vercel Blob (BLOB_READ_WRITE_TOKEN), que não se perde quando o Render reinicia.
// - No computador (sem o token): guarda em data/cardapio.json e as fotos em data/fotos/.
// Na primeira vez, começa com o cardápio de src/cardapioInicial.json.

const usarBlob = !!process.env.BLOB_READ_WRITE_TOKEN
const blob = usarBlob ? require('@vercel/blob') : null

const PASTA = path.resolve(__dirname, '../data')
const ARQUIVO_LOCAL = path.join(PASTA, 'cardapio.json')
const PASTA_FOTOS = path.join(PASTA, 'fotos')
const CAMINHO_BLOB = 'cardapio/cardapio.json'

let cache = null // o cardápio fica na memória; só lê do armazenamento ao subir o servidor
let fila = Promise.resolve() // gravações uma de cada vez, para uma não apagar a outra

const copia = (c) => JSON.parse(JSON.stringify(c))

async function carregar() {
    if (usarBlob) {
        try {
            // useCache: false = lê direto da origem, sem a cópia antiga do CDN
            const r = await blob.get(CAMINHO_BLOB, { access: 'public', useCache: false })
            if (r?.statusCode === 200) return JSON.parse(await new Response(r.stream).text())
        } catch (error) {
            if (!(error instanceof blob.BlobNotFoundError)) throw error
        }
        return copia(inicial)
    }
    try {
        return JSON.parse(fs.readFileSync(ARQUIVO_LOCAL, 'utf8'))
    } catch {
        return copia(inicial)
    }
}

async function lerCardapio() {
    cache ??= await carregar()
    return cache
}

// Recebe uma função que altera o cardápio; grava e devolve o resultado dela.
function alterarCardapio(alterar) {
    const tarefa = fila.then(async () => {
        const novo = copia(await lerCardapio())
        const resultado = alterar(novo)
        if (usarBlob) {
            await blob.put(CAMINHO_BLOB, JSON.stringify(novo), {
                access: 'public',
                contentType: 'application/json',
                addRandomSuffix: false,
                allowOverwrite: true,
                cacheControlMaxAge: 60
            })
        } else {
            fs.mkdirSync(PASTA, { recursive: true })
            fs.writeFileSync(ARQUIVO_LOCAL, JSON.stringify(novo, null, 2))
        }
        cache = novo
        return resultado
    })
    fila = tarefa.catch(() => {}) // um erro não trava as próximas gravações
    return tarefa
}

// Guarda uma foto já conferida e devolve o endereço público dela.
// baseLocal: endereço do próprio servidor, usado só sem o Vercel Blob.
async function salvarFoto(dados, tipo, baseLocal) {
    const extensao = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[tipo]
    const nome = `${crypto.randomBytes(12).toString('hex')}.${extensao}`
    if (usarBlob) {
        const r = await blob.put(`fotos/${nome}`, dados, { access: 'public', contentType: tipo, addRandomSuffix: false })
        return r.url
    }
    fs.mkdirSync(PASTA_FOTOS, { recursive: true })
    fs.writeFileSync(path.join(PASTA_FOTOS, nome), dados)
    return `${baseLocal}/fotos-enviadas/${nome}`
}

module.exports = { lerCardapio, alterarCardapio, salvarFoto, usarBlob, PASTA_FOTOS }
