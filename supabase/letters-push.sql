begin;
create table public.letters (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples on delete cascade,
  sender_id uuid not null references public.profiles on delete cascade,
  title text not null check (title ~ '\S' and char_length(title) <= 80),
  open_at timestamptz not null, created_at timestamptz not null default now(), opened_at timestamptz
);
-- текст отдельно: получатель не может прочитать его раньше срока
create table public.letter_bodies (
  letter_id uuid primary key references public.letters on delete cascade,
  body text not null check (body ~ '\S' and char_length(body) <= 5000)
);
create table public.notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles on delete cascade,
  text text not null, url text not null,
  visible_at timestamptz not null default now(), read_at timestamptz, pushed_at timestamptz,
  letter_id uuid references public.letters on delete cascade
);
create table public.push_subs (endpoint text primary key, user_id uuid not null references public.profiles on delete cascade, sub jsonb not null);
create table public.app_config (key text primary key, value text not null);
alter table public.letters enable row level security;
alter table public.letter_bodies enable row level security;
alter table public.notifications enable row level security;
alter table public.push_subs enable row level security;
alter table public.app_config enable row level security;
revoke all on public.letters, public.letter_bodies, public.notifications, public.push_subs, public.app_config from anon, authenticated;
grant select, delete on public.letters to authenticated;
grant select on public.letter_bodies, public.notifications, public.app_config to authenticated;
grant update (read_at) on public.notifications to authenticated;
create policy l_sel on public.letters for select to authenticated using (couple_id = public.my_couple());
create policy l_del on public.letters for delete to authenticated using (couple_id = public.my_couple() and sender_id = auth.uid());
create policy b_sel on public.letter_bodies for select to authenticated using (exists (select 1 from public.letters l
  where l.id = letter_id and l.couple_id = public.my_couple() and (l.sender_id = auth.uid() or l.open_at <= now())));
create policy n_sel on public.notifications for select to authenticated using (user_id = auth.uid() and visible_at <= now());
create policy n_upd on public.notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy k_sel on public.app_config for select to authenticated using (key = 'vapid_public');

create function public.notify() returns trigger language plpgsql security definer set search_path='' as $$
declare sender uuid; other uuid; n text;
begin
  if tg_table_name = 'mood_entries' then sender := new.user_id; else sender := new.sender_id; end if;
  select user_id into other from public.couple_members where couple_id = new.couple_id and user_id <> sender;
  if other is null then return new; end if;
  select name into n from public.profiles where id = sender;
  if tg_table_name = 'letters' then
    insert into public.notifications (user_id, text, url, letter_id) values (other, n || ': для тебя новое письмо', 'letters/', new.id);
    if new.open_at > now() + interval '1 minute' then
      insert into public.notifications (user_id, text, url, visible_at, letter_id) values (other, 'Письмо от ' || n || ' можно открыть', 'letters/', new.open_at, new.id);
    end if;
  else
    insert into public.notifications (user_id, text, url) values (other,
      n || case tg_table_name when 'mood_entries' then ': новое настроение' when 'miss_you_messages' then ' скучает по тебе' else ' отвечает тебе' end,
      case tg_table_name when 'mood_entries' then 'mood/' else 'miss/' end);
  end if;
  return new;
end $$;
create trigger n_letter after insert on public.letters for each row execute function public.notify();
create trigger n_miss after insert on public.miss_you_messages for each row execute function public.notify();
create trigger n_signal after insert on public.love_signals for each row execute function public.notify();
create trigger n_mood after insert on public.mood_entries for each row execute function public.notify();

create function public.send_letter(p_title text, p_body text, p_open timestamptz) returns void language plpgsql security definer set search_path='' as $$
declare l uuid;
begin
  if public.my_couple() is null then raise exception 'Нет пары'; end if;
  insert into public.letters (couple_id, sender_id, title, open_at) values (public.my_couple(), auth.uid(), p_title, greatest(coalesce(p_open, now()), now())) returning id into l;
  insert into public.letter_bodies values (l, p_body);
end $$;
create function public.open_letter(p_id uuid) returns void language sql security definer set search_path='' as $$
  update public.letters set opened_at = coalesce(opened_at, now()) where id = p_id and couple_id = public.my_couple() and sender_id <> auth.uid() and open_at <= now();
$$;
create function public.save_push(p_sub jsonb) returns void language sql security definer set search_path='' as $$
  insert into public.push_subs values (p_sub->>'endpoint', auth.uid(), p_sub) on conflict (endpoint) do update set user_id = auth.uid(), sub = p_sub;
$$;
revoke execute on function public.send_letter(text,text,timestamptz), public.open_letter(uuid), public.save_push(jsonb), public.notify() from public, anon;
grant execute on function public.send_letter(text,text,timestamptz), public.open_letter(uuid), public.save_push(jsonb) to authenticated;
alter publication supabase_realtime add table public.letters, public.notifications;
commit;
