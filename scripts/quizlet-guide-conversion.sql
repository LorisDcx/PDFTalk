-- Conversion from the Quizlet guide, grouped by the button used to sign up.
-- Aggregate results only. Run as a project administrator, never in the browser.
-- Source and placement are attribution hints supplied by the signup client.
with signups as (
  select a.id, a.created_at, a.email_confirmed_at,
    case when a.raw_user_meta_data->>'signup_placement' in ('header','intro','demo','end')
      then a.raw_user_meta_data->>'signup_placement' else 'unknown' end as placement,
    a.raw_user_meta_data->>'signup_with_pdf' = 'true' as with_pdf
  from auth.users a
  where a.raw_user_meta_data->>'signup_source' = 'quizlet-guide'
    and a.created_at >= greatest(now() - interval '28 days', timestamptz '2026-12-12 00:00:00+00')
), activation as (
  select s.*, u.subscription_status,
    exists (select 1 from public.documents d where d.user_id = s.id and d.status = 'completed'
      and d.created_at >= s.created_at and d.created_at < s.created_at + interval '24 hours') as imported,
    exists (select 1 from public.documents d join public.flashcards f on f.document_id = d.id
      where d.user_id = s.id and f.created_at >= s.created_at and f.created_at < s.created_at + interval '24 hours') as made_cards
  from signups s left join public.users u on u.id = s.id
)
select coalesce(placement, 'all') as button,
  count(*) as signups,
  count(*) filter (where with_pdf) as selected_pdf,
  count(email_confirmed_at) as confirmed,
  count(*) filter (where imported) as pdf_in_24h,
  count(*) filter (where made_cards) as cards_in_24h,
  count(*) filter (where subscription_status = 'active') as currently_active,
  round(100.0 * count(*) filter (where imported and created_at <= now() - interval '24 hours')
    / nullif(count(*) filter (where created_at <= now() - interval '24 hours'), 0), 1) as mature_signup_to_pdf_pct
from activation group by grouping sets ((placement), ()) order by button;
