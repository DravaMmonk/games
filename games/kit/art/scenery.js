// Small original scenes, shared between the catalogue and course maps. Only static geometry and
// internal palette values go into the SVG. Course titles, labels and author text are separate DOM.
const palettes = {
  grid: ['#c4eac7', '#8ed6b6', '#5bbda2', '#f6ba38', '#91db83'],
  pipeline: ['#a6d6ff', '#99caf2', '#67a8db', '#4b91e4', '#ffd771'],
  detach: ['#e4d5f8', '#c9bdeb', '#928edb', '#b67be0', '#ffc76e'],
}
// Celestial details and contours are recoloured by theme; the course objects are identical.
const moon = (x,y,size) => `<g class="scene-night" transform="translate(${x} ${y}) scale(${size})">
  <path fill="#fff3bc" d="M4-27A27 27 0 1 0 26 8 24 24 0 0 1 4-27Z"/>
  <g fill="#ffe5a5"><circle cx="-39" cy="8" r="1.7"/><circle cx="39" cy="-24" r="1.8"/>
    <circle cx="-187" cy="-26" r="2"/><circle cx="-110" cy="-11" r="1.6"/></g>
  ${group(-78,-14,.38,star)}${group(-213,5,.48,star)}${group(21,-10,.44,star)}
</g>`
const group = (x, y, s, art) => `<g transform="translate(${x} ${y}) scale(${s})">${art}</g>`
const cloud = '<path fill="#fffef1" d="M0 0q0-16 17-14c7-26 44-23 47 1q19-3 19 13Z"/>'
const gull = '<path fill="none" d="M0 0q7-2 11 5Q14-2 22-3"/>'
const pine = `<path d="M0 0v-20" stroke-width="5"/><path fill="#278e73" d="M0-71Q-7-65-13-44l5-1-12 21 8-2-11 18Q0-2 23-8L12-26l8 2L8-45l5 1Q7-65 0-71Z"/><path fill="#89da8b" stroke="none" d="M0-67-10-47l6-2-12 21 8-2-10 19 10 1L0-38Z"/>`
const bush =
  '<path fill="#93d477" d="M-23 0Q-28-13-15-12-11-33 4-18 18-24 17-11 28-10 25 0Z"/><path stroke="#e6f5a3" d="m-9-10 2 3m9-6 1 3m8-1-2 3"/>'
