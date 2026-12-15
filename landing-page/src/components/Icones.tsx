// Ícones próprios em SVG (traço de 2px, herdam a cor do texto). Nada de emoji como ícone.
import type { ReactNode, SVGProps } from 'react'

function Icone({ children, ...props }: SVGProps<SVGSVGElement> & { children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      {children}
    </svg>
  )
}

export function IconeWhatsApp() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.3 14.2c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .1-3.3-.8-2.8-1.1-4.5-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.8s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.2.1.4 0 .5l-.3.5-.4.4c-.1.1-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.3 2.4 1.5.3.1.5.1.6-.1l.9-1c.2-.3.4-.2.7-.1l1.9.9c.3.1.5.2.5.3.1.2.1.7-.1 1.3z" />
    </svg>
  )
}

export function Estrelas() {
  return (
    <span className="estrelas" aria-hidden="true">
      {Array.from({ length: 5 }).map((_, i) => (
        <svg key={i} viewBox="0 0 24 24" fill="currentColor">
          <path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z" />
        </svg>
      ))}
    </span>
  )
}

export const IconeChama = (p: SVGProps<SVGSVGElement>) => (
  <Icone {...p}>
    <path d="M12 2.5c.8 3.2 4.8 5.2 4.8 10.2a4.8 4.8 0 0 1-9.6 0c0-2.3 1.1-3.9 2.3-5 .1 2.1 1 3.3 2.2 3.5-.4-3.4.2-6 .3-8.7z" />
  </Icone>
)

export const IconeBurger = (p: SVGProps<SVGSVGElement>) => (
  <Icone {...p}>
    <path d="M4 10.5C4 6.9 7.6 4.5 12 4.5s8 2.4 8 6z" />
    <path d="M3 14c1.5 0 1.5-1 3-1s1.5 1 3 1 1.5-1 3-1 1.5 1 3 1 1.5-1 3-1 1.5 1 3 1" />
    <path d="M4.5 17h15a0 0 0 0 1 0 0 2.5 2.5 0 0 1-2.5 2.5h-10A2.5 2.5 0 0 1 4.5 17z" />
    <path d="M9 7.5h.01M12 6.8h.01M15 7.5h.01" />
  </Icone>
)

export const IconePino = (p: SVGProps<SVGSVGElement>) => (
  <Icone {...p}>
    <path d="M12 21.5s-7-6.3-7-11.7a7 7 0 0 1 14 0c0 5.4-7 11.7-7 11.7z" />
    <circle cx="12" cy="9.8" r="2.6" />
  </Icone>
)

export const IconeMoto = (p: SVGProps<SVGSVGElement>) => (
  <Icone {...p}>
    <circle cx="5.5" cy="17" r="2.8" />
    <circle cx="18.5" cy="17" r="2.8" />
    <path d="M8.3 17h6.4l2.3-6.5h-3.5M14.7 17L12 10.5H8M4 10.5h4l1.3 3" />
    <path d="M17 10.5V7.5h2.5" />
  </Icone>
)

export const IconeGrelha = (p: SVGProps<SVGSVGElement>) => (
  <Icone {...p}>
    <path d="M3.5 10h17a8.5 8.5 0 0 1-17 0z" />
    <path d="M7 3.5c-.8 1 .8 2 0 3M12 3.5c-.8 1 .8 2 0 3M17 3.5c-.8 1 .8 2 0 3" />
    <path d="M7.5 17.5L6 21.5M16.5 17.5l1.5 4" />
  </Icone>
)

export const IconeInstagram = (p: SVGProps<SVGSVGElement>) => (
  <Icone {...p}>
    <rect x="3" y="3" width="18" height="18" rx="5" />
    <circle cx="12" cy="12" r="4" />
    <path d="M17.5 6.5h.01" />
  </Icone>
)

export const IconeSeta = (p: SVGProps<SVGSVGElement>) => (
  <Icone {...p}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </Icone>
)

export const IconeEstrela = (p: SVGProps<SVGSVGElement>) => (
  <Icone {...p}>
    <path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.1l-5.7 3.2 1.2-6.4-4.7-4.4 6.4-.8z" />
  </Icone>
)

export const IconeMacaco = (p: SVGProps<SVGSVGElement>) => (
  <Icone {...p}>
    <circle cx="12" cy="12" r="7" />
    <circle cx="4" cy="11" r="2" />
    <circle cx="20" cy="11" r="2" />
    <path d="M8.5 14.5c1 1.8 6 1.8 7 0" />
    <path d="M9.5 10.5h.01M14.5 10.5h.01" />
  </Icone>
)

// Separador da faixa: estrela de 4 pontas cheia
export const Brilho = (p: SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...p}>
    <path d="M12 1.5c.6 5.6 4.9 9.9 10.5 10.5-5.6.6-9.9 4.9-10.5 10.5C11.4 16.9 7.1 12.6 1.5 12 7.1 11.4 11.4 7.1 12 1.5z" />
  </svg>
)

export const IconeConversa = (p: SVGProps<SVGSVGElement>) => (
  <Icone {...p}>
    <path d="M20 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.2A8 8 0 1 1 20 12z" />
    <path d="M8.5 12h.01M12 12h.01M15.5 12h.01" />
  </Icone>
)

export const IconeLink = (p: SVGProps<SVGSVGElement>) => (
  <Icone {...p}>
    <path d="M10 13.5a4 4 0 0 0 5.7.3l3-3a4 4 0 0 0-5.7-5.7l-1.2 1.2" />
    <path d="M14 10.5a4 4 0 0 0-5.7-.3l-3 3a4 4 0 0 0 5.7 5.7l1.2-1.2" />
  </Icone>
)
