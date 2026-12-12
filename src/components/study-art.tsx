import { useId } from 'react'

/** Small identifying covers stay the same in Documents, the reader and Flashcards. */
const covers = [
  ['#f6d8b7', '#87422e'], ['#dee6d2', '#40594d'], ['#dfdcf0', '#5c4d76'],
  ['#f4d2cc', '#853d4e'], ['#d3e6ee', '#385668'], ['#f8eabf', '#7b5526'],
]
export function CourseCover({ id }: { id: string }) {
  const index = Array.from(id).reduce((hash, char) => (hash * 31 + char.charCodeAt(0)) >>> 0, 0) % covers.length
  const [paper, ink] = covers[index]
  return <svg viewBox="0 0 52 64" className="cd-cover" fill="none" aria-hidden="true">
    <rect x="3" y="3" width="46" height="59" rx="5" fill={ink} />
    <rect x="5" y="3" width="43" height="57" rx="4" fill="#fffdf8" />
    <rect x="5" y="5" width="45" height="52" rx="4" fill={paper} stroke={ink} strokeWidth="1.25" />
    <path d="M10 6v50M8 59h38" stroke={ink} opacity=".45"/>
    <g transform="translate(30 30)" stroke={ink} strokeWidth="1.25">
      {index % 3 === 0 && <>{[0,60,120].map(a => <ellipse key={a} rx="14" ry="5.5" transform={`rotate(${a})`} />)}<circle r="1.6" fill={ink} /></>}
      {index % 3 === 1 && <g strokeLinecap="round"><path d="M-6 14Q-2 2 6-10M-2 4Q-13 3-10-8Q-1-5-2 4ZM2-3Q2-13 10-14Q12-7 2-3ZM-4 9Q0-2 12 0Q9 9-4 9Z" /></g>}
      {index % 3 === 2 && <>{[0,1,2,3,4].map(i=><path key={i} d={`M-12 ${i*3}q5 -17 12 -9t12 -3`} />)}</>}
    </g>
    <path d="M20 50h20" stroke={ink} strokeWidth="1.4" strokeLinecap="round"/>
  </svg>
}

/** An open notebook, drawn in the same ink as the interface. */
export function StudyArt() {
  const grain = useId()
  return <svg className="cd-art" aria-hidden="true" viewBox="0 0 440 248" fill="none" stroke="#432f31" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <defs><pattern id={grain} width="6" height="6" patternUnits="userSpaceOnUse"><path d="M1 0l-2 6m8-6L5 6" strokeWidth=".8" opacity=".5"/></pattern></defs>
    <ellipse cx="227" cy="199" rx="180" ry="17" fill="#d78564" opacity=".15" stroke="none"/>
    <g transform="rotate(-8 104 130)">
      <path d="M54 120h130v33H54q-10-1-10-16t10-17" fill="#e58863"/>
      <path d="M69 125h116q-7 12 0 23H69q-8-10 0-23" fill="#fffaf1"/>
      <path d="M75 132h95m-82 7h94" strokeWidth="1" opacity=".6"/>
      <path d="M58 90h149v29H58q-12-15 0-29Z" fill="#a3b8a1"/>
      <path d="M69 94h136q-7 10 0 21H69q-8-10 0-21" fill="#fffaf1"/>
      <path d="M89 102h65m-83 6h109" strokeWidth="1"/>
      <path d="M85 62h123v26H85q-13-13 0-26" fill="#f3c477"/>
      <path d="M100 67h108v17H100q-6-9 0-17" fill="#fffaf1"/>
      <path d="M121 71v27l6-5 7 6V71Z" fill="#b84432"/>
    </g>
    <g transform="rotate(7 355 122)">
      <path d="M371 110c38-21 45 34 8 38l-5-9c22-5 22-33 0-20" fill="#fffaf0"/>
      <path d="M312 100q0 52 18 61q22 9 40-4q12-19 10-57" fill="#fff8e9"/>
      <path d="M362 108q6 35-11 55q25 1 28-57" stroke="none" fill="#f3c8a9"/>
      <ellipse cx="346" cy="100" rx="34" ry="10" fill="#fffaf1"/>
      <ellipse cx="346" cy="102" rx="27" ry="5" fill="#68453d"/>
      <path d="M321 123q2 15 7 21" stroke="#ad7560"/>
      <path d="M339 81c-20-26 20-23 0-48m15 50c-10-16 20-22 8-39" strokeWidth="1.7"/>
    </g>
    <path d="M142 109l100 35 59-4 66 40q4 5-2 8l-125 33q-18 17-39 4L57 196q-8-2-2-9Z" fill="#c6553a"/>
    <path d="M62 179l11-6 139 28 142-32 5 11-126 34q-10 9-25 4L60 190Z" fill="#fff9ee"/>
    <path d="M69 177l140 29m29 1 112-30M66 183l141 28" strokeWidth="1"/>
    <path d="M211 211Q168 180 62 175l85-87q79 2 88 34Q259 91 296 92l60 78q-90 11-145 41Z" fill="#fffdf4"/>
    <path d="M215 204q4-38 20-82q-14 3-26 81" fill="#edd4b3" stroke="none"/>
    <path d="M235 122l-24 89M106 141q74 3 98 18m-110-7q72 4 106 18m-116-8q70 6 113 20m-62-67q54 0 77 17m-90-6q56 2 89 17" strokeWidth="1.4"/>
    <path d="M130 130q40 2 60 9m72 17 42-9" stroke="#f4b859" strokeWidth="6" opacity=".6"/>
    <path d="M246 141q28-14 55-16m-56 26q33-15 66-17m-68 29q33-14 78-18m-81 29q38-16 89-19m-91 32q46-20 94-22" strokeWidth="1.4"/>
    <path d="M237 211l-6 21 9-4 7 6 5-27" fill="#b84432"/>
    <path d="M259 63L153 173l-20 9 9-20L247 51Z" fill="#f7bc5d"/>
    <path d="M143 162l10 11-20 9Z" fill="#fff8e9"/><path d="M137 174l5 4-9 4Z" fill="#432f31"/>
    <path d="M147 167L245 65" stroke="#432f31" strokeWidth="1.1"/>
    <path d="M241 57l11-12q12-9 12 8l-10 13Z" fill="#d96752"/>
    <path d="M242 56l13 12-6 6-13-12Z" fill="#fff8e9"/>
    <path d="M249 69l-94 100-4-4 95-99" fill={`url(#${grain})`} stroke="none"/>
    <path d="M201 44l-9-17m18 13 3-22m-27 36-16-9M51 79l-6-14m-7 22-14-6"/>
    <path d="M299 42q0 13 11 14-10 2-11 14-2-12-11-14 10-2 11-14Zm105 113q0 10 10 11-9 1-10 12-2-11-10-12 9-2 10-11Z" fill="#ffce76" strokeWidth="1.5"/>
  </svg>
}
