-- WhatsApp chats kept between messages, so a chat survives the server sleeping, restarting or being redeployed.
-- Each row is one chat for at most 24 hours after its last message (as the welcome message promises), then deleted.
-- key: keyed hash of the sender (never the phone number). data: the chat, encrypted by the API (AES-256-GCM); no readable personal data.
create table public.wa_sessions (
  key text primary key check (key ~ '^[0-9a-f]{64}$'),
  data bytea not null check (octet_length(data) <= 262144),
  updated_at timestamptz not null
);
create index wa_sessions_updated_at on public.wa_sessions (updated_at);

-- Message ids already handled (keyed hash), so a delivery Meta repeats after a restart is not answered twice. Kept 7 days.
create table public.wa_seen_messages (
  message_key text primary key check (message_key ~ '^[0-9a-f]{64}$'),
  seen_at timestamptz not null
);
create index wa_seen_messages_seen_at on public.wa_seen_messages (seen_at);

-- Only the API's own service role can reach them; signed-in users and anonymous clients cannot.
alter table public.wa_sessions enable row level security;
alter table public.wa_seen_messages enable row level security;
grant select, insert, update, delete on public.wa_sessions, public.wa_seen_messages to gs_api;
create policy wa_sessions_api on public.wa_sessions for all to gs_api using (true) with check (true);
create policy wa_seen_messages_api on public.wa_seen_messages for all to gs_api using (true) with check (true);
