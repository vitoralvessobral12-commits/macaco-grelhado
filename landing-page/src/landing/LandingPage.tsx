import { useEffect, useRef } from 'react'
import type { ComponentType, CSSProperties, SVGProps } from 'react'
import { linkCardapio } from '../config'
import { Brilho, Estrelas, IconeBurger, IconeChama, IconeGrelha, IconeInstagram, IconeMoto, IconePino, IconeSeta, IconeWhatsApp } from '../components/Icones'
import { LOJA } from '../data/loja'
import { ITENS, brl } from '../data/cardapio'
import { useDestaques } from '../data/useDestaques'
import { fotoOtimizada, fotoSrcSet, ligarTilt, observarRevelar, registrarEvento, useEsconderNoScroll } from '../ui'
import './landing.css'

// Burgers com nome de macaco (seção "fome de gorila")
const BANDO = ['b1', 'b2', 'b3', 'b4', 'b5', 'b6'].map((id) => ITENS[id])

const GALERIA = [
  { foto: '/fotos/burger-ovo.jpg', alt: 'Hambúrguer com ovo, presunto e queijo coalho' },
  { foto: '/fotos/batata-cheddar.jpg', alt: 'Batata frita com bacon e cheddar' },
  { foto: '/fotos/abu.jpg', alt: 'Hambúrguer Abu com cebola caramelizada e Coca-Cola', pos: 'center 12%' },
  { foto: '/fotos/primatas.jpg', alt: 'Primatas Burguer com nachos' },
  { foto: '/fotos/combo-coca.jpg', alt: 'Hambúrguer com batata e Coca-Cola' },
  { foto: '/fotos/king-kong.jpg', alt: 'Hambúrguer King Kong de pão vermelho' },
]

type Icone = ComponentType<SVGProps<SVGSVGElement>>
const DIFERENCIAIS: { Icone: Icone; titulo: string; texto: string }[] = [
  { Icone: IconeGrelha, titulo: 'Grelhado na hora', texto: 'Nada de chapa parada: o blend vai para a grelha quando o pedido chega.' },
  { Icone: IconeBurger, titulo: 'Carne selecionada', texto: 'Blend próprio, suculento, no ponto que Sobral já conhece.' },
  { Icone: IconePino, titulo: 'No coração do Centro', texto: 'Fácil de chegar, para retirar no balcão ou comer por aqui.' },
  { Icone: IconeMoto, titulo: 'Delivery em Sobral', texto: 'Monte o pedido pelo celular e acompanhe até chegar.' },
]

const FAIXA = ['Hambúrguer de verdade', 'Grelhado na hora', 'Delivery em Sobral', 'Centro de Sobral', 'Desde 2017']

// Clique no WhatsApp vira evento no analytics (se estiver ligado)
const cliqueWhats = (origem: string) => () => registrarEvento('clique_whatsapp', { origem })
const ordem = (i: number) => ({ '--i': i }) as CSSProperties

// Faixa que corre na horizontal: o conteúdo vai 2x para a volta não ter emenda
function Faixa({ classe, inverter = false }: { classe: string; inverter?: boolean }) {
  return (
    <div className={`faixa ${classe}`} aria-hidden="true">
      <div className={`faixa-trilho${inverter ? ' inverte' : ''}`}>
        {[0, 1].map((n) => (
          <span key={n}>
            {FAIXA.map((t) => (
              <span className="faixa-item" key={t}>
                {t}
                <Brilho className="faixa-brilho" />
              </span>
            ))}
          </span>
        ))}
      </div>
    </div>
  )
}

