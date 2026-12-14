import { landingExperienceCopy } from './landing-experience-locales'
import { studyOffer } from './study-offer-copy'
import { localizedLandings } from './seo-locales'
import type { StudyPdfLocale } from './study-pdf-locales'

const controls = {
  fr: ['Tester sans compte', 'Vérifier ma réponse', 'Voir le passage source', 'Fermer'],
  en: ['Try without an account', 'Check my answer', 'View source passage', 'Close'],
  es: ['Probar sin cuenta', 'Comprobar mi respuesta', 'Ver el fragmento original', 'Cerrar'],
  de: ['Ohne Konto testen', 'Antwort prüfen', 'Textstelle ansehen', 'Schließen'],
  it: ['Prova senza account', 'Verifica la risposta', 'Vedi il passaggio originale', 'Chiudi'],
  pt: ['Experimentar sem conta', 'Verificar resposta', 'Ver o excerto original', 'Fechar'],
  zh: ['免注册体验', '核对答案', '查看原文', '关闭'],
  ja: ['登録せずに試す', '答え合わせ', '出典を確認', '閉じる'],
  ar: ['جرّب دون حساب', 'تحقّق من إجابتي', 'اعرض المقطع الأصلي', 'إغلاق'],
} as const

export function workshopCopy(locale: StudyPdfLocale) {
  const [tryDemo, check, sourceAction, close] = controls[locale]
  const common = { tryDemo, check, sourceAction, close, note: studyOffer[locale].trial, next: studyOffer[locale].upload }
  if (locale === 'fr') return {
    ...common, lead: 'Ton cours en PDF,', accent: 'prêt à réviser.',
    intro: 'Lis la fiche de ton chapitre, teste-toi avec un quiz et demande au professeur de t’expliquer une erreur à l’oral ou à l’écrit.',
    upload: 'Importer mon PDF',
    file: 'Biologie cellulaire.pdf', demo: 'Exemple interactif', topic: 'La membrane cellulaire',
    tabs: ['Fiche', 'Cartes', 'Quiz'], summary: 'La membrane sépare la cellule de son environnement et régule les échanges. Elle est formée d’une bicouche de phospholipides.',
    source: 'La membrane plasmique est constituée d’une bicouche de phospholipides. Cette enveloppe sélective sépare les milieux intracellulaire et extracellulaire et participe aux échanges.',
    cardQuestion: 'Quel rôle joue la membrane cellulaire ?', cardAnswer: 'Elle délimite la cellule et contrôle les échanges avec son environnement.',
    reveal: 'Retourner la carte', hide: 'Masquer la réponse',
    quizQuestion: 'Quelle structure forme la barrière de la membrane ?',
    quizAnswers: ['Une bicouche de phospholipides', 'Une couche de protéines', 'Une paroi de cellulose'],
    correct: 'Exact ! Les deux couches de phospholipides forment la base de cette barrière.',
    incorrect: 'La bonne réponse est la bicouche de phospholipides. Retrouve cette notion dans l’extrait du cours.',
  }
  const c = landingExperienceCopy[locale]
  return {
    ...common, ...c.studio, lead: c.hero.lead, accent: c.hero.accent, intro: locale === 'en' ? 'Turn a chapter into study notes, flashcards and a practice quiz. Ask your tutor to explain a missed answer by voice or text.' : localizedLandings[locale].intro,
    upload: c.hero.upload,
  }
}

export type WorkshopCopy = ReturnType<typeof workshopCopy>
