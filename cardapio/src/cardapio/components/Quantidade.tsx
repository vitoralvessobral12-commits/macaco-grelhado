type Props = { valor: number; onMenos: () => void; onMais: () => void; min?: number }

export function Quantidade({ valor, onMenos, onMais, min = 0 }: Props) {
  return (
    <div className="qtd">
      <button type="button" onClick={onMenos} disabled={valor <= min} aria-label="Diminuir" data-dica="Diminuir">
        −
      </button>
      {/* key: o número dá um pulinho a cada mudança */}
      <b aria-live="polite" key={valor} className="qtd-num">{valor}</b>
      <button type="button" onClick={onMais} aria-label="Aumentar" data-dica="Aumentar">
        +
      </button>
    </div>
  )
}
