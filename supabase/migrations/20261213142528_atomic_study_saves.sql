-- Bind each attempt to its start time so a timed-out worker cannot finish a later retry.
alter table public.documents add column if not exists processing_started_at timestamptz;

create or replace function public.finish_study_import(
  p_user uuid, p_document uuid, p_started timestamptz, p_sheet jsonb
) returns text language plpgsql security invoker set search_path = '' as $$
declare
  doc public.documents%rowtype;
begin
  select * into doc from public.documents where id = p_document and user_id = p_user for update;
  if not found then return 'document_unavailable'; end if;
  if doc.status = 'completed' then return 'completed'; end if;
  if doc.status <> 'processing' or p_started is null or doc.processing_started_at is distinct from p_started then
    return 'processing_conflict';
  end if;
  if not public.consume_pages(p_user, doc.pages_count, true) then return 'quota_exceeded'; end if;

  insert into public.summaries(document_id, summary, key_clauses, risks, questions, actions, easy_reading, source_text, tokens_used)
  values (doc.id, p_sheet->'summary', p_sheet->'keyClauses', p_sheet->'risks', p_sheet->'questions',
          p_sheet->'actions', p_sheet->>'easyReading', p_sheet->>'sourceText', (p_sheet->>'tokensUsed')::integer)
  on conflict (document_id) do update set
    summary = excluded.summary, key_clauses = excluded.key_clauses, risks = excluded.risks,
    questions = excluded.questions, actions = excluded.actions, easy_reading = excluded.easy_reading,
    source_text = excluded.source_text, tokens_used = excluded.tokens_used, created_at = now();

  update public.documents set status = 'completed', document_type = p_sheet->>'documentType',
    processing_started_at = null where id = doc.id;
  return 'completed';
end;
$$;

-- Compare the original deck under a document lock. Concurrent regenerations
-- cannot replace each other or charge twice for the same initial deck.
create or replace function public.save_study_cards(
  p_user uuid, p_document uuid, p_expected uuid[], p_cards jsonb
) returns text language plpgsql security invoker set search_path = '' as $$
declare
  current_ids uuid[];
  card_count integer := jsonb_array_length(p_cards);
begin
  if card_count is null or card_count not between 5 and 200 then return 'generation_incomplete'; end if;
  perform 1 from public.documents where id = p_document and user_id = p_user and status = 'completed' for update;
  if not found then return 'document_unavailable'; end if;
  select array(select id from public.flashcards where document_id = p_document order by id) into current_ids;
  if current_ids is distinct from array(select unnest(p_expected) order by 1) then return 'deck_changed'; end if;
  if not public.consume_pages(p_user, (card_count + 4) / 5, false) then return 'quota_exceeded'; end if;
  delete from public.flashcards where document_id = p_document and id = any(current_ids);
  insert into public.flashcards(document_id, question, answer, source_ref, order_index)
    select p_document, item->>'question', item->>'answer', item->>'sourceRef', ordinality - 1
    from jsonb_array_elements(p_cards) with ordinality as cards(item, ordinality);
  return 'completed';
end;
$$;

revoke all on function public.finish_study_import(uuid,uuid,timestamptz,jsonb) from public, anon, authenticated;
revoke all on function public.save_study_cards(uuid,uuid,uuid[],jsonb) from public, anon, authenticated;
grant execute on function public.finish_study_import(uuid,uuid,timestamptz,jsonb) to service_role;
grant execute on function public.save_study_cards(uuid,uuid,uuid[],jsonb) to service_role;
