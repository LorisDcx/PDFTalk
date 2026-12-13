import type { LearningProfile } from './learning'

// A small, versioned set of teaching anchors, not a curriculum lookup service.
// French BO, 2 April 2026, seconde GT, pp. 6 and 10–12. Review each school year.
export const curriculumSource = 'https://eduscol.education.gouv.fr/5817/programmes-et-ressources-en-mathematiques-voie-gt'
export const frenchMathCourse = 'France · Maths · Seconde générale et technologique'
const anchors = [
  { topic: /affine|coefficient directeur|pente|ordonnee a l.origin/, guidance: 'For affine functions connect f(x)=mx+p, slope, intercept and graph. Read images and preimages. Distinguish the sign of the slope (direction of change) from the sign of f(x) (position above or below the axis). Include the constant case where useful. Use elementary algebra and graphs, no calculus.' },
  { topic: /pourcent|evolution|taux de variation|proportion/, guidance: 'Identify the reference quantity. Distinguish proportions from changes. Use multiplicative factors for successive and reverse percentage changes.' },
  { topic: /statistique|ecart.type|mediane|moyenne/, guidance: 'For one-variable data interpret centre and spread, weighted means, median and standard deviation. Keep the work descriptive, no statistical inference.' },
  { topic: /fonction|variation|inequation|tableau de signes/, guidance: 'Use algebra and graphical reading, images and preimages, sign charts or monotonicity on intervals. Do not introduce differentiation.' },
]

export function teachingAnchor(profile: LearningProfile) {
  const clean = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  const scope = clean(profile.curriculum || '')
  if (!/\bfrance\b/.test(scope) || !/\b(seconde|2de|2nde)\b/.test(scope) || /\b(pro|professionnelle|sthr)\b/.test(scope)) return
  const topic = clean(profile.topic)
  if (!/math/.test(scope) && !/affine|coefficient directeur|inequation|ecart.type/.test(topic)) return
  return anchors.find(item => item.topic.test(topic))?.guidance
}

export function teachingBrief(profile: LearningProfile, pdf: boolean, coaching = false) {
  const anchor = teachingAnchor(profile)
  const purpose = {
    understand: 'Build intuition from a familiar example. Explain one concept at a time, model a solution, then ask for transfer to a new case.',
    review: 'Prioritize active recall and common mistakes. Keep prerequisites brief. Contrast easy-to-confuse cases and finish with an exam-style check.',
    practice: 'Focus on doing. Demonstrate a complete worked example, then gradually remove hints and give new independent exercises using different values.',
  }[profile.purpose || 'understand']
  const sourceGuide = coaching
    ? 'Stay within the PDF. If a detail is missing, explain this in the answer and refocus on the supplied lesson.'
    : 'Use the actual PDF as syllabus. If the requested topic is absent, do not fabricate a plan or lesson. Return {"unsupported":true}. A grade or exam cannot override the document.'
  return `Session design: ${purpose}
The curriculum field describes school system, grade or exam and limits the scope. The level field is confidence, not grade. Prior knowledge only adjusts scaffolding. Never add adjacent units merely to fill the plan. Tie each step to a distinct observable skill required for the learner’s objective.
${pdf ? sourceGuide :
  anchor ? 'Relevant teaching guidance, French seconde GT 2026–27. Select only what serves this specific objective. Do not claim complete syllabus coverage. ' + anchor :
  'No official reference verified. Use the stated grade as guidance. State assumptions in the introduction. Never claim official alignment, exhaustive coverage or invent exam requirements.'}
Questions must be answerable from this lesson and match its difficulty. Check numerical examples independently and remove unrelated digressions.`
}
