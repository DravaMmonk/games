import './phone-field.css'

// The tray owns the catalog. A frame is a separate destination, so tapping
// inside an empty frame still chooses a part for that particular scope.
export function PhoneField({ children, moving, onPlace, label, disabled, ...props }) {
  const active = !disabled && (moving || props['data-region'])
  return <div {...props} data-phone-field="" data-carry={moving || undefined}
    tabIndex={active ? 0 : undefined} aria-label={active ? label : undefined}
    role={active ? 'group' : undefined}
    onClick={event => {
      if (!active || moving || event.target !== event.currentTarget) return
      event.stopPropagation()
      const rect = event.currentTarget.getBoundingClientRect()
      onPlace({ x: event.clientX - rect.left, y: event.clientY - rect.top })
    }}
    onKeyDown={event => {
      if (!active || event.target !== event.currentTarget || !['Enter', ' '].includes(event.key)) return
      event.preventDefault()
      const field = event.currentTarget
      onPlace({ x: field.clientWidth / 2, y: field.clientHeight })
    }}>
    {children}
  </div>
}
