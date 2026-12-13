import assert from 'node:assert/strict'
import { getPageBalance } from '../src/lib/page-balance.ts'

const clock = new Date('2026-12-31T23:59:59Z')
const profile = {
  subscription_status: 'trialing', current_plan: null, trial_end_at: '2027-01-03T00:00:00Z',
  trial_pages_processed_today: 48, trial_usage_reset_at: '2026-12-31T08:00:00Z',
  pages_processed_this_month: 135, usage_reset_at: '2026-12-20T08:00:00Z',
}
const balance = (changes = {}, now = clock) => getPageBalance({ ...profile, ...changes }, now)
assert.deepEqual(balance(), { active: true, trial: true, monthly: 135, used: 48, limit: 200, remaining: 152 })
assert.equal(balance({ trial_pages_processed_today: 200 }).remaining, 0)
assert.equal(balance({ trial_usage_reset_at: '2026-12-30T23:59:59Z' }).remaining, 200)
assert.equal(balance({ trial_end_at: clock.toISOString() }).active, false)
assert.equal(balance({ subscription_status: 'past_due' }).active, false)
for (const [plan, limit] of Object.entries({ starter: 300, student: 800, graduate: 10000, pro: 10000 })) {
  const account = { subscription_status: 'active', current_plan: plan }
  assert.equal(balance(account).remaining, limit - 135)
  assert.equal(balance({ ...account, pages_processed_this_month: limit + 1 }).remaining, 0)
  assert.equal(balance(account, new Date('2027-01-01T00:00:00Z')).remaining, limit)
}
console.log('Daily and monthly page balances, limits, legacy plans and UTC resets passed')
