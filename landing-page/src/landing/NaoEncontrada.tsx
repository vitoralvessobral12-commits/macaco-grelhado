import { linkCardapio } from '../config'
import { usePagina } from '../ui'
import './landing.css'

// Página 404 do site: qualquer endereço que não existe.
export default function NaoEncontrada() {
  usePagina('Página não encontrada · Macaco Grelhado', 'Essa página não existe. Volte para o cardápio do Macaco Grelhado.')
  return (
    <main className="wrap nao-encontrada">
      <img src="/fotos/logo.webp" alt="" width={120} height={120} className="nf-logo" />
      <p className="nf-codigo display">404</p>
      <h1 className="display">Esse macaco fugiu da grelha</h1>
      <p>A página que você procurou não existe ou mudou de lugar.</p>
      <a href={linkCardapio()} className="btn btn-primary">Voltar ao cardápio</a>
      <a href="/" className="btn btn-ghost">Ir para o início</a>
    </main>
  )
}
