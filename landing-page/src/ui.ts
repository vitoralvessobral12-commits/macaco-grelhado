import { useCallback, useEffect, useRef, useState } from 'react'

// Utilidades de movimento e de página, usadas por todas as telas do cardápio.
// Regra do projeto: animar só transform e opacity, e respeitar "reduzir movimento" do aparelho.

export const reduzido = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

// Liga as animações de entrada (o CSS só esconde os elementos .revelar quando <html> tem a classe "anim").
export function ligarAnimacoes() {
  if (!reduzido() && 'IntersectionObserver' in window) document.documentElement.classList.add('anim')
}

// Revela os elementos .revelar quando entram na tela, em cascata: 50ms entre um e outro, no máximo 8 por lote.
// Usa data-visivel (e não uma classe) para o React não apagar a marca ao renderizar de novo.
export function observarRevelar(raiz: ParentNode = document) {
  const alvos = Array.from(raiz.querySelectorAll<HTMLElement>('.revelar:not([data-visivel])'))
  if (!alvos.length) return () => {}
  if (!document.documentElement.classList.contains('anim')) {
    alvos.forEach((el) => el.setAttribute('data-visivel', ''))
    return () => {}
  }
  const obs = new IntersectionObserver(
    (entradas) => {
      entradas
        .filter((e) => e.isIntersecting)
        .forEach((e, i) => {
          const el = e.target as HTMLElement
          el.style.setProperty('--i', String(Math.min(i, 7)))
          el.setAttribute('data-visivel', '')
          obs.unobserve(el)
        })
    },
    { rootMargin: '0px 0px -6% 0px', threshold: 0.05 },
  )
  alvos.forEach((el) => obs.observe(el))
  return () => obs.disconnect()
}

// Esconde barras fixas ao rolar para baixo e mostra ao rolar para cima (ou ao chegar no fim da página).
export function useEsconderNoScroll(limite = 80) {
  const [oculto, setOculto] = useState(false)
  const travadoAte = useRef(0) // depois de "mostrar()", a rolagem não esconde por 1,5s (ex.: toque durante a inércia)
  useEffect(() => {
    let ultimo = window.scrollY
    let quadro = 0
    const medir = () => {
      quadro = 0
      const y = window.scrollY
      const delta = y - ultimo
      const noFim = window.innerHeight + y >= document.documentElement.scrollHeight - 40
      if (noFim || Date.now() < travadoAte.current) setOculto(false)
      else if (Math.abs(delta) >= 8) setOculto(delta > 0 && y > limite)
      if (Math.abs(delta) >= 8) ultimo = y
    }
    const aoRolar = () => {
      if (!quadro) quadro = requestAnimationFrame(medir)
    }
    window.addEventListener('scroll', aoRolar, { passive: true })
    return () => {
      window.removeEventListener('scroll', aoRolar)
      cancelAnimationFrame(quadro)
    }
  }, [limite])
  const mostrar = useCallback(() => {
    travadoAte.current = Date.now() + 1500
    setOculto(false)
  }, [])
  return [oculto, mostrar] as const
}

// Evento disparado quando um item "chega" no carrinho (a barra achata e estica).
export const EVENTO_CARRINHO = 'mg:carrinho-recebeu'
export const avisarCarrinho = () => window.dispatchEvent(new Event(EVENTO_CARRINHO))

