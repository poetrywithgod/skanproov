-- SKANPROOV: working a fraud case (Super Admin console, Phase 1, part 2).
-- Notes, classification, status changes, escalation, closing, and the scan timeline for a case's batch.
-- Every function needs a Super Admin. Escalating only records the step: the manufacturer is not
-- notified yet (docs/DEFERRED.md, D30).

alter table public.fraud_cases
  add column classification text check (classification in ('confirmed_counterfeit', 'suspicious', 'false_alarm')),
  add column closing_summary text;

-- A note written by staff.
create function public.add_fraud_note(p_case uuid, p_kind text, p_body text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_body text := btrim(coalesce(p_body, ''));
begin
  if not public.is_super_admin() then raise exception 'not allowed'; end if;
  if p_kind not in ('observation', 'evidence', 'action') then raise exception 'invalid note type'; end if;
  if char_length(v_body) < 1 or char_length(v_body) > 2000 then raise exception 'note length'; end if;
  if not exists (select 1 from public.fraud_cases where id = p_case) then raise exception 'case not found'; end if;

  insert into public.fraud_case_notes (case_id, author_id, kind, body) values (p_case, auth.uid(), p_kind, v_body);
  update public.fraud_cases set updated_at = now() where id = p_case;
end;
$$;

-- Records what the team concluded.
create function public.classify_fraud_case(p_case uuid, p_classification text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status text;
  v_old text;
begin
  if not public.is_super_admin() then raise exception 'not allowed'; end if;
  if p_classification not in ('confirmed_counterfeit', 'suspicious', 'false_alarm') then raise exception 'invalid classification'; end if;

  select status, classification into v_status, v_old from public.fraud_cases where id = p_case for update;
  if v_status is null then raise exception 'case not found'; end if;
  if v_status = 'resolved' then raise exception 'case is resolved'; end if;
  if v_old is not distinct from p_classification then raise exception 'same classification'; end if;

  update public.fraud_cases set classification = p_classification, updated_at = now() where id = p_case;
  insert into public.fraud_case_notes (case_id, author_id, kind, body)
  values (p_case, auth.uid(), 'system', 'Classified as ' || replace(p_classification, '_', ' ') || '.');
end;
$$;

-- Moves a case between the working statuses. Closing has its own function.
create function public.set_fraud_status(p_case uuid, p_status text, p_message text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old text;
  v_msg text := btrim(coalesce(p_message, ''));
begin
  if not public.is_super_admin() then raise exception 'not allowed'; end if;
  if p_status not in ('under_investigation', 'awaiting_manufacturer', 'needs_more_data') then raise exception 'invalid status'; end if;
  if char_length(v_msg) > 1000 then raise exception 'note length'; end if;

  select status into v_old from public.fraud_cases where id = p_case for update;
  if v_old is null then raise exception 'case not found'; end if;
  if v_old = 'resolved' then raise exception 'case is resolved'; end if;
  if v_old = p_status then raise exception 'same status'; end if;
  -- Escalating to the manufacturer needs a message for them, so the reason is on the record.
  if p_status = 'awaiting_manufacturer' and char_length(v_msg) < 3 then raise exception 'message required'; end if;

  update public.fraud_cases set status = p_status, updated_at = now() where id = p_case;
  insert into public.fraud_case_notes (case_id, author_id, kind, body)
  values (
    p_case, auth.uid(), case when p_status = 'awaiting_manufacturer' then 'action' else 'system' end,
    case p_status
      when 'awaiting_manufacturer' then 'Escalated to the manufacturer. ' || v_msg
      when 'needs_more_data' then 'Marked as needing more data.' || coalesce(' ' || nullif(v_msg, ''), '')
      else 'Investigation resumed.' || coalesce(' ' || nullif(v_msg, ''), '')
    end
  );
end;
$$;

-- Closes a case. It must be classified first, and the closing summary stays with it.
create function public.close_fraud_case(p_case uuid, p_summary text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status text;
  v_class text;
  v_summary text := btrim(coalesce(p_summary, ''));
begin
  if not public.is_super_admin() then raise exception 'not allowed'; end if;
  if char_length(v_summary) < 3 or char_length(v_summary) > 1000 then raise exception 'summary required'; end if;

  select status, classification into v_status, v_class from public.fraud_cases where id = p_case for update;
  if v_status is null then raise exception 'case not found'; end if;
  if v_status = 'resolved' then raise exception 'case is resolved'; end if;
  if v_class is null then raise exception 'classify first'; end if;

  update public.fraud_cases
     set status = 'resolved', closed_at = now(), due_at = null, closing_summary = v_summary, updated_at = now()
   where id = p_case;
  insert into public.fraud_case_notes (case_id, author_id, kind, body)
  values (p_case, auth.uid(), 'system', 'Case closed. ' || v_summary);
end;
$$;

-- What was scanned for the case's batch, newest first. No consumer is identified: only the kind of
-- scanner and the result. There is no scan location yet (docs/DEFERRED.md, D02).
create function public.fraud_case_timeline(p_case uuid, p_limit integer)
returns table (happened_at timestamptz, source text, result text)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_batch uuid;
begin
  if not public.is_super_admin() then raise exception 'not allowed'; end if;
  select batch_id into v_batch from public.fraud_cases where id = p_case;
  if v_batch is null then return; end if;

  return query
  select t.happened_at, t.source, t.result
    from (
      select s.scanned_at as happened_at, 'consumer'::text as source, s.result
        from public.scans s join public.codes c on c.id = s.code_id
       where c.batch_id = v_batch
      union all
      select cs.scanned_at, 'retailer'::text, cs.result
        from public.carton_scans cs join public.cartons ct on ct.id = cs.carton_id
       where ct.batch_id = v_batch
    ) t
   order by t.happened_at desc
   limit greatest(least(coalesce(p_limit, 30), 100), 1);
end;
$$;

revoke execute on function
  public.add_fraud_note(uuid, text, text),
  public.classify_fraud_case(uuid, text),
  public.set_fraud_status(uuid, text, text),
  public.close_fraud_case(uuid, text),
  public.fraud_case_timeline(uuid, integer)
from public, anon;
grant execute on function
  public.add_fraud_note(uuid, text, text),
  public.classify_fraud_case(uuid, text),
  public.set_fraud_status(uuid, text, text),
  public.close_fraud_case(uuid, text),
  public.fraud_case_timeline(uuid, integer)
to authenticated;
