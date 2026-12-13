import { learningCost } from './learning-cost.ts'

export const learnLabels = { fr: 'Apprendre', en: 'Learn', es: 'Aprender', de: 'Lernen', it: 'Imparare', pt: 'Aprender', zh: '学习', ja: '学ぶ', ar: 'تعلّم' } as const

export const learningCopy = {
  fr: {
    title: 'Apprendre, étape par étape', description: 'Un cours construit pour toi, à partir d’un PDF ou d’un sujet précis. Comprends une idée, pratique, puis avance à ton rythme.',
    source: 'Point de départ', subject: 'Un sujet libre', pdf: 'Un de mes PDF', choose: 'Choisir un PDF prêt à étudier', upload: 'Importer un PDF', noDocuments: 'Aucun PDF prêt pour le moment. Importe un document ou commence avec un sujet libre.', documentsError: 'La bibliothèque est indisponible. Réessaie pour retrouver tes PDF.', retry: 'Réessayer',
    topic: 'Quel thème veux-tu comprendre ?', topicPlaceholder: 'Ex. les dérivées, la Révolution française, les bases de Python…',
    level: 'Ton niveau sur ce thème', beginner: 'Je découvre', intermediate: 'J’ai quelques bases', advanced: 'Je veux approfondir',
    goal: 'Qu’aimerais-tu savoir faire à la fin ?', goalPlaceholder: 'Ex. résoudre seul un exercice de dérivation.',
    knowledge: 'Que sais-tu déjà ? Qu’est-ce qui te bloque ?', knowledgePlaceholder: 'Décris tes connaissances ou une question précise (facultatif).',
    create: `Construire mon parcours · ${learningCost.plan} page`, building: 'L’IA prépare ton programme…', loadingLesson: 'L’IA construit cette leçon à ton niveau…', thinking: 'Le tuteur examine ta demande…',
    cost: `Programme · 1 page. Leçon · ${learningCost.lesson} pages. Voix IA téléchargeable · ${learningCost.speech} pages. Lecture avec le navigateur gratuite. Questions et corrections par jour · 10 en essai, 20 en Starter, 50 en Student et 100 en Graduate. Dont 3 réponses Cedar en essai et Starter, 10 en Student et 25 en Graduate. Dictées en ligne · 10 par jour, 25 en Graduate. Chaque demande commencée compte. Remise à zéro à minuit UTC.`,
    local: 'Le parcours et ta progression sont conservés dans ce navigateur, pour ton compte. Ils ne sont pas synchronisés entre appareils.', saveError: 'La sauvegarde dans ce navigateur a échoué. Exporte ton parcours pour garder ton travail.',
    program: 'Ton programme', showProgram: 'Voir les étapes', hideProgram: 'Replier les étapes', tutor: 'Ton professeur IA', tutorHint: 'Je m’appuie sur cette leçon pour te répondre.', tutorEmpty: 'Crée la leçon pour poser tes questions et utiliser les outils vocaux.', usageDetails: 'Comprendre le quota et les options audio', audioTools: 'Écouter la leçon ou son résumé', step: 'Étape', completed: 'validée', done: 'Parcours terminé', congratulations: 'Tu as validé toutes les étapes. Tu peux revenir sur chaque leçon et poursuivre avec un nouveau thème.',
    start: `Créer cette leçon · ${learningCost.lesson} pages`, continue: 'Étape suivante', previous: 'Étape précédente', locked: 'Valide l’étape précédente pour continuer.', emptyLesson: 'Cette étape t’attend. La leçon sera adaptée à ton profil et aux difficultés rencontrées jusque-là.',
    questions: 'À toi de vérifier ta compréhension', answer: 'Tes réponses', answerPlaceholder: 'Ta réponse…', evaluate: 'Corriger mes réponses',
    ask: 'Une notion à éclaircir ?', askPlaceholder: 'Pose ta question…', send: 'Envoyer ma question',
    tutorLink: 'Échanger avec le professeur', returnLesson: 'Revenir à la leçon', correctionHint: 'Correction incluse dans ton accès, sans débit de pages.', feedback: 'Ta correction', practiceFallback: 'Explique avec tes propres mots : « {objective} ». Donne un exemple.', micDetails: 'Comment fonctionne la dictée ?', coachingLimit: 'Tu as atteint les demandes incluses aujourd’hui. Elles seront à nouveau disponibles à minuit UTC. Tu peux continuer à lire et réviser ton cours.',
    passed: 'Compréhension validée. Tu peux passer à la suite.', sourceQuote: 'Extrait vérifié', sourceMissing: 'Cette leçon ne contient pas d’extrait vérifié. Reviens au PDF pour contrôler les points importants.', openPdf: 'Voir le PDF source',
    export: 'Exporter', newCourse: 'Nouveau parcours', replace: 'Retrouve tes autres cours dans Mes parcours sur ce navigateur.', cancel: 'Revenir au parcours',
    unsupported: 'Je ne trouve pas ce sujet dans les extraits du PDF. Précise le chapitre ou choisis un sujet libre. Aucune page débitée.',
    unverified: 'Je n’ai pas pu vérifier la source de cette leçon. Réessaie ou précise le chapitre. Aucune page débitée.',
    sourceUnavailable: 'Le texte source de ce PDF doit être actualisé. Ouvre le document et actualise ses notes avant de créer le cours.',
    voice: 'Voix', listen: `Générer l’audio · ${learningCost.speech} pages`, audioLoading: 'La voix IA prépare la lecture…', aiVoice: 'Écouter et retenir · voix générée par IA', speed: 'Vitesse de lecture', download: 'Télécharger l’audio', audioError: 'La lecture audio est indisponible. Tu peux réessayer ; la leçon reste accessible.',
    audioContent: 'Contenu à écouter', audioLesson: 'Leçon', audioSummary: 'Résumé', browserHint: 'Voix du navigateur', browserRead: 'Lire à voix haute', browserError: 'Cette voix est indisponible dans ton navigateur. Essaie la voix IA ou un autre navigateur.', reading: 'Lecture en cours…', pause: 'Pause', resume: 'Reprendre', stop: 'Arrêter',
    speak: 'Parler au professeur', micStart: 'Dicter ma question', micLimit: 'Tu as utilisé les dictées en ligne du jour. Tu peux écrire ou recommencer après minuit UTC.', micHint: '60 secondes maximum. Transcription sur cet appareil si disponible, sinon par OpenAI dans la limite de {dictation} dictées par jour. CramDesk ne conserve pas l’audio. Cedar peut lire jusqu’à {voice} réponses courtes par jour. Ensuite, ton appareil prend le relais.', micStop: 'Terminer et transcrire', micCancel: 'Annuler sans envoyer', micRecording: 'Micro actif. Termine pour vérifier ta question.', micPermission: 'Autorise le microphone dans ton navigateur…', micLoading: 'Transcription de ta question…', micDenied: 'L’accès au micro est refusé. Autorise-le dans les réglages du site ou écris ta question.', micUnsupported: 'La dictée n’est pas disponible dans ce navigateur. Tu peux écrire ta question.', micEmpty: 'Aucune parole exploitable. Rapproche-toi du micro et réessaie, ou écris ta question.', micError: 'La transcription est indisponible. Réessaie ou écris ta question.', micReady: 'Question transcrite : vérifie le texte avant de l’envoyer.',
    error: 'La génération est indisponible. Ton travail est conservé ; réessaie.', quota: 'Ton quota de pages est insuffisant pour cette génération.', expired: 'Ton essai ou ton abonnement a expiré.', service: 'Le service ou la base de données est indisponible. Réessaie plus tard.', unavailable: 'Ce PDF est indisponible ou son traitement n’est pas terminé. Vérifie-le dans tes documents.', invalid: 'Vérifie les champs du parcours puis réessaie.', login: 'Ta session a expiré. Reconnecte-toi pour continuer.', billing: 'Voir mon abonnement', signIn: 'Se reconnecter', loading: 'Chargement…',
  },
  en: {
    title: 'Learn, step by step', description: 'A course built for you, from a PDF or a focused topic. Understand an idea, practise, then move on at your own pace.',
    source: 'Starting point', subject: 'A topic of my choice', pdf: 'One of my PDFs', choose: 'Choose a PDF ready to study', upload: 'Upload a PDF', noDocuments: 'No PDF is ready yet. Upload a document or start with a topic of your choice.', documentsError: 'The library is unavailable. Try again to find your PDFs.', retry: 'Try again',
    topic: 'Which topic do you want to understand?', topicPlaceholder: 'E.g. derivatives, the French Revolution, Python basics…',
    level: 'Your level on this topic', beginner: 'I’m starting out', intermediate: 'I know the basics', advanced: 'I want to go deeper',
    goal: 'What would you like to be able to do?', goalPlaceholder: 'E.g. solve a differentiation exercise on my own.',
    knowledge: 'What do you already know? Where are you stuck?', knowledgePlaceholder: 'Describe your knowledge or a specific question (optional).',
    create: `Build my learning path · ${learningCost.plan} page`, building: 'AI is preparing your programme…', loadingLesson: 'AI is building this lesson for your level…', thinking: 'Your tutor is considering your request…',
    cost: `Plan · 1 page. Lesson · ${learningCost.lesson} pages. Downloadable AI voice · ${learningCost.speech} pages. Free browser reading. Daily questions and corrections · 10 on trial, 20 on Starter, 50 on Student and 100 on Graduate. Includes up to 3 Cedar replies on trial and Starter, 10 on Student and 25 on Graduate. Online dictations · 10 per day, 25 on Graduate. Started requests count towards the limit. Resets at midnight UTC.`,
    local: 'Your course and progress are saved in this browser for your account. They are not synced across devices.', saveError: 'Saving in this browser failed. Export your course to keep your work.',
    program: 'Your programme', showProgram: 'Show steps', hideProgram: 'Hide steps', tutor: 'Your AI teacher', tutorHint: 'Ask here for an explanation or another example.', tutorEmpty: 'Create this lesson to ask questions and use the voice tools.', usageDetails: 'Understand the quota and audio options', audioTools: 'Listen to the lesson or its summary', step: 'Step', completed: 'completed', done: 'Course completed', congratulations: 'You have completed every step. Revisit any lesson or continue with a new topic.',
    start: `Create this lesson · ${learningCost.lesson} pages`, continue: 'Next step', previous: 'Previous step', locked: 'Complete the previous step to continue.', emptyLesson: 'This step is waiting for you. The lesson will adapt to your profile and the difficulties you have encountered so far.',
    questions: 'Check your understanding', answer: 'Your answers', answerPlaceholder: 'Your answer…', evaluate: 'Check my answers',
    ask: 'Something to clarify?', askPlaceholder: 'Ask a question…', send: 'Send my question',
    tutorLink: 'Talk to your teacher', returnLesson: 'Return to the lesson', correctionHint: 'Feedback included in your access, without page deductions.', feedback: 'Your feedback', practiceFallback: 'Explain in your own words: “{objective}”. Give an example.', micDetails: 'How does dictation work?', coachingLimit: 'You have used today’s included requests. They reset at midnight UTC. You can keep reading and revising your course.',
    passed: 'Understanding confirmed. You can move on.', sourceQuote: 'Verified excerpt', sourceMissing: 'This lesson has no verified excerpt. Refer to the PDF to check important points.', openPdf: 'View source PDF',
    export: 'Export', newCourse: 'New course', replace: 'Your previous courses are available in My courses in this browser.', cancel: 'Return to course',
    unsupported: 'I could not find this topic in the PDF excerpts. Specify a chapter or choose a standalone topic. No pages charged.',
    unverified: 'I could not verify the lesson source. Try again or specify a chapter. No pages charged.',
    sourceUnavailable: 'The source text of this PDF needs updating. Open the document and refresh its study notes before creating the course.',
    voice: 'Voice', listen: `Generate audio · ${learningCost.speech} pages`, audioLoading: 'AI is preparing the audio…', aiVoice: 'Listen and remember · AI-generated voice', speed: 'Playback speed', download: 'Download audio', audioError: 'Audio is unavailable. Try again; your lesson is still available.',
    audioContent: 'Listen to', audioLesson: 'Lesson', audioSummary: 'Summary', browserHint: 'Browser voice', browserRead: 'Read aloud', browserError: 'Browser speech is unavailable. Try AI speech or another browser.', reading: 'Reading aloud…', pause: 'Pause', resume: 'Resume', stop: 'Stop',
    speak: 'Talk to your tutor', micStart: 'Dictate my question', micLimit: 'You’ve used today’s online dictations. Type your question or try again after midnight UTC.', micHint: 'Up to 60 seconds. Transcription runs on this device when supported, otherwise OpenAI transcribes up to {dictation} recordings per day. CramDesk does not store it. Cedar can read up to {voice} short answers a day. Your device takes over afterwards.', micStop: 'Finish and transcribe', micCancel: 'Cancel without sending', micRecording: 'Microphone active. Finish to check your question.', micPermission: 'Allow microphone access in your browser…', micLoading: 'Transcribing your question…', micDenied: 'Microphone access denied. Enable it in site settings or type your question.', micUnsupported: 'Dictation is unavailable in this browser. Type your question instead.', micEmpty: 'No usable speech. Move closer to the microphone and retry, or type your question.', micError: 'Transcription is unavailable. Retry or type your question.', micReady: 'Question transcribed: check the text before sending.',
    error: 'Generation is unavailable. Your work is saved; try again.', quota: 'Your page quota is insufficient for this generation.', expired: 'Your trial or subscription has expired.', service: 'The service or database is unavailable. Try again later.', unavailable: 'This PDF is unavailable or is still processing. Check it in your documents.', invalid: 'Check the course fields and try again.', login: 'Your session has expired. Sign in again to continue.', billing: 'View my subscription', signIn: 'Sign in again', loading: 'Loading…',
  },
} as const
export type LearningCopy = { [K in keyof typeof learningCopy.fr]: string }

export function learningError(code: string | null, copy: LearningCopy) {
  if (['quota_exceeded', 'insufficient_pages', 'daily_limit_reached'].includes(code || '')) return copy.quota
  if (['subscription_expired', 'access_expired'].includes(code || '')) return copy.expired
  if (['service_unavailable', 'usage_charge_failed', 'database_schema_missing', 'usage_check_failed', 'profile_not_found'].includes(code || '')) return copy.service
  if (code === 'dictation_daily_limit') return copy.micLimit
  if (code === 'learning_daily_limit') return copy.coachingLimit
  if (code === 'document_unavailable') return copy.unavailable
  if (code === 'topic_unsupported') return copy.unsupported
  if (code === 'source_unverified') return copy.unverified
  if (code === 'source_unavailable') return copy.sourceUnavailable
  if (code === 'invalid_request') return copy.invalid
  if (code === 'unauthorized') return copy.login
  if (['transcription_empty', 'invalid_audio'].includes(code || '')) return copy.micEmpty
  if (code === 'transcription_unavailable') return copy.micError
  if (code === 'speech_unavailable') return copy.audioError
  return copy.error
}
