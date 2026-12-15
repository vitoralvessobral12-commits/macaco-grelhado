import { useEffect, useState } from 'react'
import type { ComponentType, SVGProps } from 'react'
import { IconeBurger, IconeChama, IconeConversa, IconeEstrela, IconeInstagram, IconeLink, IconeMacaco, IconePino, IconeSeta } from '../components/Icones'
import { linkCardapio } from '../config'
import { LOJA } from '../data/loja'
import { ToastProvider, useToast } from '../components/Toast'
import { copiarTexto, observarRevelar, registrarEvento, usePagina } from '../ui'
import './landing.css'

// /links: página para a bio do Instagram (estilo "linktree").
type Link = { id: string; icone: ComponentType<SVGProps<SVGSVGElement>>; fundo: string; titulo: string; texto: string; href: string; externo?: boolean; principal?: boolean; evento?: string }

const LINKS: Link[] = [
  { id: 'pedir', icone: IconeBurger, fundo: '#111', titulo: 'Fazer meu pedido', texto: 'Cardápio com fotos e pedido pelo celular', href: linkCardapio(), principal: true },
  { id: 'combos', icone: IconeChama, fundo: '#3a2a12', titulo: 'Combos e promoções', texto: 'Economize no combo', href: linkCardapio('/cardapio#combos') },
  { id: 'whatsapp', icone: IconeConversa, fundo: '#124a2a', titulo: 'Falar no WhatsApp', texto: LOJA.telefoneExibicao, href: LOJA.whatsappUrl, externo: true, evento: 'clique_whatsapp' },
  { id: 'rota', icone: IconePino, fundo: '#12324a', titulo: 'Como chegar', texto: LOJA.endereco, href: LOJA.mapsUrl, externo: true },
  { id: 'avaliar', icone: IconeEstrela, fundo: '#4a3a12', titulo: 'Avaliar no Google', texto: 'Leva menos de 1 minuto', href: LOJA.avaliacaoUrl, externo: true },
  { id: 'site', icone: IconeMacaco, fundo: '#3a1a12', titulo: 'Conheça o Macaco', texto: 'Nossa história e o que nos faz diferentes', href: '/' },
  { id: 'instagram', icone: IconeInstagram, fundo: '#3a123a', titulo: 'Instagram', texto: LOJA.instagramUser, href: LOJA.instagramUrl, externo: true },
]

function Links() {
  usePagina('Links · Macaco Grelhado', 'Peça pelo cardápio, fale no WhatsApp, veja como chegar e avalie o Macaco Grelhado no Google.')
  const toast = useToast()
  const [abrindo, setAbrindo] = useState<string | null>(null) // feedback na hora do clique (Doherty: < 400ms)

  useEffect(() => observarRevelar(), [])
  // Voltou para a aba (ex.: depois do WhatsApp abrir): tira o "Abrindo…"
  useEffect(() => {
    const voltar = () => setAbrindo(null)
    window.addEventListener('focus', voltar)
    window.addEventListener('pageshow', voltar)
    return () => {
      window.removeEventListener('focus', voltar)
      window.removeEventListener('pageshow', voltar)
    }
  }, [])

  const copiar = async () => {
    if (await copiarTexto(window.location.href)) toast({ texto: 'Link copiado' })
    else toast({ texto: 'Não deu para copiar o link', tipo: 'erro' })
  }

  return (
    <main className="links">
      <img src="/fotos/logo.webp" alt="Macaco Grelhado" width={120} height={120} className="links-logo revelar" />
      <h1 className="display revelar">Macaco Grelhado</h1>
      <p className="links-bio revelar">Hambúrguer de verdade desde {LOJA.desde} · Centro, Sobral</p>

      <nav className="links-lista" aria-label="Links do Macaco Grelhado">
        {LINKS.map((l) => (
          <a
            key={l.id}
            href={l.href}
            className={`lk revelar${l.principal ? ' principal' : ''}${abrindo === l.id ? ' abrindo' : ''}`}
            {...(l.externo && { target: '_blank', rel: 'noopener' })}
            onClick={() => {
              setAbrindo(l.id)
              registrarEvento(l.evento ?? 'clique_link', { link: l.id })
              window.setTimeout(() => setAbrindo((a) => (a === l.id ? null : a)), 2500)
            }}
          >
            <span className="lk-ic" style={{ background: l.fundo }} aria-hidden="true"><l.icone /></span>
            <span className="lk-texto">
              {l.titulo}
              <small>{abrindo === l.id ? 'Abrindo…' : l.texto}</small>
            </span>
            <IconeSeta className="lk-seta" />
          </a>
        ))}
      </nav>

      <button type="button" className="lk-copiar revelar" onClick={copiar}><IconeLink className="lk-copiar-ic" /> Copiar link desta página</button>
      <p className="links-rodape">{LOJA.horario}</p>
    </main>
  )
}

export default function LinksPage() {
  return (
    <ToastProvider>
      <Links />
    </ToastProvider>
  )
}
