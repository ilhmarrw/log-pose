interface Props {
  min: number
  max: number
  value: number | undefined
  onChange: (value: number | undefined) => void
  label: string
}

/** A row of tappable numbers; tapping the selected one again clears it. */
export default function ScaleInput({ min, max, value, onChange, label }: Props) {
  const values = Array.from({ length: max - min + 1 }, (_, i) => min + i)
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="grid gap-1"
      style={{ gridTemplateColumns: `repeat(${values.length}, minmax(0, 1fr))` }}
    >
      {values.map((v) => {
        const selected = v === value
        return (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(selected ? undefined : v)}
            className="chip py-2 tabular-nums"
          >
            {v}
          </button>
        )
      })}
    </div>
  )
}
