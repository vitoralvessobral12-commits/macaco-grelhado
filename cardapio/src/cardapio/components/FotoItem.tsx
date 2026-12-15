import { useState } from 'react'
import { useCardapio } from '../context/CardapioContext'
import type { Item } from '../../data/cardapio'
import { fotoOtimizada } from '../../ui'

const ICONE = { burgers: '🍔', combos: '🍔', acompanhamentos: '🍟', bebidas: '🥤' }

// miniatura: lista, carrinho e "peça junto" (WebP de 320px). Sem miniatura: foto grande (página do item).
type Props = { item: Item; className?: string; prioridade?: boolean; miniatura?: boolean }

// Foto do item; sem foto, mostra o ícone da categoria num fundo neutro.
// Enquanto a foto carrega, o fundo pulsa (skeleton) e a foto aparece suave quando chega.
export function FotoItem({ item, className = '', prioridade = false, miniatura = false }: Props) {
  const { categoriaDo } = useCardapio()
  const [carregada, setCarregada] = useState(false)
  if (!item.foto) {
    return (
      <div className={`foto-item sem-foto ${className}`} aria-hidden="true">
        <span>{ICONE[categoriaDo[item.id] ?? 'burgers']}</span>
      </div>
    )
  }
  return (
    <div className={`foto-item${carregada ? '' : ' esqueleto'} ${className}`}>
      <img
        src={fotoOtimizada(item.foto, miniatura)}
        alt={item.nome}
        width={miniatura ? 320 : 750}
        height={miniatura ? 320 : 560}
        loading={prioridade ? 'eager' : 'lazy'}
        decoding="async"
        className={carregada ? 'carregada' : 'carregando'}
        // Foto que já estava no cache: termina de carregar antes do React ligar o onLoad
        ref={(img) => {
          if (img?.complete && img.naturalWidth && !carregada) setCarregada(true)
        }}
        onLoad={() => setCarregada(true)}
        onError={() => setCarregada(true)}
        style={item.posicaoFoto ? { objectPosition: item.posicaoFoto } : undefined}
      />
    </div>
  )
}
