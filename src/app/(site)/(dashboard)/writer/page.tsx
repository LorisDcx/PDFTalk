'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/components/auth-provider'
import { useLanguage } from '@/lib/i18n'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  PenTool,
  Sparkles,
  FileText,
  BookOpen,
  Loader2,
  Copy,
  Check,
  Wand2,
  GraduationCap,
  MessageSquare,
  RefreshCw
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useToast } from '@/components/ui/use-toast'

type WritingType = 'dissertation' | 'commentaire' | 'humanize'

interface WritingConfig {
  type: WritingType
  title: string
  description: string
  icon: React.ReactNode
  placeholder: string
  fields: {
    subject?: boolean
    thesis?: boolean
    text?: boolean
  }
}

const WRITING_CONFIGS: Record<WritingType, WritingConfig> = {
  dissertation: {
    type: 'dissertation',
    title: 'Dissertation',
    description: 'Rédaction structurée avec intro, développement et conclusion',
    icon: <BookOpen className="h-5 w-5" />,
    placeholder: 'Ex: "La liberté est-elle une illusion ?" ou "Le progrès technique est-il toujours un progrès ?"',
    fields: { subject: true, thesis: true }
  },
  commentaire: {
    type: 'commentaire',
    title: 'Commentaire de texte',
    description: 'Analyse littéraire approfondie d\'un extrait',
    icon: <FileText className="h-5 w-5" />,
    placeholder: 'Collez ici le texte à commenter...',
    fields: { text: true, subject: true }
  },
  humanize: {
    type: 'humanize',
    title: 'Humaniseur',
    description: 'Rendre un texte IA plus naturel et humain',
    icon: <Wand2 className="h-5 w-5" />,
    placeholder: 'Collez ici le texte généré par IA à humaniser...',
    fields: { text: true }
  }
}

