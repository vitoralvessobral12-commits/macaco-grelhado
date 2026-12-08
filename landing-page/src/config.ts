// Endereço do site do cardápio (projeto separado).
// Em produção: defina VITE_URL_CARDAPIO no Vercel (ex.: https://cardapio.macacogrelhado.com.br).
// Em desenvolvimento: usa o mesmo computador na porta 5181, o que funciona também pelo celular na rede local.
export const URL_CARDAPIO = (
  import.meta.env.VITE_URL_CARDAPIO ||
    // Só em desenvolvimento cai no mesmo computador; em produção a variável é obrigatória
    (import.meta.env.DEV ? `${window.location.protocol}//${window.location.hostname}:5181` : '')
).replace(/\/$/, '')

export const linkCardapio = (caminho = '/cardapio') => `${URL_CARDAPIO}${caminho}`

// Endereço da API (back-end), para buscar os destaques escolhidos pela loja no painel.
// Em produção: defina VITE_URL_API no Vercel. Em desenvolvimento: mesmo computador na porta 4002.
export const URL_API = (
  import.meta.env.VITE_URL_API ||
    (import.meta.env.DEV ? `${window.location.protocol}//${window.location.hostname}:4002` : '')
).replace(/\/$/, '')
