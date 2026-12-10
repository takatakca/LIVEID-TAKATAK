-- TAKATAK LIVE ID: signed partner webhooks with a transactional outbox.
-- Opt-in per site. The event is written by a trigger in the SAME transaction as the session's final status,
-- so no code path (finish, cancel, failure, expiry, purge) can skip it or send it twice.
-- Payload contract: no phone, no email, no OTP, no image, no face template, no ID text. See docs/WEBHOOKS.md.

alter table liveid_clients add column if not exists webhook_url text;
alter table liveid_clients add column if not exists webhook_secret_sealed text;
alter table liveid_clients add column if not exists webhook_enabled boolean not null default false;

create table if not exists liveid_webhook_events (
  id uuid primary key default gen_random_uuid(),
  client_id text not null references liveid_clients(id) on delete cascade,
  type text not null check (type in ('verification.completed','verification.failed','verification.denied','verification.expired')),
  payload jsonb not null,
  status text not null default 'pending' check (status in ('pending','delivered','dead')),
  attempts int not null default 0,
  next_attempt_at timestamptz not null default now(),
  locked_until timestamptz,
  last_attempt_at timestamptz,
  last_http_status int,
  last_error text,
  delivered_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists liveid_webhook_events_due_idx on liveid_webhook_events (next_attempt_at) where status = 'pending';
create index if not exists liveid_webhook_events_client_idx on liveid_webhook_events (client_id, created_at desc);

-- Delivery log: status code, error class and timing only. Never the response body.
create table if not exists liveid_webhook_attempts (
  id bigserial primary key,
  event_id uuid not null references liveid_webhook_events(id) on delete cascade,
  attempted_at timestamptz not null default now(),
  http_status int,
  error text,
  duration_ms int not null
);
create index if not exists liveid_webhook_attempts_event_idx on liveid_webhook_attempts (event_id, attempted_at);

create or replace function liveid_enqueue_webhook() returns trigger language plpgsql as $$
declare
  enabled boolean;
begin
  if old.status <> 'pending' or new.status = 'pending' then
    return new;
  end if;
  select c.webhook_enabled and c.webhook_url is not null into enabled from liveid_clients c where c.id = new.client_id;
  if not coalesce(enabled, false) then
    return new;
  end if;
  insert into liveid_webhook_events (client_id, type, payload)
  values (
    new.client_id,
    'verification.' || new.status,
    jsonb_build_object(
      'session_id', new.id,
      'client_id', new.client_id,
      'state', new.state,
      'status', new.status,
      'scopes', to_jsonb(new.scopes),
      'checks', jsonb_build_object(
        'email', new.email_verified_at is not null,
        'phone', new.phone_verified_at is not null,
        'liveness', new.liveness_passed_at is not null,
        'id_document', new.id_matched_at is not null
      ),
      'risk_score', new.risk -> 'score',
      'occurred_at', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
    )
  );
  return new;
end;
$$;

drop trigger if exists liveid_sessions_webhook on liveid_sessions;
create trigger liveid_sessions_webhook
  after update of status on liveid_sessions
  for each row execute function liveid_enqueue_webhook();
