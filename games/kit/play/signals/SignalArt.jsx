import './art.css'

// The surrounding socket supplies its label and value. Both poses must read
// even in a small still image, so every state change affects the silhouette.
const cream = '#fff9e6'
const gold = '#ffce60'
const coral = '#fb805f'
const mint = '#70ddbc'
const sky = '#78c8ff'
const steel = '#94b9c6'
const ink = '#243f4d'

function Cloud({ pale }) {
  return (
    <g>
      <path d="M10 21a6.6 6.6 0 0 1 .3-13.2 9.4 9.4 0 0 1 17.6 1.4A6 6 0 1 1 30 21Z" fill={pale ? cream : '#a0c9e6'} />
      <path d="M5.7 15q1 4.7 7 4.7H30q3.5 0 4.7-3.7-2.7 1.8-6.3.2-2.4 1.2-4.1.1a7 7 0 0 1-11.2-1.1Q9 18 5.7 15" stroke="none" fill={pale ? '#cee3e6' : '#6aa8df'} />
      <path d="M14 9q2.2-4.1 7-3" stroke="white" strokeWidth="2.7" />
    </g>
  )
}

function Drop() {
  return (
    <g>
      <path d="M0 0C-1.5 2.2-3.4 4-3.4 6a3.4 3.4 0 0 0 6.8 0C3.4 4 1.5 2.2 0 0Z" fill={sky} strokeWidth="2.1" />
      <path d="M-1 5.2v1" stroke="white" strokeWidth="1.5" />
    </g>
  )
}

function Weather({ active, snow }) {
  return (
    <>
      <Cloud pale={snow} />
      {active ? [0, 1, 2].map(i => (
        <g key={i} transform={'translate(' + (9 + 11 * i) + ' ' + (i === 1 ? 27 : 24) + ')'}>
          <g className={snow ? 'sa-flake' : 'sa-drop'} style={{ animationDelay: (-0.36 * i) + 's' }}>
            {snow ? <path d="M0 0v9m-4-7 8 5m0-5-8 5" stroke="var(--sa-ice)" strokeWidth="2.7" /> : <Drop />}
          </g>
        </g>
      )) : snow ? (
        <path d="m4 35 11-10 8 7 5-4 8 7Z" fill="#9ed9bd" />
      ) : (
        <path d="M5 33q13-4.6 30 0m-13-2q2-4 5-5m-5 5q-2-4-4-4" stroke="var(--sa-line)" />
      )}
    </>
  )
}

function Wind({ active }) {
  return (
    <>
      <path d="M8 34V6M3 35h13" stroke="var(--sa-line)" strokeWidth="3.2" />
      <circle cx="8" cy="5" r="2.6" fill={gold} />
      {active ? (
        <>
          <g className="sa-sock">
            <path d="m8 12 6-6v13z" fill={cream} />
            <path d="M14 6q8-2 14 3l8 2v8q-6 0-10-1l-12 1z" fill={coral} />
            <path d="M21 6q3 0 7 3l-2 9h-6Z" fill={cream} strokeWidth="1.7" />
          </g>
          <path className="sa-gust" d="M14 24h15q5 0 5 4t-5 3m-16-2h9" stroke="var(--sa-water)" strokeWidth="3" />
        </>
      ) : (
        <>
          <path d="m8 12 6-4 10 4z" fill={cream} />
          <path d="m14 8 12 4-4 18-8-1z" fill={coral} />
          <path d="m14 15 10.5 3-1.4 6-9.1-2z" fill={cream} strokeWidth="1.7" />
        </>
      )}
    </>
  )
}

function Ground({ active }) {
  return (
    <>
      <path d="M3 25q1-5 6-5h22q5 0 6 5v6q0 4-5 4H8q-5 0-5-4Z" fill="#e8a366" />
      <rect x="3" y="17.5" width="34" height="12" rx="5.5" fill="#fcd88a" />
      {active ? (
        <>
          <path d="M7 23c0-2.2 4.2-2.6 6.6-3.7 5-2.6 10.1-1 13.1.2 11.6 1.7 8.7 7.7-2.7 7.7H15C10 27.2 7 26 7 23Z" fill="#6bd9d7" strokeWidth="1.8" />
          <ellipse className="sa-ring" cx="20" cy="22.8" rx="6.6" ry="2.1" stroke="white" strokeWidth="1.6" />
          <g transform="translate(20 2.5) scale(1.44)">
            <g className="sa-drip"><Drop /></g>
          </g>
          <path d="m10 12 2 2m16 0 2-2" stroke="var(--sa-water)" />
        </>
      ) : (
        <>
          <path d="m15 18 4 5-5 6m5-6 6-1 4 3" />
          <path d="M9 13 7 9m11 3 1-5m8 6 3-4" stroke="var(--sa-line)" />
        </>
      )}
    </>
  )
}

function Sunshine() {
  return (
    <>
      <path className="sa-beams" d="M20 2v4m0 28v4M2 20h4m28 0h4M7.5 7.5l3 3m19 19 3 3m-25 0 3-3m19-19 3-3" stroke="var(--sa-light)" strokeWidth="3.3" />
      <circle cx="20" cy="20" r="10.4" fill={gold} />
      <path d="M14.5 18q.5-3.5 4-4" stroke={cream} strokeWidth="3" />
    </>
  )
}

function Sun({ active }) {
  return active ? <Sunshine /> : (
    <>
      <path d="M20 4a16 16 0 1 0 16 19A14 14 0 0 1 20 4Z" fill="#bac4fb" />
      <path d="m30 4 1 4 4 1-4 1-1 4-1-4-4-1 4-1Z" fill={gold} strokeWidth="1.7" />
    </>
  )
}

