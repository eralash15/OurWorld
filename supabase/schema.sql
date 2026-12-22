create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  name text not null check (char_length(name) between 1 and 40)
);
create table public.couples (
  id uuid primary key default gen_random_uuid(),
  invite_code text not null unique default upper(substr(replace(gen_random_uuid()::text,'-',''),1,12)),
  start_date date check (start_date >= '1950-01-01')
);
-- максимум двое: два слота, один пользователь = одна пара
create table public.couple_members (
  user_id uuid primary key references public.profiles on delete cascade,
  couple_id uuid not null references public.couples on delete cascade,
  slot smallint not null check (slot in (1,2)),
  unique (couple_id, slot)
);
create function public.my_couple() returns uuid language sql stable security definer set search_path='' as
$$ select couple_id from public.couple_members where user_id = auth.uid() $$;

create table public.love_signals (
  id bigint generated always as identity primary key,
  couple_id uuid not null default public.my_couple() references public.couples on delete cascade,
  sender_id uuid not null default auth.uid() references public.profiles on delete cascade,
  kind text not null check (kind in ('miss','hug','kiss','think','see','lack','love','need','sweet','reply')),
  body text check (char_length(body) <= 200),
  reply_to bigint,
  created_at timestamptz not null default now(),
  unique (couple_id, id),
  foreign key (couple_id, reply_to) references public.love_signals (couple_id, id) on delete cascade
);
create index on public.love_signals (couple_id, created_at desc);

create table public.mood_entries (
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  couple_id uuid not null default public.my_couple() references public.couples on delete cascade,
  day date not null,
  mood text not null check (char_length(mood) <= 30),
  note text check (char_length(note) <= 200),
  primary key (user_id, day)
);
create index on public.mood_entries (couple_id, day desc);

create function public.new_user() returns trigger language plpgsql security definer set search_path='' as $$
begin
  insert into public.profiles values (new.id, coalesce(nullif(left(trim(new.raw_user_meta_data->>'name'),40),''),'Без имени'));
  return new;
end $$;
create trigger on_auth_user after insert on auth.users for each row execute function public.new_user();

create function public.create_couple() returns void language plpgsql security definer set search_path='' as $$
declare c uuid;
begin
  if auth.uid() is null then raise exception 'Нужно войти'; end if;
  insert into public.couples default values returning id into c;
  insert into public.couple_members values (auth.uid(), c, 1);
end $$;

create function public.join_couple(code text) returns void language plpgsql security definer set search_path='' as $$
declare c uuid;
begin
  if auth.uid() is null then raise exception 'Нужно войти'; end if;
  select id into c from public.couples where invite_code = upper(trim(code));
  if c is null then raise exception 'Код не найден'; end if;
  insert into public.couple_members values (auth.uid(), c, 2);
exception when unique_violation then raise exception 'Пространство занято или вы уже в паре';
end $$;

alter table public.profiles enable row level security;
alter table public.couples enable row level security;
alter table public.couple_members enable row level security;
alter table public.love_signals enable row level security;
alter table public.mood_entries enable row level security;

revoke all on public.profiles, public.couples, public.couple_members, public.love_signals, public.mood_entries from anon, authenticated;
grant select on public.profiles, public.couples, public.couple_members, public.love_signals, public.mood_entries to authenticated;
grant update (name) on public.profiles to authenticated;
grant update (start_date) on public.couples to authenticated;
grant insert (kind, body, reply_to) on public.love_signals to authenticated;
grant insert, update on public.mood_entries to authenticated;

create policy p_sel on public.profiles for select to authenticated using
  (id = auth.uid() or id in (select user_id from public.couple_members where couple_id = public.my_couple()));
create policy p_upd on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy c_sel on public.couples for select to authenticated using (id = public.my_couple());
create policy c_upd on public.couples for update to authenticated using (id = public.my_couple()) with check (id = public.my_couple());
create policy m_sel on public.couple_members for select to authenticated using (couple_id = public.my_couple());
create policy s_sel on public.love_signals for select to authenticated using (couple_id = public.my_couple());
create policy s_ins on public.love_signals for insert to authenticated with check (couple_id = public.my_couple() and sender_id = auth.uid());
create policy d_sel on public.mood_entries for select to authenticated using (couple_id = public.my_couple());
create policy d_ins on public.mood_entries for insert to authenticated with check (couple_id = public.my_couple() and user_id = auth.uid());
create policy d_upd on public.mood_entries for update to authenticated using (user_id = auth.uid() and couple_id = public.my_couple()) with check (user_id = auth.uid() and couple_id = public.my_couple());

revoke execute on function public.create_couple(), public.join_couple(text), public.my_couple() from public, anon;
grant execute on function public.create_couple(), public.join_couple(text), public.my_couple() to authenticated;

alter publication supabase_realtime add table public.love_signals, public.mood_entries, public.couple_members, public.couples;