// O item "voa" da foto até o carrinho em curva: o eixo X anda com ease-out e o Y com ease-in,
// em elementos separados, o que desenha um arco. Ao chegar, avisa a barra do carrinho.
export function voarParaCarrinho(origem: Element, foto?: string) {
  if (reduzido()) {
    avisarCarrinho()
    return
  }
  const alvo = document.querySelector('.barra-qtd')
  const a = origem.getBoundingClientRect()
  const b = alvo?.getBoundingClientRect()
  const x0 = a.left + a.width / 2
  const y0 = a.top + a.height / 2
  const x1 = b ? b.left + b.width / 2 : window.innerWidth / 2
  const y1 = b && b.top < window.innerHeight ? b.top + b.height / 2 : window.innerHeight - 40

  const eixoX = document.createElement('div')
  eixoX.className = 'voo'
  eixoX.style.left = `${x0}px`
  eixoX.style.top = `${y0}px`
  const bola = document.createElement('div')
  bola.className = 'voo-bola'
  if (foto) bola.style.backgroundImage = `url("${foto}")`
  eixoX.appendChild(bola)
  document.body.appendChild(eixoX)

  const duracao = 560
  eixoX.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${x1 - x0}px)` }], {
    duration: duracao,
    easing: 'cubic-bezier(.22,1,.36,1)',
    fill: 'forwards',
  })
  const queda = bola.animate(
    [
      { transform: 'translateY(0) scale(1)', opacity: 1 },
      { transform: `translateY(${y1 - y0}px) scale(.3)`, opacity: 0.85 },
    ],
    { duration: duracao, easing: 'cubic-bezier(.55,0,.85,.3)', fill: 'forwards' },
  )
  queda.finished
    .catch(() => undefined)
    .then(() => {
      eixoX.remove()
      avisarCarrinho()
    })
}

// Toque longo (500ms) em um ícone com data-dica mostra a dica no celular, que não tem hover.
export function ligarDicasNoToque() {
  let timer = 0
  const inicio = (e: TouchEvent) => {
    const el = (e.target as Element | null)?.closest<HTMLElement>('[data-dica]')
    if (!el) return
    timer = window.setTimeout(() => {
      el.classList.add('dica-on')
      window.setTimeout(() => el.classList.remove('dica-on'), 1500)
    }, 500)
  }
  const cancelar = () => clearTimeout(timer)
  document.addEventListener('touchstart', inicio, { passive: true })
  document.addEventListener('touchend', cancelar)
  document.addEventListener('touchmove', cancelar, { passive: true })
}

// Título e descrição de cada página (aparecem na aba e no Google).
export function usePagina(titulo: string, descricao?: string) {
  useEffect(() => {
    document.title = titulo
    if (descricao) document.querySelector('meta[name="description"]')?.setAttribute('content', descricao)
  }, [titulo, descricao])
}

// Eventos de uso (Vercel Web Analytics ou GA4, se estiverem ligados). Sem nenhum ligado, não faz nada.
type Rastreio = {
  va?: (tipo: 'event', dados: { name: string; data?: Record<string, string | number> }) => void
  gtag?: (tipo: 'event', nome: string, dados?: Record<string, string | number>) => void
}
export function registrarEvento(nome: string, dados?: Record<string, string | number>) {
  const w = window as unknown as Rastreio
  try {
    w.va?.('event', { name: nome, data: dados })
    w.gtag?.('event', nome, dados)
  } catch {
    /* analytics nunca pode quebrar a página */
  }
}

// Fotos locais (/fotos/x.jpg) têm versão WebP: "-p" (320px) para miniaturas e a normal para fotos grandes.
// Fotos enviadas pelo painel (Vercel Blob) seguem como estão.
export function fotoOtimizada(url: string, miniatura = false) {
  const m = /^\/fotos\/([\w-]+)\.(jpe?g|png)$/.exec(url)
  return m ? `/fotos/${m[1]}${miniatura ? '-p' : ''}.webp` : url
}

// srcset das fotos locais: o navegador escolhe a miniatura (320px) ou a normal (750px) pelo tamanho na tela.
export function fotoSrcSet(url: string) {
  const m = /^\/fotos\/([\w-]+)\.(jpe?g|png)$/.exec(url)
  return m ? `/fotos/${m[1]}-p.webp 320w, /fotos/${m[1]}.webp 750w` : undefined
}

// Copia um texto. Usa a API moderna e, se o navegador recusar (aba sem foco, celular antigo), o jeito antigo.
export async function copiarTexto(texto: string) {
  try {
    await navigator.clipboard.writeText(texto)
    return true
  } catch {
    const campo = document.createElement('textarea')
    campo.value = texto
    campo.setAttribute('readonly', '')
    campo.style.position = 'fixed'
    campo.style.opacity = '0'
    document.body.appendChild(campo)
    campo.select()
    const copiou = document.execCommand('copy')
    campo.remove()
    return copiou
  }
}

// Inclinação 3D com o mouse (só em computador; no celular o 3D vem da rolagem).
// - Hero: a cena inteira inclina e as camadas (em profundidades diferentes) se separam.
// - Cards [data-tilt]: inclinam para o lado do mouse, com um reflexo de luz acompanhando.
export function ligarTilt(hero: HTMLElement | null) {
  if (reduzido() || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return () => {}
  const desligar: (() => void)[] = []

  const seguir = (area: HTMLElement, alvo: HTMLElement, maxX: number, maxY: number, prefixo: string) => {
    let quadro = 0
    const mover = (e: PointerEvent) => {
      const r = area.getBoundingClientRect()
      const x = (e.clientX - r.left) / r.width - 0.5
      const y = (e.clientY - r.top) / r.height - 0.5
      cancelAnimationFrame(quadro)
      quadro = requestAnimationFrame(() => {
        alvo.style.setProperty(`--${prefixo}x`, `${(-y * maxX).toFixed(2)}deg`)
        alvo.style.setProperty(`--${prefixo}y`, `${(x * maxY).toFixed(2)}deg`)
        alvo.style.setProperty('--gx', `${(x * 60).toFixed(1)}%`)
        alvo.style.setProperty('--gy', `${(y * 60).toFixed(1)}%`)
      })
    }
    const sair = () => {
      cancelAnimationFrame(quadro)
      alvo.style.setProperty(`--${prefixo}x`, '0deg')
      alvo.style.setProperty(`--${prefixo}y`, '0deg')
    }
    area.addEventListener('pointermove', mover)
    area.addEventListener('pointerleave', sair)
    desligar.push(() => {
      area.removeEventListener('pointermove', mover)
      area.removeEventListener('pointerleave', sair)
    })
  }

  const cena = hero?.querySelector<HTMLElement>('.hero-cena')
  if (hero && cena) seguir(hero, cena, 10, 16, 'r')
  document.querySelectorAll<HTMLElement>('[data-tilt]').forEach((card) => seguir(card, card, 9, 12, 't'))
  return () => desligar.forEach((f) => f())
}

// Rolagem suave da roda do mouse (computador): em vez de pular 100px por clique, a página desliza
// até o destino com inércia. No celular o dedo já rola suave, então não mexe. Desliga com "reduzir movimento".
export function ligarRolagemSuave() {
  if (reduzido() || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return
  let alvo = window.scrollY
  let rodando = false
  const ir = (y: number) => window.scrollTo({ top: y, behavior: 'instant' as ScrollBehavior })
  const passo = () => {
    const falta = alvo - window.scrollY
    if (Math.abs(falta) < 0.5) {
      ir(alvo)
      rodando = false
      return
    }
    ir(window.scrollY + falta * 0.11)
    requestAnimationFrame(passo)
  }
  // Algo dentro da página que rola sozinho (modal, lista, mapa)? Deixa o navegador cuidar.
  const rolaSozinho = (el: Element | null) => {
    for (; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
      const s = getComputedStyle(el)
      if (/(auto|scroll)/.test(s.overflowY) && el.scrollHeight > el.clientHeight) return true
    }
    return false
  }
  window.addEventListener(
    'wheel',
    (e) => {
      if (e.ctrlKey || e.defaultPrevented || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return
      if (document.body.style.overflow === 'hidden' || rolaSozinho(e.target as Element)) return
      e.preventDefault()
      if (!rodando) alvo = window.scrollY
      const escala = e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? window.innerHeight : 1
      const max = document.documentElement.scrollHeight - window.innerHeight
      alvo = Math.max(0, Math.min(max, alvo + e.deltaY * escala))
      if (!rodando) {
        rodando = true
        requestAnimationFrame(passo)
      }
    },
    { passive: false },
  )
}
