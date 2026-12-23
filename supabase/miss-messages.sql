begin;
create table public.miss_you_messages (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null default public.my_couple() references public.couples on delete cascade,
  sender_id uuid not null default auth.uid() references public.profiles on delete cascade,
  message_type text not null check (message_type in ('quick','custom')),
  content text,
  created_at timestamptz not null default now(),
  is_read boolean not null default false,
  check ((message_type = 'quick' and content is null) or
         (message_type = 'custom' and content ~ '\S' and char_length(content) <= 500))
);
create index on public.miss_you_messages (couple_id, created_at desc);
-- переносим прежнюю историю
insert into public.miss_you_messages (couple_id, sender_id, message_type, content, created_at, is_read)
  select couple_id, sender_id, case when body ~ '\S' then 'custom' else 'quick' end,
         case when body ~ '\S' then body end, created_at, true
  from public.love_signals where kind = 'miss' or body ~ '\S';
-- защита от случайных повторов: один быстрый сигнал в 3 секунды
create function public.miss_cooldown() returns trigger language plpgsql security definer set search_path='' as $$
begin
  perform pg_advisory_xact_lock(hashtext(new.sender_id::text));
  if new.message_type = 'quick' and exists (select 1 from public.miss_you_messages
      where sender_id = new.sender_id and message_type = 'quick' and id <> new.id and created_at > now() - interval '3 seconds')
  then raise exception 'too_fast'; end if;
  new.created_at := now();
  return new;
end $$;
create trigger miss_cooldown before insert on public.miss_you_messages for each row execute function public.miss_cooldown();
alter table public.miss_you_messages enable row level security;
revoke all on public.miss_you_messages from anon, authenticated;
grant select on public.miss_you_messages to authenticated;
grant insert (id, message_type, content), update (is_read) on public.miss_you_messages to authenticated;
create policy y_sel on public.miss_you_messages for select to authenticated using (couple_id = public.my_couple());
create policy y_ins on public.miss_you_messages for insert to authenticated with check (couple_id = public.my_couple() and sender_id = auth.uid());
create policy y_upd on public.miss_you_messages for update to authenticated
  using (couple_id = public.my_couple() and sender_id <> auth.uid()) with check (couple_id = public.my_couple() and sender_id <> auth.uid());
alter publication supabase_realtime add table public.miss_you_messages;
commit;