const star = '<path fill="#ffe575" d="M0-15Q2-2 13 0 2 3 0 15-3 3-13 0-3-2 0-15Z"/>'
const shine = '<path d="M0 0h16m7 0h4" stroke="#fffce1" stroke-width="3.4"/>'
const seal = `<circle r="12" fill="#ffcc51"/><path d="m-5 0 3 4 7-8" fill="none"/>`
const bot = `<path d="M-45-2Q-64 7-62 24M44-4Q66-2 66-25" stroke-width="14" fill="none"/>
<path d="M-45-2Q-64 7-62 24M44-4Q66-2 66-25" stroke="#93bdc5" stroke-width="7" fill="none"/>
<circle cx="-62" cy="23" r="10" fill="#ffbc38"/><path d="M58-23Q44-36 62-43l2 9h7l1-10q16 9 2 22Z" fill="#ffc348"/>
<rect x="-32" y="12" width="26" height="20" rx="8" fill="#537e8d"/><rect x="6" y="12" width="26" height="20" rx="8" fill="#537e8d"/>
<rect x="-38" y="-21" width="76" height="42" rx="12" fill="#eda737"/><path fill="#ffe091" d="M-35-17h58v27h-58" stroke="none"/>
${group(0, 3, 0.85, seal)}<path d="M-17 0h-9m9 6h-9m52-6H17m9 6h-9" stroke-width="2"/>
<g transform="rotate(-6 0 -40)"><path d="M0-72v-20"/><circle cy="-95" r="8" fill="#f56b50"/>
<rect x="-62" y="-60" width="124" height="31" rx="10" fill="#e99d31"/>
<rect x="-52" y="-78" width="104" height="64" rx="20" fill="#ffbf43"/>
<rect x="-50" y="-76" width="95" height="55" rx="17" fill="#ffe9a1" stroke="none"/>
<rect x="-42" y="-67" width="85" height="43" rx="14" fill="#223f54"/>
<path stroke="#3d5c69" stroke-width="6" d="m-33-46 12-14m-10 22 18-22"/>
<path d="M-18-49v7m36-7v7" stroke-width="8" stroke="#d3ffea"/><path d="M-5-40q5 6 10 0" stroke="#e0ffef" fill="none"/>
<path d="M-30-37h5m50 0h5" stroke="#fc9f71"/></g>`
const robot = `<path d="M48 154h34v-36h26m122-9h39v30h21" stroke-dasharray="5 7" stroke-width="4" fill="none"/>
<path d="M57 116V68l-20 9 20 9" fill="#ff7551"/><g fill="#fff9d6"><rect x="39" y="101" width="39" height="20" rx="6"/><rect x="245" y="90" width="38" height="21" rx="6"/><path d="m255 100 6 5 11-11" fill="none"/></g>
<g fill="#ffce49"><circle cx="82" cy="137" r="6"/><circle cx="269" cy="136" r="6"/></g>
${group(156, 119, 1.04, bot)}${group(227, 52, 0.68, star)}`
const lens = `<circle r="49" fill="#f8cf64"/><circle r="42" fill="#fffae3"/><circle r="35" fill="#263d59"/><circle r="27" fill="#5472a6"/><path fill="#5cb4e5" stroke="none" d="M-24-4Q-16-35 15-19L-17 16Z"/><path stroke="#95edeb" stroke-width="5" fill="none" d="M22 3Q18 17 4 21"/><circle r="15" fill="#1e3652"/><circle cx="-10" cy="-12" r="8" fill="white" stroke="none"/><circle cx="7" cy="2" r="3" fill="#d8f6ff" stroke="none"/>`
const camera = `<path fill="#436791" d="M81 146Q42 103 74 83L94 95" stroke-width="7"/>
<g transform="rotate(5 160 95)">
<rect x="90" y="49" width="30" height="22" rx="7" fill="#ec7254"/>
<path fill="#417cba" d="m126 68 10-32q2-7 10-7h41q5 0 9 7l14 32Z"/>
<path fill="#a0d7fa" d="m113 68 14-32q2-7 10-7h41q5 0 9 7l14 32Z"/>
<rect x="139" y="39" width="35" height="12" rx="4" fill="#fff4b8"/>
<rect x="77" y="58" width="162" height="95" rx="16" fill="#3965a4"/><rect x="77" y="58" width="147" height="95" rx="16" fill="#5599e0"/>
<path d="M77 80v-5q0-17 17-17h114q16 0 16 17v5Z" fill="#bce1fa"/><path d="M77 134h147" fill="none"/><path stroke="#bce1fa" d="M88 92v28m8-28v28"/>
${group(163, 101, 1, lens)}<circle cx="214" cy="69" r="5" fill="#fa7053"/></g>
<g transform="translate(238 122) rotate(-15)"><rect x="-23" y="-29" width="46" height="55" rx="3" fill="#fffdec"/><path d="M-17-23h34v34h-34Z" fill="#a9eaff"/><path d="M-17 8-6-6 3 4 9-1 17 9v2h-34" fill="#75d3a3" stroke-width="2"/><circle cx="7" cy="-13" r="5" fill="#ffcf41" stroke="none"/></g>${group(239, 41, 0.86, star)}${group(251, 54, 0.44, star)}`
const book = `<path fill="#ce94e5" d="M82 128h150l12 23-24 9H83q-21-15-1-32Z"/><rect x="81" y="134" width="151" height="18" rx="9" fill="#fff6d6"/>
<path d="M67 118q40-6 84 14 22-23 95-27l9 20q-50 1-96 21H145q-33-15-84-12Z" fill="#7355ba"/>
<path d="M68 67q39-9 83 9 34-17 78-18l17 58q-45 2-95 21-44-15-82-12Z" fill="#e8c894"/>
<path d="M69 61q44-12 82 15 26-28 75-25l14 56q-47 1-89 23-41-25-75-13Z" fill="#fff9dc"/>
<path d="M151 77v53" fill="none"/><path d="m94 85 14-10 14 11m-31 16 37 4m-41-13 32 3m48 8 27-9" fill="none" stroke="#b38860"/>
<path d="m104 118 4 31 9-7 10 9-6-29Z" fill="#ef7852"/>
<path fill="#7f62c9" d="M180 92Q182 28 251 19l-11 21-18 5 11 5-13 15-13 2 4 9Z"/><path fill="#d1a1fe" stroke="none" d="M184 83q5-42 61-60Z"/><path d="M169 106q20-39 53-66" fill="none"/>
${group(126, 40, 0.9, star)}${group(151, 25, 0.56, star)}${group(95, 44, 0.45, star)}`
const subjects = { grid: robot, pipeline: camera, detach: book }
// Reuse the course artwork as the home button without the island and sky.
export function emblem(key) {
  return `<svg viewBox="35 0 245 178" aria-hidden="true" stroke="#233f4d" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" fill="none">${Object.prototype.hasOwnProperty.call(subjects,key) ? subjects[key] : book}</svg>`
}
const island = (key) => `<g class="scene-island">
    <path fill="#cc8859" d="M26 152q128-19 265 1l-10 12-18 5-8 6-57 4-63 3-65-5-7-6-26-5Z"/>
    <path fill="#ffe197" d="M24 156q-3-10 24-17 113-15 231 3 27 7 13 16-68 19-186 12-74-5-82-14Z"/>
    <path fill="#ecb76e" stroke="none" d="M63 151Q146 135 259 152q-81 20-196-1"/>
    ${group(42, 142, 0.95, pine)}${group(23, 148, 0.56, pine)}${group(288, 143, 0.85, pine)}
    ${group(59, 149, 0.72, bush)}${group(263, 144, 1.17, bush)}
    ${subjects[key]}
    ${group(47, 156, 0.74, bush)}${group(276, 154, 0.7, bush)}
    <path stroke="#be844d" d="M66 157h5m13 4h3m99 3h6"/>
    </g>`
