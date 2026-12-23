begin;
alter table public.couples
  add column timezone text not null default 'Europe/Moscow' check (timezone in ('Europe/Kaliningrad','Europe/Moscow','Europe/Samara','Asia/Yekaterinburg','Asia/Omsk','Asia/Krasnoyarsk','Asia/Irkutsk','Asia/Yakutsk','Asia/Vladivostok','Asia/Kamchatka','Europe/Minsk','Europe/Kyiv','Asia/Almaty')),
  add column heart_rate smallint not null default 70 check (heart_rate between 40 and 140);
grant update (timezone, heart_rate) on public.couples to authenticated;
create table public.couple_events (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null default public.my_couple() references public.couples on delete cascade,
  title text not null check (title ~ '\S' and char_length(title) <= 60),
  day date not null
);
create table public.couple_phrases (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null default public.my_couple() references public.couples on delete cascade,
  text text not null check (text ~ '\S' and char_length(text) <= 120)
);
alter table public.couple_events enable row level security;
alter table public.couple_phrases enable row level security;
revoke all on public.couple_events, public.couple_phrases from anon, authenticated;
grant select, delete on public.couple_events, public.couple_phrases to authenticated;
grant insert (title, day) on public.couple_events to authenticated;
grant insert (text) on public.couple_phrases to authenticated;
create policy e_all on public.couple_events for all to authenticated using (couple_id = public.my_couple()) with check (couple_id = public.my_couple());
create policy f_all on public.couple_phrases for all to authenticated using (couple_id = public.my_couple()) with check (couple_id = public.my_couple());
-- время считает сервер, в часовом поясе пары
create function public.home_time() returns json language sql stable security invoker set search_path='' as $$
  select json_build_object('now', now(), 'start', start_date::timestamp at time zone timezone) from public.couples where id = public.my_couple();
$$;
revoke execute on function public.home_time() from public, anon;
grant execute on function public.home_time() to authenticated;
alter publication supabase_realtime add table public.couple_events, public.couple_phrases;
commit;
