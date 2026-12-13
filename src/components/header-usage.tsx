'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { useLanguage } from '@/lib/i18n'
import { getPageBalance } from '@/lib/page-balance'
import { getPlanLimits } from '@/lib/plans'
import type { User } from '@/types/database'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from './ui/dropdown-menu'

const labels = {
  fr: ['Pages restantes', 'Utilisées'],
  en: ['Pages left', 'Used'],
  es: ['Páginas restantes', 'Usadas'],
  de: ['Seiten übrig', 'Verbraucht'],
  it: ['Pagine rimaste', 'Usate'],
  pt: ['Páginas restantes', 'Usadas'],
  zh: ['剩余页数', '已用'],
  ja: ['残りのページ数', '使用済み'],
  ar: ['الصفحات المتبقية', 'المستخدمة'],
}

export function HeaderUsage({ profile }: { profile: User }) {
  const { language, t } = useLanguage()
  const [left, spent] = labels[language]
  const [tick, setTick] = useState(0)
  const { active, trial, remaining, limit, used } = getPageBalance(profile)
  useEffect(() => {
    if (!active) return
    const reset = new Date()
    reset.setUTCHours(24, 0, 0, 0)
    const next = trial ? Math.min(reset.getTime(), Date.parse(profile.trial_end_at)) : reset.getTime()
    const timer = setTimeout(() => setTick(n => n + 1), next - Date.now() + 100)
    return () => clearTimeout(timer)
  }, [active, trial, profile.trial_end_at, tick])

  if (!active || !Number.isFinite(trial ? profile.trial_pages_processed_today : profile.pages_processed_this_month)) return null
  const format = new Intl.NumberFormat(language).format
  const balance = `${format(remaining)} / ${format(limit)}`
  const period = t(trial ? 'pagesToday' : 'pagesThisMonth')
  const description = `${left} ${balance} · ${period} · ${spent} ${format(used)}`
  return <DropdownMenu dir={language === 'ar' ? 'rtl' : 'ltr'}>
    <DropdownMenuTrigger asChild>
      <button type="button" aria-label={description}
        className="cd-header-usage inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl px-1.5 text-start text-[var(--cd-ink)] outline-none hover:bg-white focus-visible:ring-2 focus-visible:ring-[var(--cd-brand)]">
        <svg viewBox="0 0 24 24" className="size-6 -rotate-90 max-[349px]:hidden" fill="none" strokeWidth="3" aria-hidden="true">
          <circle cx="12" cy="12" r="9" stroke="var(--cd-line)" />
          {remaining > 0 && <circle cx="12" cy="12" r="9" stroke="var(--cd-brand)" pathLength="100" strokeDasharray={`${100 * remaining / limit} 100`} strokeLinecap="round" />}
        </svg>
        <span className="grid whitespace-nowrap">
          <bdi dir="ltr" className="text-sm font-semibold tabular-nums">{balance}</bdi>
          <span className="text-xs text-[var(--cd-muted)]">{left}</span>
        </span>
      </button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" sideOffset={10} collisionPadding={12} className="w-72 rounded-2xl border-[var(--cd-line)] p-2 text-[var(--cd-ink)]">
      <DropdownMenuLabel className="space-y-2 px-3 py-2 text-sm font-normal">
        <p className="font-semibold">{trial ? t('freeTrial') : getPlanLimits(profile.current_plan).name} · {period}</p>
        <p className="flex items-center justify-between gap-2">{left}<bdi dir="ltr" className="font-semibold tabular-nums">{balance}</bdi></p>
        <p className="flex justify-between gap-2 text-[var(--cd-muted)]">{spent}<bdi className="tabular-nums">{format(used)}</bdi></p>
      </DropdownMenuLabel>
      <DropdownMenuItem asChild>
        <Link href="/billing" className="min-h-11 justify-between rounded-xl px-3 text-[var(--cd-brand-hover)]">
          {t('manageSubscription')}<ArrowUpRight className="size-4" aria-hidden="true" />
        </Link>
      </DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>
}