export function scenery(key) {
  if (!Object.hasOwn(subjects, key)) key = 'grid'
  const [sky, far, sea] = palettes[key]
  return `<svg aria-hidden="true" class="course-scene" viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
    <path class="scene-sky" fill="${sky}" d="M0 0h320v200H0z"/>${moon(260,48,1)}<circle class="scene-sun" cx="260" cy="48" r="31" fill="#fff9c0" opacity=".8"/>
    <g class="scene-cloud">${group(-17, 58, 1.06, cloud)}${group(224, 82, 1.56, cloud)}${group(67, 40, 0.41, cloud)}</g>
    <path class="scene-far" fill="${far}" d="M0 76q26-15 77 48 23-42 55-14l92 2q18-23 44-16l30-22q17-10 26-4v80H0Z"/>
    <path class="scene-sea" fill="${sea}" d="M0 132h320v70H0Z"/>
    <g fill="none" stroke="#244052" stroke-width="3.3" stroke-linejoin="round" stroke-linecap="round">
    ${group(33, 26, 0.7, gull)}${group(60, 19, 0.48, gull)}${group(278, 32, 0.54, gull)}
    ${island(key)}
    <g class="scene-wave">${[
      [3, 151],
      [5, 174],
      [52, 186],
      [92, 192],
      [199, 187],
      [240, 193],
      [280, 173],
      [306, 148],
    ]
      .map(([x, y]) => group(x, y, 1, shine))
      .join('')}</g></g></svg>`
}
export function airship() {
  return `<svg viewBox="0 0 600 208" aria-hidden="true" class="airship">
    <g fill="none" stroke="#254658" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round">
    <path stroke="#478b98" stroke-dasharray="8 10" d="M1 126Q125 166 177 90C218 29 122 33 140 86S299 167 368 111"/>
    ${group(204, 43, 0.9, gull)}${group(184, 27, 0.6, gull)}
    <g class="scene-flight"><g transform="rotate(-6 378 98)">
    <path d="m296 66-39-22q-12-6-8 9l9 28-13 32q-5 13 8 9l49-20Z" fill="#ed6346"/>
    <path d="M336 112l20 50h64l22-53" stroke-width="5"/>
    <path d="M279 79C279 31 465-16 505 68c22 55-85 94-191 43q-35-17-35-32Z" fill="#f7774b"/>
    <path d="M281 77q116-76 220-13M281 81q130 63 222 9" fill="#ffd562"/>
    <path d="M330 43q45 27 0 74l31 10q48-51 1-96Zm97-15q71 43 0 103l27-8q57-49 0-89Z" fill="#fff3ca"/>
    <path d="M374 35q29-7 59 0" stroke="#fff5db" stroke-width="6"/>
    <circle cx="410" cy="78" r="24" fill="#2b5867"/>${group(410, 78, 1.5, seal)}
    <path d="M315 135q-12 6 0 18-11 24 2 19 6-4 0-19 10-11-2-18Z" fill="#64bdac"/>
    <path d="M318 154h51m29-26v28"/>${group(383, 161, 0.33, bot)}
    <path fill="#2c9c98" d="M337 152h55l8-9h37q-2 33-27 34h-48q-17 0-25-25Z"/>
    <path d="M352 161h36" stroke="#a4f3ce"/>
    <circle cx="410" cy="160" r="7" fill="#fff1bc"/></g>
    ${group(524, 84, 0.86, star)}${group(539, 61, 0.54, star)}</g></g></svg>`
}

