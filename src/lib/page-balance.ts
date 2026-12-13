import type { User } from '@/types/database'
import { getPlanLimits } from './plans.ts'
import { isSameUtcDay } from './utils.ts'

export const TRIAL_DAILY_LIMIT = 200
type UsageProfile = Pick<User, 'current_plan' | 'subscription_status' | 'trial_end_at' | 'usage_reset_at' |
  'pages_processed_this_month' | 'trial_usage_reset_at' | 'trial_pages_processed_today'>

export function sameUtcMonth(a: Date, b: Date) {
  return a.getUTCFullYear() === b.getUTCFullYear() && a.getUTCMonth() === b.getUTCMonth()
}

export function isTrial(profile: { subscription_status: string | null; trial_end_at: string }, now: Date) {
  return profile.subscription_status === 'trialing' && new Date(profile.trial_end_at) > now
}

// The header, dashboard and API must agree even before the first charge of a new UTC period.
export function getPageBalance(profile: UsageProfile, now = new Date()) {
  const trial = isTrial(profile, now)
  const monthly = sameUtcMonth(new Date(profile.usage_reset_at), now) ? profile.pages_processed_this_month || 0 : 0
  const daily = isSameUtcDay(profile.trial_usage_reset_at, now) ? profile.trial_pages_processed_today || 0 : 0
  const active = trial || profile.subscription_status === 'active'
  const limit = trial ? TRIAL_DAILY_LIMIT : active ? getPlanLimits(profile.current_plan).pagesPerMonth : 0
  const used = trial ? daily : monthly
  return { trial, active, monthly, used, limit, remaining: Math.max(0, limit - used) }
}
