import { usePlayOptions } from '../options.jsx'
import { artKeyFor, drawings, hasPartArt, partDirection, shortPartName } from './catalog.js'

export const swatches = {
  sky: ['#80c4f3', '#ffcb58'],
  mint: ['#71d6b7', '#ffd264'],
  gold: ['#ffcd5c', '#66cdb6'],
  berry: ['#fb8b83', '#ffda7d'],
  lilac: ['#bbaffb', '#6fe0cb'],
  sand: ['#ffac72', '#7bc7ec'],
}

// Direction identifies a rule, independent of its live state. Connection and
// verification feedback animate the symbol itself, leaving the face clear.
function RuleDirection({ direction }) {
  if (!direction) return null
  return (
    <g transform="translate(1 1)" strokeWidth="1.8">
      <rect width="14" height="11" x="16" y="19" rx="4" fill="#fff8de" />
      <path d={direction === 'Forward' ? 'M19 24.5h8m-3-3 3 3-3 3' :
        direction === 'Backward' ? 'M27 24.5h-8m3-3-3 3 3 3' : 'M19 23h8l-2-2m2 5h-8l2 2'} />
    </g>
  )
}

function symbolFor(art, part, origin, artKey) {
  const requested = artKey ?? art?.[part] ?? art?.[shortPartName(part)]
  return artKeyFor(hasPartArt(requested) ? requested : hasPartArt(origin) ? origin : part)
}

// Boards use the same resolution as the actual artwork when deciding whether
// an author has assigned two nearby components visually identical symbols.
export function usePartSymbol() {
  const { art } = usePlayOptions()
  return (part, origin, artKey) => symbolFor(art, part, origin, artKey)
}

export function PartArt({ part, origin, artKey, size = 32, state = 'idle', ink, motion, className = '', title, children }) {
  const { art, motion: preference } = usePlayOptions()
  const key = symbolFor(art, part, origin, artKey)
  const [tone, body, face, feature, line, action = 'pop'] = drawings[key]
  const [primary, accent] = swatches[tone]
  return (
    <svg
      className={`part-art ` + className}
      aria-hidden={title ? undefined : true}
      role={title ? 'img' : undefined}
      data-tone={tone}
      data-art={children ? "custom" : key}
      data-state={state}
      data-motion={motion ?? preference ?? 'full'}
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      stroke={ink || '#243e4b'}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      focusable="false"
    >
      {title && <title>{title}</title>}
      <g className="pa-shell">
        {children ? <g className="pa-custom pa-mechanism pa-flash">{children}</g> : (
          <>
            {body && <path d={body} fill={primary}/>}
            {face && <path d={face} fill="#fffae9"/>}
            {feature && <path className={`pa-mechanism pa-` + action} d={feature} fill={accent}/>}
            {line && <path d={line} />}
          </>
        )}
      </g>
      <RuleDirection direction={partDirection(part)}/>
    </svg>
  )
}