export default function WriterPage() {
  const { user, isLoading: authLoading, refreshProfile } = useAuth()
  const { t, language } = useLanguage()
  const c = language === 'fr'
    ? { text: 'Entre le texte à reformuler.', subject: 'Entre un sujet.', comment: 'Entre le texte à commenter.', failed: 'La génération a échoué. Réessaie dans un instant.', copied: 'Le texte a été copié dans le presse-papier.', copyError: 'La copie a échoué. Sélectionne le texte pour le copier.', credits: 'Crédits de reformulation restants', month: 'ce mois-ci', loading: 'Chargement des crédits…' }
    : { text: 'Enter the text to rewrite.', subject: 'Enter a subject.', comment: 'Enter the text to analyse.', failed: 'Generation failed. Try again shortly.', copied: 'The text was copied to your clipboard.', copyError: 'Copy failed. Select the text to copy it.', credits: 'Rewriting credits remaining', month: 'this month', loading: 'Loading credits…' }
  const router = useRouter()
  const { toast } = useToast()

  const [creditError, setCreditError] = useState(false)
  const [creditAttempt, setCreditAttempt] = useState(0)
  const [drafts, setDrafts] = useState<Partial<Record<WritingType, { subject: string; thesis: string; inputText: string; result: string }>>>({})
  const [activeType, setActiveType] = useState<WritingType>('dissertation')
  const [subject, setSubject] = useState('')
  const [thesis, setThesis] = useState('')
  const [inputText, setInputText] = useState('')
  const [result, setResult] = useState('')
  const [isGenerating, setIsGenerating] = useState(false)
  const [copied, setCopied] = useState(false)
  const [wordCount, setWordCount] = useState<number>(1500)
  const [humanizerCreditsRemaining, setHumanizerCreditsRemaining] = useState<number | null>(null)
  const [humanizerCreditsLimit, setHumanizerCreditsLimit] = useState<number | null>(null)

  useEffect(() => {
    if (!authLoading && !user) router.replace('/login')
  }, [authLoading, router, user])

  useEffect(() => {
    let current = true
    const fetchCredits = async () => {
      if (!user) return
      try {
        const res = await fetch('/api/writer/credits')
        const data = await res.json()
        if (!current) return
        if (res.ok && data?.creditsRemaining !== undefined) {
          setHumanizerCreditsRemaining(data.creditsRemaining)
          setHumanizerCreditsLimit(data.creditsLimit)
        } else setCreditError(true)
      } catch (err) {
        if (current) setCreditError(true)
        console.error('Failed to load humanizer credits', err)
      }
    }
    void fetchCredits()
    return () => { current = false }
  }, [user, creditAttempt])

  const config = WRITING_CONFIGS[activeType]

  if (authLoading || !user) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    )
  }

  const handleGenerate = async () => {
    if (activeType === 'humanize' && !inputText.trim()) {
      toast({ title: t('error'), description: c.text, variant: 'destructive' })
      return
    }
    if (activeType === 'dissertation' && !subject.trim()) {
      toast({ title: t('error'), description: c.subject, variant: 'destructive' })
      return
    }
    if (activeType === 'commentaire' && !inputText.trim()) {
      toast({ title: t('error'), description: c.comment, variant: 'destructive' })
      return
    }

    setIsGenerating(true)

    try {
      const response = await fetch('/api/writer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: activeType,
          subject: subject.trim(),
          thesis: thesis.trim(),
          text: inputText.trim(),
          wordCount
        })
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(language === 'fr' ? data.error || c.failed : c.failed)
      }

      if (data.pagesUsed > 0) void refreshProfile().catch(() => undefined)
      setResult(data.content)
      if (activeType === 'humanize') {
        if (typeof data.creditsRemaining === 'number') {
          setHumanizerCreditsRemaining(data.creditsRemaining)
        }
        if (typeof data.creditsLimit === 'number') {
          setHumanizerCreditsLimit(data.creditsLimit)
        }
      }
    } catch (error: unknown) {
      toast({
        title: t('error'),
        description: error instanceof Error ? error.message : c.failed,
        variant: 'destructive'
      })
    } finally {
      setIsGenerating(false)
    }
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(result)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
      toast({ title: t('copied'), description: c.copied })
    } catch { toast({ title: t('error'), description: c.copyError, variant: 'destructive' }) }
  }

  function switchEditor(type: WritingType) {
    if (type === activeType || isGenerating) return
    setDrafts(previous => ({ ...previous, [activeType]: { subject, thesis, inputText, result } }))
    setActiveType(type)
    setSubject(drafts[type]?.subject || '')
    setThesis(drafts[type]?.thesis || '')
    setInputText(drafts[type]?.inputText || '')
    setResult(drafts[type]?.result || '')
    setCopied(false)
  }

  return (
    <div className="cd-page">
      <div className="mx-auto max-w-6xl">
      <header className="mb-6">
        <h1 className="cd-title">{t('writerTitle')}</h1>
        <p className="cd-meta mt-3 max-w-2xl">{t('writerSubtitle')}</p>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        {/* Left Panel - Input */}
        <div className="flex min-w-0 flex-col gap-5">
          {/* Type Selection */}
          <div className="flex flex-wrap gap-2">
            {(Object.keys(WRITING_CONFIGS) as WritingType[]).map((type) => {
              const cfg = WRITING_CONFIGS[type]
              return (
                <button
                  key={type}
                  type="button"
                  className={cn(
                    "flex min-h-11 items-center gap-2 rounded-xl border px-3 text-left transition-colors",
                    activeType === type
                      ? "border-[var(--cd-brand)] bg-[var(--cd-wash)] text-[var(--cd-brand-hover)]"
                      : "border-[#ead9cf] bg-white hover:border-[#c6a8bd]"
                  )}
                  aria-pressed={activeType === type}
                  disabled={isGenerating}
                  onClick={() => switchEditor(type)}
                >
                  <span aria-hidden="true" className="[&>svg]:size-4">{cfg.icon}</span>
                  <span className="block text-sm font-semibold">{t(type === 'dissertation' ? 'dissertation' : type === 'commentaire' ? 'commentaire' : 'humanizer')}</span>
                </button>
              )
            })}
          </div>

          {/* Input Form */}
          <Card className="flex min-w-0 flex-col cd-panel shadow-none">
            <CardHeader>
              <CardTitle className="font-editorial flex items-center gap-2 text-2xl">
                {config.icon}
                {t(activeType === 'dissertation' ? 'dissertation' : activeType === 'commentaire' ? 'commentaire' : 'humanizer')}
              </CardTitle>
              <CardDescription>{t(activeType === 'dissertation' ? 'dissertationDesc' : activeType === 'commentaire' ? 'commentaireDesc' : 'humanizerDesc')}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Subject field */}
              {config.fields.subject && (
                <div className="space-y-2">
                  <Label htmlFor="subject">
                    {activeType === 'commentaire' ? t('analysisAxis') : t('subject')}
                  </Label>
                  <Input
                    id="subject"
                    placeholder={activeType === 'dissertation' ? t('dissertationPlaceholder') : t('analysisPlaceholder')}
                    value={subject}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSubject(e.target.value)}
                  />
                </div>
              )}

              {/* Thesis field for dissertation */}
              {config.fields.thesis && (
                <div className="space-y-2">
                  <Label htmlFor="thesis">{t('thesisAngle')}</Label>
                  <Input
                    id="thesis"
                    placeholder={t('thesisPlaceholder')}
                    value={thesis}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => setThesis(e.target.value)}
                  />
                </div>
              )}

              {activeType === 'humanize' && (
                <div className="rounded-xl bg-[var(--cd-wash)] px-4 py-3 text-sm" role="status">
                  {creditError ? <>
                    {language === 'fr' ? 'Crédits indisponibles.' : 'Unable to load credits.'}
                    <button className="cd-link ms-3" type="button" onClick={() => { setCreditError(false); setCreditAttempt(value => value + 1) }}>{language === 'fr' ? 'Réessayer' : 'Retry'}</button>
                  </> : humanizerCreditsRemaining !== null && humanizerCreditsLimit !== null ?
                    `${c.credits} · ${humanizerCreditsRemaining}/${humanizerCreditsLimit} ${c.month}` : c.loading}
                </div>
              )}

              {/* Text field */}
              {config.fields.text && (
                <div className="space-y-2">
                  <Label htmlFor="text">
                    {activeType === 'humanize' ? t('textToHumanize') : t('textToComment')}
                  </Label>
                  <Textarea
                    id="text"
                    placeholder={activeType === 'humanize' ? t('humanizerPlaceholder') : t('commentairePlaceholder')}
                    value={inputText}
                    onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setInputText(e.target.value)}
                    className="min-h-[200px] resize-none"
                  />
                  <p className="text-xs text-muted-foreground text-right">
                    {inputText.split(/\s+/).filter(Boolean).length} {t('words')}
                  </p>
                </div>
              )}

              {/* Word count for dissertation/commentaire */}
              {activeType !== 'humanize' && (
                <div className="space-y-2">
                  <Label>{t('desiredLength')}</Label>
                  <Select value={wordCount.toString()} onValueChange={(v) => setWordCount(parseInt(v))}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="800">~800 {t('words')} ({t('short')})</SelectItem>
                      <SelectItem value="1500">~1500 {t('words')} ({t('standard')})</SelectItem>
                      <SelectItem value="2500">~2500 {t('words')} ({t('developed')})</SelectItem>
                      <SelectItem value="3000">~3000 {t('words')} ({t('indepth')})</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}

              <Button
                className="cd-action w-full"
                onClick={handleGenerate}
                disabled={isGenerating}
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    {t('generating')}
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4 mr-2" />
                    {t('generate')}
                  </>
                )}
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* Right Panel - Result */}
        <div className="min-w-0">
          <Card className="flex min-h-[180px] flex-col lg:min-h-[430px] cd-panel shadow-none lg:sticky lg:top-24 lg:min-h-[620px]">
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <CardTitle className="font-editorial flex items-center gap-2 text-2xl">
                  <MessageSquare className="h-5 w-5" />
                  {t('generatedResult')}
                </CardTitle>
                {result && (
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={handleCopy} aria-label={t('copy')}>
                      {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                    </Button>
                    <Button variant="outline" size="sm" onClick={handleGenerate} disabled={isGenerating} aria-label={t('regenerate')}>
                      <RefreshCw className={cn("h-4 w-4", isGenerating && "animate-spin")} />
                    </Button>
                  </div>
                )}
              </div>
              {result && (
                <p className="text-xs text-muted-foreground">
                  {result.split(/\s+/).filter(Boolean).length} {t('words')}
                </p>
              )}
            </CardHeader>
            <CardContent className="min-h-0 flex-1">
              {isGenerating ? (
                <div className="flex min-h-[330px] flex-col items-center justify-center text-center">
                  <Loader2 className="mb-5 size-9 animate-spin text-[#b84432]" />
                  <p className="text-muted-foreground">{t('generating')}</p>
                  <p className="text-xs text-muted-foreground mt-1">{t('canTakeUpTo1Min')}</p>
                </div>
              ) : result ? (
                <div className="prose prose-sm dark:prose-invert max-w-none lg:max-h-[65vh] lg:overflow-y-auto">
                  <div className="whitespace-pre-wrap text-sm leading-7">
                    {result}
                  </div>
                </div>
              ) : (
                <div className="flex min-h-[330px] flex-col items-center justify-center rounded-xl border border-dashed border-[#e8dfe5] bg-[#fcf9fb] px-6 text-center">
                  <span className="mb-5 flex size-14 items-center justify-center rounded-2xl bg-[#f1e5ed] text-[#805e76]"><PenTool className="size-6" /></span>
                  <p className="font-editorial text-2xl text-[#3c2c3b]">{t('resultWillAppearHere')}</p>
                  <p className="mt-2 max-w-xs text-sm leading-6 text-[#867b86]">{t('fillFormAndGenerate')}</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Tips */}
      <div className="mt-8 rounded-[1.4rem] border border-[#ead9cf] bg-[#f7f0f5] p-6">
        <h3 className="font-editorial mb-5 flex items-center gap-2 text-2xl">
          <GraduationCap className="h-5 w-5 text-primary" />
          {t('tipsTitle')}
        </h3>
        <div className="grid md:grid-cols-3 gap-4 text-sm text-muted-foreground">
          <div>
            <p className="font-medium text-foreground mb-1">{t('dissertation')}</p>
            <p>{t('tipDissertation')}</p>
          </div>
          <div>
            <p className="font-medium text-foreground mb-1">{t('commentaire')}</p>
            <p>{t('tipCommentaire')}</p>
          </div>
          <div>
            <p className="font-medium text-foreground mb-1">{t('humanizer')}</p>
            <p>{t('tipHumanizer')}</p>
          </div>
        </div>
      </div>
      </div>
    </div>
  )
}
