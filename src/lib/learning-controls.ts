import type { StudyLanguage } from './study-language'

type Controls = {
  library: string; export: string; newCourse: string; whole: string; focus: string
  scope: string; description: string; optional: string
}

export const learningControls: Record<StudyLanguage, Controls> = {
  fr: {
    library: 'Mes parcours', export: 'Exporter le parcours', newCourse: 'Nouveau parcours',
    whole: 'Tout le PDF', focus: 'Un sujet précis', scope: 'Que veux-tu étudier ?',
    description: 'Suis les notions principales dans l’ordre du PDF, du début à la fin.', optional: 'Facultatif',
  },
  en: {
    library: 'My courses', export: 'Export course', newCourse: 'New course',
    whole: 'Entire PDF', focus: 'A specific topic', scope: 'What would you like to study?',
    description: 'Learn the main ideas in the order they appear, from the first page to the last.', optional: 'Optional',
  },
  es: {
    library: 'Mis cursos', export: 'Exportar curso', newCourse: 'Nuevo curso',
    whole: 'Todo el PDF', focus: 'Un tema concreto', scope: '¿Qué quieres estudiar?',
    description: 'Estudia las ideas principales de principio a fin, en el orden del PDF.', optional: 'Opcional',
  },
  de: {
    library: 'Meine Kurse', export: 'Kurs exportieren', newCourse: 'Neuer Kurs',
    whole: 'Gesamtes PDF', focus: 'Ein Thema', scope: 'Was möchtest du lernen?',
    description: 'Lerne die wichtigsten Inhalte in der Reihenfolge des PDFs von Anfang bis Ende.', optional: 'Optional',
  },
  it: {
    library: 'I miei corsi', export: 'Esporta corso', newCourse: 'Nuovo corso',
    whole: 'Tutto il PDF', focus: 'Un argomento', scope: 'Cosa vuoi studiare?',
    description: 'Studia i concetti principali nell’ordine del PDF, dall’inizio alla fine.', optional: 'Facoltativo',
  },
  pt: {
    library: 'Meus cursos', export: 'Exportar curso', newCourse: 'Novo curso',
    whole: 'PDF inteiro', focus: 'Um tópico', scope: 'O que queres estudar?',
    description: 'Estuda os conceitos principais pela ordem do PDF, do início ao fim.', optional: 'Opcional',
  },
  zh: {
    library: '我的课程', export: '导出课程', newCourse: '新建课程',
    whole: '整个 PDF', focus: '指定主题', scope: '你想学习什么？',
    description: '按照 PDF 的顺序，从头到尾学习主要知识点。', optional: '可选',
  },
  ja: {
    library: 'マイコース', export: 'コースを書き出す', newCourse: '新しいコース',
    whole: 'PDF 全体', focus: '特定のテーマ', scope: '何を学びますか？',
    description: 'PDF の最初から最後まで、主な内容を順番に学びます。', optional: '任意',
  },
  ar: {
    library: 'دوراتي', export: 'تصدير الدورة', newCourse: 'دورة جديدة',
    whole: 'كل الملف', focus: 'موضوع محدد', scope: 'ماذا تريد أن تدرس؟',
    description: 'تعلّم الأفكار الرئيسية بترتيب ظهورها في الملف من البداية إلى النهاية.', optional: 'اختياري',
  },
}
