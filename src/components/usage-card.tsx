'use client'

import Link from 'next/link'
import { ArrowUpRight, Gauge } from 'lucide-react'
import { useAuth } from './auth-provider'
import { getPlanLimits } from '@/lib/plans'
import { getTrialDaysRemaining, isSameUtcDay, isTrialExpired } from '@/lib/utils'
import { useLanguage } from '@/lib/i18n'

export function UsageCard() {
  const { profile } = useAuth()
  const { language, t } = useLanguage()

  if (!profile) return null
  const fr = language === 'fr'
  const trial = profile.subscription_status === 'trialing'
  const plan = getPlanLimits(profile.current_plan)
  const date = new Date(profile.usage_reset_at)
  const now = new Date()
  const currentMonth = date.getUTCMonth() === now.getUTCMonth() && date.getUTCFullYear() === now.getUTCFullYear()
  const usage = trial
    ? isSameUtcDay(profile.trial_usage_reset_at) ? profile.trial_pages_processed_today : 0
    : currentMonth ? profile.pages_processed_this_month : 0
  const limit = trial ? 200 : plan.pagesPerMonth
  const remaining = getTrialDaysRemaining(profile.trial_end_at)
  const period = t(trial ? 'pagesToday' : 'pagesThisMonth')
  const format = new Intl.NumberFormat(language)
  const expired = trial && isTrialExpired(profile.trial_end_at)
  const reached = usage >= limit
  const warning = trial
    ? fr ? reached ? 'Limite du jour atteinte' : 'Limite du jour bientôt atteinte'
      : reached ? 'Daily limit reached' : 'Approaching daily limit'
    : t(reached ? 'monthlyLimitReached' : 'monthlyLimitAlmostReached')

  return <aside className="cd-energy" aria-label={period}>
    {expired || (!trial && profile.subscription_status !== 'active')
      ? <span>{expired ? t('trialExpired') : t('manageSubscription')}</span>
      : <>
        <strong className="inline-flex items-center gap-2 text-[var(--cd-ink)]">
          <Gauge className="size-[18px]" aria-hidden />
          {trial ? t('freeTrial') : plan.name}
        </strong>
        <span className="tabular-nums">{format.format(usage)} / {format.format(limit)} {period.toLocaleLowerCase(language)}</span>
        <div role="progressbar" aria-label={period} aria-valuenow={Math.min(usage, limit)} aria-valuemin={0} aria-valuemax={limit} className="hidden h-1.5 w-24 overflow-hidden rounded-full bg-[#eee1d7] sm:block">
          <div className="h-full rounded-full bg-[var(--cd-brand)]" style={{width: `${Math.min(usage / limit * 100, 100)}%`}} />
        </div>
        {usage / limit >= .8 && <span className="font-semibold text-[var(--cd-brand-hover)]">{warning}</span>}
        {trial && <span>{t(remaining === 1 ? 'trialDayRemainingLabel' : 'trialDaysRemainingLabel').replace('{count}', format.format(remaining))}</span>}
      </>}
    <Link href="/billing" className="inline-flex min-h-11 items-center gap-1.5 font-medium hover:underline">
      {expired ? (fr ? 'Voir les forfaits' : 'View plans') : t('manage')}<ArrowUpRight className="size-4" aria-hidden />
    </Link>
  </aside>
}
