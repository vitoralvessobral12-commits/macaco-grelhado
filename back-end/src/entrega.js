// Bairros atendidos e taxa de entrega. É ESTA tabela que vale: o frete do pedido é calculado aqui,
// nunca o valor que vem do navegador (senão dava para pedir entrega com frete R$ 0).
// Valores de EXEMPLO: confirmar com a loja. Mantenha igual a cardapio/src/data/entrega.ts (lista que o cliente vê).

const BAIRROS = [
    { nome: 'Centro', frete: 4 },
    { nome: 'Alto da Brasília', frete: 6 },
    { nome: 'Campo dos Velhos', frete: 6 },
    { nome: 'Derby', frete: 6 },
    { nome: 'Dom Expedito', frete: 7 },
    { nome: 'Pedrinhas', frete: 7 },
    { nome: 'Junco', frete: 8 },
    { nome: 'Sumaré', frete: 8 },
    { nome: 'Cohab II', frete: 9 },
    { nome: 'Expectativa', frete: 9 }
]

// "Alto da Brasília" = "alto da brasilia" (sem acento e sem maiúsculas)
const normalizar = (t) => String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase()

// Devolve o bairro da tabela (com o nome certinho e a taxa) ou null se a loja não entrega lá
function bairroAtendido(nome) {
    const n = normalizar(nome)
    return BAIRROS.find((b) => normalizar(b.nome) === n) ?? null
}

module.exports = { BAIRROS, bairroAtendido }
