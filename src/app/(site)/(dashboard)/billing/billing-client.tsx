'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useAuth } from '@/components/auth-provider'
import { Button } from '@/components/ui/button'
import { useToast } from '@/components/ui/use-toast'
import { PLANS, PlanId } from '@/lib/plans'
import { Loader2, Check } from 'lucide-react'
import { getTrialDaysRemaining, isTrialExpired } from '@/lib/utils'
import { useLanguage } from '@/lib/i18n'

export default function BillingPage() {
  const { user, profile, isLoading: authLoading, refreshProfile } = useAuth()
  const [isLoading, setIsLoading] = useState<string | null>(null)
  const router = useRouter()
  const searchParams = useSearchParams()
  const { toast } = useToast()
  const { t, language } = useLanguage()
  const fr = language === 'fr'
  const [unavailable, setUnavailable] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const handledRedirect = useRef(false)

  useEffect(() => {
    if (!user || profile) return
    const timer = setTimeout(() => setUnavailable(true), 5000)
    return () => clearTimeout(timer)
  }, [user, profile])

  const retryProfile = async () => {
    setIsLoading('profile')
    try { await refreshProfile() }
    catch { setUnavailable(true) }
    finally { setIsLoading(null) }
  }

  // Handle success/canceled from Stripe redirect
  useEffect(() => {
    if (handledRedirect.current || !user) return
    const success = searchParams.get('success')
    const canceled = searchParams.get('canceled')
    
    if (success === 'true') {
      handledRedirect.current = true
      void refreshProfile().catch(error => console.error('Billing profile refresh failed:', error))
      queueMicrotask(() => setConfirming(true))
      // Clean URL
      router.replace('/billing')
    } else if (canceled === 'true') {
      handledRedirect.current = true
      toast({
        title: t('paymentCanceled'),
        description: t('paymentCanceledDesc'),
        variant: 'destructive',
      })
      router.replace('/billing')
    }
  }, [searchParams, refreshProfile, toast, router, t, user])

  useEffect(() => {
    if (!confirming) return
    if (profile?.subscription_status === 'active') {
      queueMicrotask(() => setConfirming(false))
      toast({ title: t('paymentSuccess'), description: t('paymentSuccessDesc') })
      return
    }
    const timer = setTimeout(() => { void refreshProfile().catch(() => undefined) }, 3500)
    return () => clearTimeout(timer)
  }, [confirming, profile?.subscription_status, refreshProfile, t, toast])

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/login')
    }
  }, [user, authLoading, router])

  const handleSubscribe = async (planId: PlanId) => {
    setIsLoading(planId)

    try {
      const response = await fetch('/api/billing/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ planId }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.code === 'billing_unavailable' ? t('billingUnavailable') : data.error || t('unexpectedError'))
      }

      // Check if plan was switched (no redirect needed)
      if (data.switched) {
        toast({
          title: t('planSwitched'),
          description: t('planSwitchedDesc'),
        })
        await retryProfile()
        return
      }

      // Redirect to Stripe Checkout for new subscription
      window.location.assign(data.url)
    } catch (error: unknown) {
      toast({
        title: t('error'),
        description: error instanceof Error ? error.message : t('unexpectedError'),
        variant: 'destructive',
      })
    } finally {
      setIsLoading(null)
    }
  }

  const handleManageSubscription = async () => {
    setIsLoading('manage')

    try {
      const response = await fetch('/api/billing/portal', {
        method: 'POST',
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Failed to create portal session')
      }

      window.location.assign(data.url)
    } catch (error: unknown) {
      toast({
        title: t('error'),
        description: error instanceof Error ? error.message : t('unexpectedError'),
        variant: 'destructive',
      })
    } finally {
      setIsLoading(null)
    }
  }

  if (authLoading || !user) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  const isInTrial = profile?.subscription_status === 'trialing' && !!profile.trial_end_at && !isTrialExpired(profile.trial_end_at)
  const trialDays = profile?.trial_end_at ? getTrialDaysRemaining(profile.trial_end_at) : 0
  const hasActiveSubscription = profile?.subscription_status === 'active'
  
  // Map old plan names to new ones for backwards compatibility
  const getPlanName = (planId: string | null | undefined): string => {
    if (!planId) return 'Starter'
    // Map old plan names to new ones
    const planMapping: Record<string, string> = {
      'basic': 'Starter',
      'growth': 'Student', 
      'pro': 'Graduate',
      'starter': 'Starter',
      'student': 'Student',
      'graduate': 'Graduate',
      // Legacy name
      'intense': 'Graduate',
    }
    return planMapping[planId] || planId
  }

  return (
    <div className="cd-page">
      <div className="mx-auto max-w-6xl">
        <h1 className="cd-title mb-6">{t('billingTitle')}</h1>
        <section className="mb-8 flex flex-wrap items-center justify-between gap-4 rounded-[var(--cd-radius-panel)] border border-[#efd6c0] bg-[var(--cd-wash)] p-5 sm:px-7" aria-live="polite">
          {confirming || !profile ? <>
            <p>{confirming ? (fr ? 'En attente de confirmation de ton abonnement.' : 'Waiting for subscription confirmation.') :
              unavailable ? (fr ? 'Impossible de vérifier ton abonnement pour le moment.' : 'Unable to check your subscription right now.') :
              (fr ? 'Vérification de ton abonnement…' : 'Checking your subscription…')}</p>
            {(unavailable || confirming) && <button className="cd-outline" onClick={retryProfile} disabled={!!isLoading}>
              {isLoading && <Loader2 className="animate-spin" />}{fr ? 'Actualiser' : 'Refresh'}
            </button>}
          </> : <>
            <p className="text-lg font-semibold">
              {hasActiveSubscription ? `${t('currentPlan')} · ${getPlanName(profile.current_plan)}` :
                profile.subscription_status === 'past_due' ? (fr ? 'Paiement à régulariser' : 'Payment overdue') :
                isInTrial ? t(trialDays === 1 ? 'trialDayRemainingLabel' : 'trialDaysRemainingLabel').replace('{count}', new Intl.NumberFormat(language).format(trialDays)) :
                profile.subscription_status === 'trialing' ? (fr ? 'Ton essai est terminé' : 'Your trial has ended') :
                (fr ? 'Aucun abonnement actif' : 'No active subscription')}
            </p>
            {(hasActiveSubscription || profile.subscription_status === 'past_due') &&
              <Button variant="outline" className="cd-outline" onClick={handleManageSubscription} disabled={!!isLoading}>
                {isLoading === 'manage' && <Loader2 className="animate-spin" />}{fr ? 'Gérer mon abonnement' : t('manageSubscription')}
              </Button>}
          </>}
        </section>

        <div className="grid gap-5 lg:grid-cols-3">
          {(Object.entries(PLANS) as [PlanId, typeof PLANS[PlanId]][]).map(([planId, plan]) => {
            const current = hasActiveSubscription && getPlanName(profile.current_plan) === plan.name
            const featured = planId === 'student' && !hasActiveSubscription
            return <section key={planId} className={`cd-panel flex flex-col p-6 ${featured ? 'ring-2 ring-[var(--cd-brand)]' : ''}`}>
              <h2 className="flex items-center justify-between gap-2 text-xl font-semibold">
                {plan.name}
                {featured && <span className="text-sm text-[var(--cd-brand-hover)]">{t('mostPopular')}</span>}
              </h2>
              <p className="cd-meta mt-3">
                <span className="cd-heading text-[var(--cd-ink)]">{new Intl.NumberFormat(language, { style: 'currency', currency: 'EUR' }).format(plan.price)}</span>
                {t('perMonth')}
              </p>
              <p className="my-5 border-y border-[var(--cd-line)] py-4 font-semibold">
                {new Intl.NumberFormat(language).format(plan.pagesPerMonth)} {t('pagesPerMonth')}
              </p>
              <ul className="mb-6 flex-1 space-y-3">
                {[...plan.featureKeys.filter(key => !key.startsWith('planFeaturePages')).map(key => t(key)),
                  ({
                    fr: 'Réponses vocales Cedar par jour', en: 'Cedar voice replies per day', es: 'Respuestas de voz Cedar al día',
                    de: 'Cedar-Sprachantworten pro Tag', it: 'Risposte vocali Cedar al giorno', pt: 'Respostas de voz Cedar por dia',
                    zh: '每日 Cedar 语音回复次数', ja: 'Cedar の音声回答（1日）', ar: 'ردود Cedar الصوتية يوميًا',
                  })[language] + ' · ' + new Intl.NumberFormat(language).format(plan.tutorVoicesPerDay),
                  t('humanizerCreditsPerMonth').replace('{count}', new Intl.NumberFormat(language).format(plan.humanizerCredits)),
                ].map(feature => <li key={feature} className="flex items-start gap-2 text-sm leading-5">
                  <Check className="mt-0.5 size-4 shrink-0 text-[#497257]" aria-hidden />{feature}
                </li>)}
              </ul>
              <Button className={featured ? 'cd-action' : 'cd-outline'} variant={featured ? 'default' : 'outline'}
                disabled={!profile || confirming || current || !!isLoading || profile.subscription_status === 'past_due'}
                onClick={() => handleSubscribe(planId)}>
                {isLoading === planId && <Loader2 className="animate-spin" />}
                {current ? t('currentPlanBadge') : hasActiveSubscription ? (fr ? `Passer à ${plan.name}` : `Switch to ${plan.name}`) : t('subscribe')}
              </Button>
            </section>
          })}
        </div>

        <h2 className="cd-heading mb-4 mt-10">{t('faqTitle')}</h2>
        <div className="divide-y divide-[var(--cd-line)]">
          {(['faqUpgrade', 'faqExceed', 'faqCancel', 'faqRefunds'] as const).map(question =>
            <details key={question}>
              <summary className="cursor-pointer py-4 font-semibold">{t(question)}</summary>
              <p className="max-w-3xl pb-5 leading-7 text-[var(--cd-muted)]">{t(`${question}Answer` as const)}</p>
            </details>)}
        </div>
      </div>
    </div>
  )
}
