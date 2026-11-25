type SelectProps<T extends string> = {
  value: T | undefined
  options: readonly T[]
  onChange: (value: T) => void
  optionLabel?: (option: T) => string
  // A blank first option. Picking it calls onClear, or does nothing when the blank is only a prompt
  emptyLabel?: string
  onClear?: () => void
  className?: string
}

export function Select<T extends string>({ value, options, onChange, optionLabel, emptyLabel, onClear, className }: SelectProps<T>) {
  function handleChange(raw: string) {
    const option = options.find((candidate) => candidate === raw)
    if (option === undefined) onClear?.()
    else onChange(option)
  }

  return (
    <select className={className} value={value ?? ""} onChange={(event) => handleChange(event.target.value)}>
      {emptyLabel !== undefined && <option value="">{emptyLabel}</option>}
      {options.map((option) => (
        <option key={option} value={option}>
          {optionLabel ? optionLabel(option) : option}
        </option>
      ))}
    </select>
  )
}
