-- SKANPROOV: fraud case pop-ups as designed (Super Admin console).
-- Classify gains "Product leak" and an optional note, "Needs more data" becomes one of the choices,
-- escalating can be repeated as a follow-up and remembers when it was last sent, closing takes the
-- final classification and a summary in one step, and the assign list shows each person's open cases.
-- Escalating only records the step: the manufacturer is not notified yet (docs/DEFERRED.md, D30).

alter table public.fraud_cases drop constraint fraud_cases_classification_check;
alter table public.fraud_cases
  add constraint fraud_cases_classification_check
  check (classification in ('confirmed_counterfeit', 'product_leak', 'suspicious', 'false_alarm')),
  add column escalated_at timestamptz,
  add column resolution_notes text;

-- Staff with their open cases, for the Assign analyst pop-up.
drop function public.admin_staff();
create function public.admin_staff()
returns table (id uuid, full_name text, open_cases bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_super_admin() then raise exception 'not allowed'; end if;
  return query
  select p.id, p.full_name,
         (select count(*) from public.fraud_cases f where f.analyst_id = p.id and f.status <> 'resolved')
    from public.profiles p
   where p.account_type = 'super_admin'
   order by p.full_name;
end;
$$;
revoke execute on function public.admin_staff() from public, anon;
grant execute on function public.admin_staff() to authenticated;

-- Classify: records the conclusion, or (for "needs_more_data") keeps the case open for more evidence.
drop function public.classify_fraud_case(uuid, text);
create function public.classify_fraud_case(p_case uuid, p_classification text, p_note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status text;
  v_old text;
  v_note text := btrim(coalesce(p_note, ''));
begin
  if not public.is_super_admin() then raise exception 'not allowed'; end if;
  if p_classification not in ('confirmed_counterfeit', 'product_leak', 'suspicious', 'false_alarm', 'needs_more_data') then
    raise exception 'invalid classification';
  end if;
  if char_length(v_note) > 1000 then raise exception 'note length'; end if;

  select status, classification into v_status, v_old from public.fraud_cases where id = p_case for update;
  if v_status is null then raise exception 'case not found'; end if;
  if v_status = 'resolved' then raise exception 'case is resolved'; end if;

  if p_classification = 'needs_more_data' then
    if v_status = 'needs_more_data' then raise exception 'same status'; end if;
    update public.fraud_cases set status = 'needs_more_data', updated_at = now() where id = p_case;
    insert into public.fraud_case_notes (case_id, author_id, kind, body)
    values (p_case, auth.uid(), 'system', 'Marked as needing more data.' || coalesce(' ' || nullif(v_note, ''), ''));
  else
    if v_old is not distinct from p_classification then raise exception 'same classification'; end if;
    update public.fraud_cases set classification = p_classification, updated_at = now() where id = p_case;
    insert into public.fraud_case_notes (case_id, author_id, kind, body)
    values (p_case, auth.uid(), 'system', 'Classified as ' || replace(p_classification, '_', ' ') || '.' || coalesce(' ' || nullif(v_note, ''), ''));
  end if;
end;
$$;
revoke execute on function public.classify_fraud_case(uuid, text, text) from public, anon;
grant execute on function public.classify_fraud_case(uuid, text, text) to authenticated;

-- Escalate to the manufacturer, or send a follow-up when it is already awaiting a reply.
-- What was attached (scan records, consumer reports) is written into the note.
create function public.escalate_fraud_case(p_case uuid, p_message text, p_scans boolean, p_reports boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status text;
  v_msg text := btrim(coalesce(p_message, ''));
  v_attached text[] := '{}';
begin
  if not public.is_super_admin() then raise exception 'not allowed'; end if;
  if char_length(v_msg) < 3 then raise exception 'message required'; end if;
  if char_length(v_msg) > 1000 then raise exception 'note length'; end if;

  select status into v_status from public.fraud_cases where id = p_case for update;
  if v_status is null then raise exception 'case not found'; end if;
  if v_status = 'resolved' then raise exception 'case is resolved'; end if;

  if p_scans then v_attached := array_append(v_attached, 'scan records'); end if;
  if p_reports then v_attached := array_append(v_attached, 'consumer reports'); end if;

  update public.fraud_cases set status = 'awaiting_manufacturer', escalated_at = now(), updated_at = now() where id = p_case;
  insert into public.fraud_case_notes (case_id, author_id, kind, body)
  values (
    p_case, auth.uid(), 'action',
    case when v_status = 'awaiting_manufacturer' then 'Follow-up sent to the manufacturer. ' else 'Escalated to the manufacturer. ' end
      || v_msg
      || case when cardinality(v_attached) > 0 then ' Attached: ' || array_to_string(v_attached, ', ') || '.' else '' end
  );
end;
$$;
revoke execute on function public.escalate_fraud_case(uuid, text, boolean, boolean) from public, anon;
grant execute on function public.escalate_fraud_case(uuid, text, boolean, boolean) to authenticated;

-- Close: sets the final classification, the summary and optional resolution notes in one step.
drop function public.close_fraud_case(uuid, text);
create function public.close_fraud_case(p_case uuid, p_classification text, p_summary text, p_resolution text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status text;
  v_summary text := btrim(coalesce(p_summary, ''));
  v_res text := btrim(coalesce(p_resolution, ''));
begin
  if not public.is_super_admin() then raise exception 'not allowed'; end if;
  if p_classification not in ('confirmed_counterfeit', 'product_leak', 'suspicious', 'false_alarm') then raise exception 'classify first'; end if;
  if char_length(v_summary) < 3 or char_length(v_summary) > 1000 then raise exception 'summary required'; end if;
  if char_length(v_res) > 1000 then raise exception 'note length'; end if;

  select status into v_status from public.fraud_cases where id = p_case for update;
  if v_status is null then raise exception 'case not found'; end if;
  if v_status = 'resolved' then raise exception 'case is resolved'; end if;

  update public.fraud_cases
     set status = 'resolved', classification = p_classification, closed_at = now(), due_at = null,
         closing_summary = v_summary, resolution_notes = nullif(v_res, ''), updated_at = now()
   where id = p_case;
  insert into public.fraud_case_notes (case_id, author_id, kind, body)
  values (p_case, auth.uid(), 'system',
          'Case closed as ' || replace(p_classification, '_', ' ') || '. ' || v_summary || coalesce(' Resolution: ' || nullif(v_res, ''), ''));
end;
$$;
revoke execute on function public.close_fraud_case(uuid, text, text, text) from public, anon;
grant execute on function public.close_fraud_case(uuid, text, text, text) to authenticated;
