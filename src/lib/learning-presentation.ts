// Older courses sometimes bundled a description of the curriculum into the title.
export function courseHeading(title: string, french: boolean) {
  const clean = title.trim()
  const suffix = french
    ? /(?:\s*[:|,–—(-]\s*|\s+)(?:un\s+)?(?:parcours\s+)?(?:progressif\s+)?(?:jusqu['’]?(?:au|en)\s+)?(?:de\s+)?niveau\s+(lycée|collège|primaire|seconde|première|terminale|universitaire|débutant|intermédiaire|avancé)\s*[).!]*$/i
    : /(?:\s*[:|,–—(-]\s*|\s+)(?:a\s+)?(?:course\s+)?(?:up to\s+)?(high school|middle school|college|beginner|intermediate|advanced)[ -]level\s*[).!]*$/i
  const match = clean.match(suffix)
  const topic = clean.replace(suffix, '').replace(french ? /^comprendre\s+(?=l['’]|la |le |les )/i : /^understanding\s+/i, '').trim()
  const label = match ? (french ? 'Niveau ' + match[1].toLowerCase() : match[1] + ' level') : ''
  const capitalize = (value: string) => value.slice(0, 1).toUpperCase() + value.slice(1)
  return { title: topic && topic !== clean ? capitalize(topic) : clean, level: capitalize(label) }
}

export function answerFields(saved: string | string[] | undefined, count: number) {
  const fields = Array<string>(count).fill('')
  if (Array.isArray(saved)) return fields.map((_, i) => saved[i] || '')
  if (!saved || !count) return fields
  // Only separate an old draft when every numbered line is unambiguous.
  const markers = [...saved.matchAll(/^[ \t]*(?:(?:réponse|answer)\s*)?(\d+)\s*[.):\-]\s+/gim)]
  if (count > 1 && markers.length === count && markers[0].index === 0 &&
    markers.every((item, index) => Number(item[1]) === index + 1)) {
    return markers.map((item, index) => saved.slice(item.index! + item[0].length, markers[index + 1]?.index).trim())
  }
  fields[0] = saved
  return fields
}

export function numberedAnswers(answers: string[]) {
  if (answers.length === 1) return answers[0].trim()
  return answers.map((value, i) => `${i + 1}. ${value.trim()}`).join('\n\n')
}

// Preserve identifiers and the original file on disk. Only soften separators in display names.
export function documentTitle(filename: string) {
  const name = filename.trim().replace(/\.pdf$/i, '')
  return name.replace(/_+/g, ' ').replace(/\s+/g, ' ').trim() || filename
}

export function stepTitle(title: string) {
  return title.replace(/^\s*(?:étape\s+|step\s+)?\d+\s*[.):\-–]\s+/i, '')
}
