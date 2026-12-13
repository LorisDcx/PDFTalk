const STOP_WORDS = new Set([
  'avec', 'dans', 'cette', 'comment', 'pourquoi', 'quoi', 'quelle', 'quelles', 'quel', 'quels',
  'est', 'sont', 'vous', 'nous', 'notre', 'votre', 'leur', 'leurs', 'cela', 'cette', 'document',
  'partie', 'explique', 'parle', 'peux', 'peut', 'faire', 'avoir', 'plus', 'moins', 'pdf',
  'what', 'where', 'when', 'which', 'about', 'this', 'that', 'these', 'those', 'your',
  'from', 'with', 'could', 'would', 'should', 'please', 'explain', 'document',
])

function words(value: string) {
  const normalized = value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  return normalized.match(/[\p{L}\p{N}]{3,}/gu) || []
}

const PAGE_MARKER = /\[\[PAGE (\d+)\]\]/g

function pageMarkers(content: string) {
  return [...content.matchAll(PAGE_MARKER)].map(match => ({ start: match.index, page: Number(match[1]) }))
}

/** Only surface citations that are literally present in the stored source text. */
export function verifySourceQuote(content: string, quote: string, preferredPage?: number | null) {
  const normalizedQuote = quote.replace(/\s+/g, ' ').normalize('NFKC').trim()
  if (normalizedQuote.length < 12 || normalizedQuote.length > 500) return null
  const markers = pageMarkers(content)
  const normalize = (text: string) => text.replace(/\s+/g, ' ').normalize('NFKC')
  if (!markers.length) return normalize(content).includes(normalizedQuote) ? { quote: quote.trim(), page: null } : null
  const first = preferredPage ? Math.max(0, markers.findIndex(marker => marker.page === preferredPage)) : 0
  for (let offset = 0; offset < markers.length; offset++) {
    const index = (first + offset) % markers.length
    const start = markers[index].start + `[[PAGE ${markers[index].page}]]`.length
    const end = markers[index + 1]?.start ?? content.length
    if (normalize(content.slice(start, end)).includes(normalizedQuote)) {
      return { quote: quote.trim(), page: markers[index].page }
    }
  }
  return null
}

/** Spread a fixed prompt budget over the whole document instead of only its opening. */
export function sampleDocumentSections(content: string, maxChars = 12_000) {
  if (content.length <= maxChars) return content
  const parts = 6
  const size = Math.floor(maxChars / parts)
  const excerpts = Array.from({ length: parts }, (_, index) => {
    const start = Math.floor((content.length - size) * index / (parts - 1))
    const marker = pageMarkers(content).findLast(item => item.start <= start)
    return `[${marker ? `Near page ${marker.page}` : `Excerpt ${index + 1}`} ]\n${content.slice(start, start + size)}`
  })
  return `Excerpts sampled across the document. Do not claim full coverage.\n\n${excerpts.join('\n\n')}`
}

/** Keep relevant passages from long PDFs in the model's context window. */
export function selectDocumentContext(content: string, question: string, maxChars = 15000) {
  if (content.length <= maxChars) return content

  const terms = [...new Set(words(question).filter(word => !STOP_WORDS.has(word)))].slice(-16)
  const chunkSize = Math.min(2600, Math.max(500, Math.floor((maxChars - 1200) / 5)))
  const overlap = 200
  const chunks: { start: number; text: string; score: number }[] = []
  const markers = pageMarkers(content)
  for (let start = 0; start < content.length; start += chunkSize - overlap) {
    const text = content.slice(start, start + chunkSize)
    const normalized = text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    const score = terms.reduce((total, term) => {
      const occurrences = normalized.split(term).length - 1
      const stem = term.length >= 6 ? term.slice(0, 5) : ''
      const relatedOccurrences = occurrences === 0 && stem ? normalized.split(stem).length - 1 : 0
      return total + Math.min(occurrences, 3) * Math.min(term.length, 10) + Math.min(relatedOccurrences, 2) * 2
    }, 0)
    chunks.push({ start, text, score })
  }

  const chosen = [chunks[0]]
  for (const chunk of [...chunks.slice(1)].sort((a, b) => b.score - a.score)) {
    if (chosen.length >= 5) break
    if (chunk.score > 0) chosen.push(chunk)
  }
  if (chosen.length === 1) {
    for (const index of [0.25, 0.5, 0.75, 1].map(fraction => Math.floor((chunks.length - 1) * fraction))) {
      if (!chosen.includes(chunks[index])) chosen.push(chunks[index])
    }
  }

  return `Selected excerpts from a longer PDF; do not claim these cover the entire document. They provide source facts and may be incomplete.\n\n${chosen
    .sort((a, b) => a.start - b.start)
    .map(chunk => {
      const marker = markers.findLast(item => item.start <= chunk.start)
      return `[${marker ? `Starting near page ${marker.page}, ` : ''}excerpt around character ${chunk.start + 1}]\n${chunk.text}`
    })
    .join('\n\n')}`
}

