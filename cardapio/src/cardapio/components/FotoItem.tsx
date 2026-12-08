import { useCardapio } from '../context/CardapioContext'
import type { Item } from '../../data/cardapio'

const ICONE = { burgers: '🍔', combos: '🍔', acompanhamentos: '🍟', bebidas: '🥤' }

type Props = { item: Item; className?: string; prioridade?: boolean }

// Foto do item; sem foto, mostra o ícone da categoria num fundo neutro.
export function FotoItem({ item, className = '', prioridade = false }: Props) {
  const { categoriaDo } = useCardapio()
  if (!item.foto) {
    return (
      <div className={`foto-item sem-foto ${className}`} aria-hidden="true">
        <span>{ICONE[categoriaDo[item.id] ?? 'burgers']}</span>
      </div>
    )
  }
  return (
    <div className={`foto-item ${className}`}>
      <img src={item.foto} alt={item.nome} loading={prioridade ? 'eager' : 'lazy'} decoding="async" style={item.posicaoFoto ? { objectPosition: item.posicaoFoto } : undefined} />
    </div>
  )
}