// The workbench's horizontal crop has its own shoreline. The same island
// and objects as the course map stay intact down to the phone layout.
export function missionScene(key) {
  if (!Object.prototype.hasOwnProperty.call(subjects,key)) key='grid'
  const [,far,sea,flag] = palettes[key]
  return `<svg aria-hidden="true" class="mission-landscape" viewBox="0 0 960 208" preserveAspectRatio="xMaxYMax meet" xmlns="http://www.w3.org/2000/svg">
    ${moon(522,73,1.4)}<circle class="scene-sun" fill="#fff5b8" cx="522" cy="83" r="46"/>
    <g class="scene-cloud" opacity=".85">${group(207,68,.92,cloud)}${group(346,90,1.5,cloud)}${group(481,107,.8,cloud)}${group(583,56,1.32,cloud)}${group(853,83,1.45,cloud)}</g>
    <path class="scene-far" fill="${far}" opacity=".64" d="M0 128q54-4 99-13 57-26 130 2 40-10 69-25 38-15 85 12 57 32 120 5 35-14 66 1 63-8 105-37 45-27 110 10 22 9 50 9 32-5 51-19 45-40 75-38v111H0Z"/>
    <path class="scene-sea" fill="${sea}" opacity=".65" d="M147 142q52-20 125-14 75 4 120-12 34-12 72 6 78 12 129-6 52-23 95 2 75 17 122-9 33-21 63-16 52-32 87-23v82Z"/>
    <path class="scene-sea" fill="${sea}" d="M0 139h960v72H0z"/>
    <path fill="none" stroke="#fffdf0" stroke-width="4" d="M0 138h960" opacity=".72"/>
    <g stroke="#244052" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round" fill="none">
      ${group(403,36,.82,gull)}${group(428,51,.46,gull)}${group(569,35,.53,gull)}${group(618,86,.7,gull)}${group(851,30,.82,gull)}
      <g transform="translate(337 89)">
        <path fill="#e89744" d="M0 64h72l-10 13H16Z"/><path d="M34 64V0l-20 7 20 4" fill="${flag}"/>
        <path fill="#fffceb" d="M28 12 6 56h22ZM41 15l24 41H41Z"/><path stroke="#fffceb" d="M9 79h60"/>
      </g>
      ${group(621,4,1.02,island(key))}
      <g stroke="#fff9e4" stroke-width="3.2" opacity=".76">
        <path d="M25 160h96m-30 33h114m-22-42h54m42 25h44m5 0h6m-90 14h41m134-37h81m-35 19h73m12 0h7m-41 24h97m-237-8h32m174-34h30m-24 25h56m111 17h61m98-28h62m-47 17h78"/>
      </g>
    </g>
  </svg>`
}
