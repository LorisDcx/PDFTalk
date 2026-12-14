import type { StudyPdfLocale } from './study-pdf-locales'

type Offer = {
  trial: string; upload: string; start: string; prices: string; voice: string; billing: string
  topic: string; example: string; explain: string; topicAction: string; tutor: string
}

export const studyOffer: Record<StudyPdfLocale, Offer> = {
  fr: {
    trial: '7 jours gratuits · Sans carte bancaire', upload: 'Essayer avec mon PDF', start: 'Commencer mes 7 jours gratuits',
    prices: 'Après les 7 jours gratuits', voice: 'réponses vocales IA par jour', billing: 'Gérer mon abonnement',
    topic: 'Tu pars d’un sujet plutôt que d’un PDF ?', example: '« Je suis en seconde et je veux savoir tracer une fonction affine. »',
    explain: 'Indique ton niveau et ce que tu veux réussir. Vérifie le plan proposé, puis avance leçon par leçon avec des exercices corrigés.',
    topicAction: 'Créer un parcours', tutor: 'Pose une question sur ton PDF au professeur, à l’écrit ou à l’oral. Retrouve ses réponses dans la même discussion.',
  },
  en: {
    trial: '7 days free · No credit card required', upload: 'Try it with my PDF', start: 'Start my 7-day free trial',
    prices: 'After your free week', voice: 'AI voice replies per day', billing: 'Manage my subscription',
    topic: 'Starting with a topic instead of a PDF?', example: '“I’m in high school and I want to learn how to graph a linear function.”',
    explain: 'Tell us your level and what you want to do. Review the outline, then work through short lessons with feedback on your answers.',
    topicAction: 'Create a course', tutor: 'Ask your tutor about the PDF by voice or text. Both modes share the same conversation.',
  },
  es: {
    trial: '7 días gratis · Sin tarjeta de crédito', upload: 'Probar con mi PDF', start: 'Probar gratis 7 días',
    prices: 'Después de los 7 días gratis', voice: 'respuestas de voz con IA al día', billing: 'Gestionar mi suscripción',
    topic: '¿Tienes un tema en mente y no un PDF?', example: '«Quiero aprender a representar una función lineal en una gráfica».',
    explain: 'Indica tu nivel y objetivo. Revisa el plan y avanza lección a lección con ejercicios corregidos.',
    topicAction: 'Crear un curso', tutor: 'Pregunta sobre el PDF por voz o texto. Los dos modos comparten la misma conversación.',
  },
  de: {
    trial: '7 Tage kostenlos · Keine Kreditkarte nötig', upload: 'Mit meinem PDF testen', start: '7 Tage kostenlos testen',
    prices: 'Nach der kostenlosen Woche', voice: 'KI-Sprachantworten pro Tag', billing: 'Abo verwalten',
    topic: 'Du hast ein Thema, aber kein PDF?', example: '„Ich möchte lernen, wie man eine lineare Funktion zeichnet.“',
    explain: 'Nenne dein Niveau und dein Ziel. Prüfe den Kursplan und bearbeite die Lektionen mit Feedback zu deinen Antworten.',
    topicAction: 'Kurs erstellen', tutor: 'Stelle Fragen zum PDF per Text oder Sprache. Die Antworten bleiben im selben Gespräch.',
  },
  it: {
    trial: '7 giorni gratis · Senza carta di credito', upload: 'Prova con il mio PDF', start: 'Prova gratis per 7 giorni',
    prices: 'Dopo la settimana gratuita', voice: 'risposte vocali IA al giorno', billing: 'Gestisci abbonamento',
    topic: 'Vuoi partire da un argomento senza PDF?', example: '«Voglio imparare a tracciare il grafico di una funzione lineare».',
    explain: 'Indica livello e obiettivo. Controlla il programma e segui le lezioni con esercizi corretti.',
    topicAction: 'Crea un corso', tutor: 'Fai domande sul PDF a voce o per iscritto. Le risposte restano nella stessa conversazione.',
  },
  pt: {
    trial: '7 dias grátis · Sem cartão de crédito', upload: 'Testar com meu PDF', start: 'Testar grátis por 7 dias',
    prices: 'Após os 7 dias grátis', voice: 'respostas de voz por IA por dia', billing: 'Gerenciar assinatura',
    topic: 'Quer começar por um tema sem PDF?', example: '“Quero aprender a traçar o gráfico de uma função linear.”',
    explain: 'Indique seu nível e objetivo. Confira o plano e siga as aulas com exercícios corrigidos.',
    topicAction: 'Criar um curso', tutor: 'Faça perguntas sobre o PDF por voz ou texto. As respostas ficam na mesma conversa.',
  },
  zh: {
    trial: '免费试用 7 天 · 无需信用卡', upload: '用我的 PDF 试试', start: '开始 7 天免费试用',
    prices: '免费试用一周后', voice: '条 AI 语音回复／天', billing: '管理订阅',
    topic: '没有 PDF？从主题开始', example: '“我想学会画一次函数的图像。”',
    explain: '填写你的水平和学习目标，查看课程大纲，逐课学习并获得练习反馈。',
    topicAction: '创建课程', tutor: '用语音或文字向老师提问。两种模式的回复都保留在同一对话中。',
  },
  ja: {
    trial: '7日間無料 · クレジットカード不要', upload: '自分の PDF で試す', start: '7日間無料で試す',
    prices: '無料体験終了後の料金', voice: '件の AI 音声回答／日', billing: '契約を管理',
    topic: 'PDF なしでテーマから始めますか？', example: '「一次関数のグラフの描き方を学びたいです。」',
    explain: 'レベルと目標を入力して計画を確認します。各レッスンの練習問題にフィードバックがつきます。',
    topicAction: 'コースを作成', tutor: 'PDF について音声やテキストで質問できます。回答は同じ会話に残ります。',
  },
  ar: {
    trial: '٧ أيام مجانًا · دون بطاقة ائتمان', upload: 'جرّب مع ملف PDF', start: 'ابدأ تجربتك المجانية لمدة ٧ أيام',
    prices: 'بعد الأسبوع المجاني', voice: 'ردود صوتية بالذكاء الاصطناعي يوميًا', billing: 'إدارة الاشتراك',
    topic: 'لديك موضوع دون ملف PDF؟', example: '«أريد أن أتعلّم رسم دالة خطية».',
    explain: 'حدّد مستواك وهدفك وراجع الخطة، ثم تابع الدروس مع تمارين مصحّحة.',
    topicAction: 'أنشئ دورة', tutor: 'اسأل المعلّم عن ملفك بالصوت أو الكتابة وستجد الإجابات في المحادثة نفسها.',
  },
}