export default function LandingPage() {
  const destaques = useDestaques()
  const [oculto] = useEsconderNoScroll(120)
  const hero = useRef<HTMLElement>(null)

  // Cards entram ao rolar (inclusive os destaques que chegam da API depois) e ganham inclinação 3D no mouse
  useEffect(() => observarRevelar(), [destaques])
  useEffect(() => ligarTilt(hero.current), [destaques])

  return (
    <div className="landing">
      <header className={`nav${oculto ? ' oculto' : ''}`}>
        <div className="wrap">
          <a href="#topo" className="brand">
            <img src="/fotos/logo-p.webp" alt="" width={42} height={42} />
            <span className="display">Macaco Grelhado</span>
          </a>
          <ul>
            <li><a href="#destaques">Destaques</a></li>
            <li><a href="#historia">Nossa história</a></li>
            <li><a href="#avaliar">Avaliações</a></li>
            <li><a href="#onde">Onde estamos</a></li>
          </ul>
          <a href={linkCardapio()} className="btn btn-contorno btn-sm">Pedir agora</a>
        </div>
      </header>

      <main>
        <section className="hero" id="topo" ref={hero}>
          <div className="wrap">
            <div className="hero-texto">
              <span className="eyebrow entra" style={ordem(0)}>Centro · Sobral/CE · desde {LOJA.desde}</span>
              <h1 className="display entra" style={ordem(1)}>
                Hambúrguer<br /><em>de verdade.</em>
              </h1>
              <p className="lead entra" style={ordem(2)}>
                Blend grelhado na hora, pão macio e aquele tempero que Sobral conhece.
                Monte seu pedido pelo celular e receba em casa.
              </p>
              <div className="ctas entra" style={ordem(3)}>
                <a href={linkCardapio()} className="btn btn-primary btn-pulso">Ver cardápio e pedir</a>
                <a href="#onde" className="btn btn-ghost">Como chegar</a>
              </div>
            </div>

            {/* Cena em camadas: cada uma numa profundidade diferente (translateZ), inclina com o mouse */}
            <div className="hero-arte">
              <div className="hero-cena">
                <div className="hero-brilho" />
                <div className="camada c-principal">
                  <figure className="hero-foto principal">
                    <img src="/fotos/gorila.webp" srcSet={fotoSrcSet('/fotos/gorila.jpg')} sizes="(max-width: 820px) 66vw, 380px" width={750} height={977} alt="Hambúrguer de pão australiano com bacon, ovo e queijo" fetchPriority="high" />
                  </figure>
                  <span className="hero-sombra" />
                </div>
                <div className="camada c-secundaria">
                  <figure className="hero-foto secundaria">
                    <img src="/fotos/burger-maos-p.webp" width={320} height={362} alt="Hambúrguer com queijo derretido, bacon e cebola" />
                  </figure>
                </div>
                <div className="camada c-selos">
                  <span className="selo selo-a"><IconeChama className="selo-ic" /> Grelhado na hora</span>
                  <svg className="carimbo" viewBox="0 0 120 120" aria-label={`Desde ${LOJA.desde}`} role="img">
                    <defs>
                      <path id="carimbo-circulo" d="M60 60m-44 0a44 44 0 1 1 88 0a44 44 0 1 1-88 0" />
                    </defs>
                    <circle cx="60" cy="60" r="58" className="carimbo-fundo" />
                    <text className="carimbo-texto">
                      <textPath href="#carimbo-circulo" textLength="274" lengthAdjust="spacing">GRELHADO NA HORA · MACACO · SOBRAL ·</textPath>
                    </text>
                    <text x="60" y="58" textAnchor="middle" className="carimbo-ano">{LOJA.desde}</text>
                    <text x="60" y="74" textAnchor="middle" className="carimbo-desde">DESDE</text>
                  </svg>
                </div>
              </div>
            </div>
          </div>
        </section>

        <div className="faixas">
          <Faixa classe="f-amarela" />
          <Faixa classe="f-laranja" inverter />
        </div>

        <section id="destaques">
          <div className="wrap">
            <h2 className="titulo display">Os mais pedidos</h2>
            <p className="subtitulo">Uma amostra do cardápio. Toque no item para ver os detalhes e pedir.</p>
            <div className="grade3">
              {destaques.map((item) => (
                <div className="cartao-3d revelar surge" key={item.id}>
                  <a href={linkCardapio(`/cardapio/item/${item.id}`)} className="destaque" data-tilt>
                    <div className="foto">
                      <img src={fotoOtimizada(item.foto ?? '')} srcSet={fotoSrcSet(item.foto ?? '')} sizes="(max-width: 820px) 116px, 360px" width={750} height={560} alt={item.nome} loading="lazy" decoding="async" />
                      {item.tag && <span className="tag">{item.tag}</span>}
                    </div>
                    <div className="corpo">
                      <h3 className="display">{item.nome}</h3>
                      <p>{item.desc}</p>
                      <div className="preco">
                        <span>{brl(item.preco)}</span>
                        <span className="btn btn-contorno btn-sm">Pedir <IconeSeta className="btn-ic" /></span>
                      </div>
                    </div>
                  </a>
                </div>
              ))}
            </div>
            <p className="centro">
              <a href={linkCardapio()} className="btn btn-ghost">Ver cardápio completo</a>
            </p>
          </div>
        </section>

        <section className="fome">
          <div className="wrap fome-grade">
            <figure className="fome-foto paralaxe">
              <img src="/fotos/fome-de-gorila.webp" srcSet={fotoSrcSet('/fotos/fome-de-gorila.jpg')} sizes="(max-width: 820px) 360px, 450px" width={750} height={1047} alt="Cliente mordendo um hambúrguer do Macaco Grelhado" loading="lazy" decoding="async" />
            </figure>
            <div>
              <span className="eyebrow">Cardápio de primata</span>
              <h2 className="titulo display">Bateu aquela <em>fome de gorila?</em></h2>
              <p className="subtitulo">
                Aqui cada burger tem nome de macaco e tamanho de respeito. Escolha o seu bando:
              </p>
              <div className="chips">
                {BANDO.map((item) => (
                  <a key={item.id} href={linkCardapio(`/cardapio/item/${item.id}`)} className="chip revelar">
                    <img src={fotoOtimizada(item.foto ?? '', true)} width={34} height={34} alt="" loading="lazy" decoding="async" style={item.posicaoFoto ? { objectPosition: item.posicaoFoto } : undefined} />
                    {item.nome}
                  </a>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="fundo2">
          <div className="wrap">
            <h2 className="titulo display">Por que o Macaco?</h2>
            <div className="grade4">
              {DIFERENCIAIS.map(({ Icone, titulo, texto }, i) => (
                <div className="diferencial revelar surge" key={titulo}>
                  <span className="dif-numero display" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
                  <span className="dif-icone"><Icone /></span>
                  <h3>{titulo}</h3>
                  <p>{texto}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="historia">
          <div className="wrap historia">
            <figure className="historia-foto paralaxe">
              <img src="/fotos/mesa-neon.webp" srcSet={fotoSrcSet('/fotos/mesa-neon.jpg')} sizes="(max-width: 820px) 100vw, 450px" width={750} height={1000} alt="Mesa com vários hambúrgueres, batata e refrigerantes sob a luz neon da loja" loading="lazy" decoding="async" />
              <span className="ano display">{LOJA.desde}</span>
            </figure>
            <div>
              <h2 className="titulo display">Nossa história</h2>
              <p className="subtitulo">
                Desde {LOJA.desde} o Macaco Grelhado serve hambúrguer de verdade no Centro de Sobral.
                Carne selecionada, grelha quente e atendimento de casa.
              </p>
              <p className="subtitulo">
                Por aqui cada burger ganhou nome de macaco: do King Kong ao Soin, tem tamanho para toda fome.
                É o ponto de encontro de quem gosta de comer bem, seja na mesa com a galera ou no sofá de casa.
              </p>
            </div>
          </div>
        </section>

        <section id="galeria" className="fundo2">
          <div className="wrap">
            <h2 className="titulo display">Direto da grelha</h2>
            <p className="subtitulo">Do nosso Instagram para a sua tela. Difícil escolher um só.</p>
            <div className="galeria">
              {GALERIA.map((g) => (
                <figure key={g.foto} className="revelar surge">
                  <img src={fotoOtimizada(g.foto)} srcSet={fotoSrcSet(g.foto)} sizes="(max-width: 600px) 50vw, 360px" width={750} height={750} alt={g.alt} loading="lazy" decoding="async" style={g.pos ? { objectPosition: g.pos } : undefined} />
                </figure>
              ))}
            </div>
            <p className="centro">
              <a href={LOJA.instagramUrl} target="_blank" rel="noopener" className="btn btn-ghost">
                <IconeInstagram className="btn-ic" /> Seguir {LOJA.instagramUser}
              </a>
            </p>
          </div>
        </section>

        <section id="avaliar">
          <div className="wrap">
            <div className="avaliar">
              <Estrelas />
              <h2 className="display">Comeu e gostou?</h2>
              <p>Sua avaliação no Google ajuda mais gente de Sobral a descobrir o Macaco. Leva menos de 1 minuto.</p>
              <a href={LOJA.avaliacaoUrl} target="_blank" rel="noopener" className="btn btn-dark">
                Avaliar no Google
              </a>
            </div>
          </div>
        </section>

        <section className="fundo2" id="onde">
          <div className="wrap">
            <h2 className="titulo display">Onde estamos</h2>
            <p className="subtitulo">Retire no balcão ou peça delivery.</p>
            <div className="local">
              <div className="info">
                <div><b>Endereço</b><span>{LOJA.endereco}</span></div>
                <div><b>Horário</b><span>{LOJA.horario}</span></div>
                <div><b>WhatsApp</b><a href={LOJA.whatsappUrl} target="_blank" rel="noopener" onClick={cliqueWhats('onde_estamos')}>{LOJA.telefoneExibicao}</a></div>
                <div><b>Instagram</b><a href={LOJA.instagramUrl} target="_blank" rel="noopener">{LOJA.instagramUser}</a></div>
                <a href={LOJA.mapsUrl} target="_blank" rel="noopener" className="btn btn-ghost">Abrir no Google Maps</a>
              </div>
              <div className="mapa">
                <iframe src={LOJA.mapsEmbedUrl} loading="lazy" title="Mapa do Macaco Grelhado" />
              </div>
            </div>
          </div>
        </section>

        <div className="cta-final">
          <h2 className="display">Bateu a fome?</h2>
          <a href={linkCardapio()} className="btn btn-dark">Pedir agora</a>
        </div>
      </main>

      <footer className="rodape">
        <div className="wrap">
          <img src="/fotos/logo-p.webp" alt="" width={56} height={56} />
          <p><b>Macaco Grelhado</b> · {LOJA.endereco}</p>
          <p>{LOJA.horario}</p>
          <p>
            <a href={LOJA.whatsappUrl} target="_blank" rel="noopener" onClick={cliqueWhats('rodape')}>WhatsApp {LOJA.telefoneExibicao}</a>
            {' · '}
            <a href={LOJA.instagramUrl} target="_blank" rel="noopener">Instagram {LOJA.instagramUser}</a>
          </p>
          <nav>
            <a href={linkCardapio()}>Cardápio</a>
            <a href={LOJA.avaliacaoUrl} target="_blank" rel="noopener">Avaliar no Google</a>
            <a href="/links">Links</a>
            <a href={linkCardapio('/privacidade')}>Privacidade</a>
          </nav>
        </div>
      </footer>

      <a className={`fab dica-esq${oculto ? ' oculto' : ''}`} href={LOJA.whatsappUrl} target="_blank" rel="noopener" aria-label="Falar no WhatsApp" data-dica="Falar no WhatsApp" onClick={cliqueWhats('botao_flutuante')}>
        <IconeWhatsApp />
      </a>
    </div>
  )
}