type CourseStep = { title: string; objective: string; endPage?: number }

// A topic search may miss an entire chapter. Plan in source order and zoom in
// on the pages assigned to each lesson, without increasing the number of calls.
export function wholeCourseContext(content: string, steps?: CourseStep[], index = 0) {
  const budget = steps ? 24000 : 36000
  if (!steps && content.length <= budget) return content
  const pages = pageMarkers(content)
  const preamble = content.slice(0, Math.min(500, pages[0]?.start ?? 0))
  const step = steps?.[index]
  let selected = content
  let related = ''
  if (steps && step) {
    const boundaries = steps.map(item => pages.findIndex(page => page.page === item.endPage) + 1)
    const valid = boundaries.at(-1) === pages.length && boundaries.every((end, i) => end > (boundaries[i - 1] ?? 0))
    if (valid) {
      selected = preamble + content.slice(pages[boundaries[index - 1] ?? 0].start, pages[boundaries[index]]?.start)
    } else if (content.length > budget) {
      const offset = (i: number) => pages.length >= steps.length
        ? (pages[Math.floor(i * pages.length / steps.length)]?.start ?? content.length)
        : Math.floor(i * content.length / steps.length)
      selected = preamble + content.slice(offset(index), offset(index + 1))
      related = '\n\nRelated excerpts:\n' + selectDocumentContext(content, `${step.title} ${step.objective}`, 6000).slice(0, 6600)
    }
  }
  const available = budget - related.length
  if (selected.length <= available) return selected + related
  const markers = pageMarkers(selected)
  const size = Math.floor((available - preamble.length - 150) / markers.length) - 6
  if (!markers.length || size < 48) return sampleDocumentSections(selected, available - 600) + related
  const excerpts = markers.map(({ start }, i) => {
    const page = selected.slice(start, markers[i + 1]?.start).trim()
    if (page.length <= size) return page
    const part = Math.floor((size - 10) / 3)
    const mid = Math.floor((page.length - part) / 2)
    return page.slice(0, part) + ' … ' + page.slice(mid, mid + part) + ' … ' + page.slice(-part)
  })
  return preamble + 'Ordered page excerpts. Explain that details may be missing.\n' + excerpts.join('\n\n') + related
}

// A page number is only a hint. The document text always comes from the authenticated lookup.
export function tutorDocumentContext(content: string, question: string, page?: number, budget = 15000) {
  if (!page) return selectDocumentContext(content, question, budget)
  const markers = pageMarkers(content)
  const index = markers.findIndex(marker => marker.page === page)
  const selected = index < 0 ? '' : content.slice(markers[index].start, markers[index + 1]?.start)
  const intro = selected.replace(PAGE_MARKER, '').trim()
    ? `The learner selected page ${page}. For "this page", use that page. Other questions may refer to other sections.`
    : `No usable excerpt was found for selected page ${page}. Explain this if asked about that page. Never invent its contents.`
  const available = budget - intro.length - 2
  if (content.length <= available) return intro + '\n' + content
  const pageText = selected.slice(0, Math.floor(available / 2))
  return intro + '\n' + pageText + '\n' + selectDocumentContext(content, question, available - pageText.length)
}