function Sky({ active }) {
  return active ? (
    <>
      <circle cx="27" cy="13" r="9" fill={gold} />
      <g transform="translate(0 11)">
        <g className="sa-cloud"><Cloud pale /></g>
      </g>
    </>
  ) : (
    <>
      <g transform="translate(0 1) scale(.65)"><Sunshine /></g>
      <path d="M18 24q4-1 7 4 2-6 9-7m-27 9q3-1 6 3 1-3 4-4" stroke="var(--sa-line)" />
    </>
  )
}

function Bulb({ active }) {
  return (
    <>
      {active && <path className="sa-rays" d="m4 9 3 2m4-7 2 3m14 0 2-3m4 7 3-2M3 19h3m28 0h3" strokeWidth="3" stroke="var(--sa-light)" />}
      <path d="M14 29c0-4-5-5.9-5-12a11 11 0 0 1 22 0c0 6.1-5 8-5 12Z" fill={active ? gold : '#e3efef'} />
      <path d="M14 15q1-4 5-4" stroke="white" strokeWidth="2.8" />
      <path d="M18 28v-6l-3-3m7 9v-6l3-3" />
      {active && <path d="m15 19 5 2 5-2" />}
      <rect x="13" y="28" width="14" height="6" rx="2.5" fill={steel} />
      <path d="M17 35q3 5 6 0" fill={ink} />
    </>
  )
}

function Umbrella({ active }) {
  return (
    <>
      <path d="M20 4v28a4.2 4.2 0 0 0 8.4 0v-1" stroke="var(--sa-line)" strokeWidth="3" />
      {active ? (
        <g className="sa-parasol">
          <path d="M3 22C6 1 34 1 37 22q-5.7-5.2-11 0-6-5.2-12 0-6-5.2-11 0Z" fill={coral} />
          <path d="M14 22C14 2 26 2 26 22q-6-5.2-12 0Z" fill={cream} strokeWidth="2" />
        </g>
      ) : (
        <>
          <path d="M20 6 13 26q4 3 7 0 4 3 7 0Z" fill={coral} />
          <rect x="13.8" y="17.5" width="12.5" height="5" rx="2" fill={cream} strokeWidth="2" />
        </>
      )}
    </>
  )
}

function Door({ active }) {
  return (
    <>
      <rect x="8" y="5" width="24" height="30" rx="2.3" fill={active ? gold : steel} />
      <path d="M4 35h32" strokeWidth="3" stroke="var(--sa-line)" />
      {active ? (
        <>
          <path className="sa-rays" stroke={cream} d="m23 15 4-3m-3 8h4m-5 5 4 3" />
          <path d="M8 5 20 2v35L8 35Z" fill="#7ad5b8" />
        </>
      ) : <rect x="11.5" y="9" width="17" height="26" rx="1" fill="#7ad5b8" />}
      <circle cx={active ? 16 : 24} cy="22" r="2" fill={gold} strokeWidth="1.8" />
    </>
  )
}

function Mail({ active }) {
  return (
    <>
      <path d="M5 30h30m-27 5h24" stroke="var(--sa-line)" strokeWidth="3" />
      <circle cx="11" cy="32.5" r="2.4" fill={steel} />
      <circle cx="29" cy="32.5" r="2.4" fill={steel} />
      {active && (
        <g className="sa-letter">
          <rect x="5" y="7" width="30" height="19" rx="3" fill={cream} />
          <path d="m6 25 10-10h8l10 10" fill="#ffe2a7" strokeWidth="1.8" />
          <path d="M6 9q0-2 2-2h24q2 0 2 2L22 18q-2 1.5-4 0Z" fill={gold} />
          <circle cx="20" cy="18" r="3" fill={coral} strokeWidth="1.8" />
        </g>
      )}
    </>
  )
}

function Flag({ active }) {
  return (
    <>
      <path d="M9 5v30m-5 0h20" strokeWidth="3.1" stroke="var(--sa-line)" />
      <circle cx="9" cy="5" r="2.5" fill={gold} />
      {active ? (
        <g className="sa-pennant">
          <path d="M10 8q6-5 13-1T36 7v15q-4 4-13 0t-13 1Z" fill={coral} />
          <path d="m17 14 4 4 7-6" stroke={cream} strokeWidth="3" />
        </g>
      ) : <path d="M10 17q9 0 11 6l-3 7-8-3Z" fill={coral} />}
    </>
  )
}

function Signal({ active }) {
  return (
    <>
      {active && <path className="sa-rays" d="M20 3v3M7 6l3 3m20 0 3-3M3 17h3m28 0h3" stroke="var(--sa-light)" strokeWidth="3" />}
      <path d="M9 29v-8a11 11 0 0 1 22 0v8Z" fill={active ? mint : '#b7cbd0'} />
      {active ? <path className="sa-flash" d="M16 25v-5a4 4 0 0 1 8 0v5Z" fill={cream} strokeWidth="1.8" /> :
        <path d="M16 21h8" strokeWidth="3" />}
      <rect x="5" y="28" width="30" height="7" rx="2.7" fill={steel} />
    </>
  )
}

const signals = new Map([
  ['rain', Weather], ['snow', Weather], ['wind', Wind], ['wet', Ground],
  ['sun', Sun], ['cloud', Sky], ['light', Bulb], ['umbrella', Umbrella],
  ['door', Door], ['mail', Mail], ['flag', Flag], ['signal', Signal],
])

export function SignalArt({ icon, active, size = 36, still = false }) {
  const Picture = signals.get(icon) ?? Signal
  return (
    <svg
      className="signal-art"
      data-icon={icon}
      data-active={active ? 'true' : 'false'}
      data-moving={active && !still ? '' : undefined}
      aria-hidden="true"
      focusable="false"
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      stroke={ink}
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <Picture active={active} snow={icon === 'snow'} />
    </svg>
  )
}
