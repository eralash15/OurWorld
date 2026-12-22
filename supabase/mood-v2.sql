begin;
alter table public.mood_entries
  add column id uuid not null default gen_random_uuid() unique,
  add column intensity smallint not null default 3 check (intensity between 1 and 5),
  add column created_at timestamptz not null default now(),
  add column updated_at timestamptz not null default now();
-- заметки отдельно: RLS защищает строки, поэтому приватный текст не должен лежать рядом с настроением
create table public.mood_notes (
  user_id uuid not null default auth.uid(),
  day date not null,
  note text not null default '' check (char_length(note) <= 500),
  shared boolean not null default false,
  primary key (user_id, day),
  foreign key (user_id, day) references public.mood_entries (user_id, day) on delete cascade
);
insert into public.mood_notes select user_id, day, note, true from public.mood_entries where note <> '';
alter table public.mood_entries drop column note;
alter table public.mood_notes enable row level security;
revoke all on public.mood_notes from anon, authenticated;
grant select, insert, update on public.mood_notes to authenticated;
create policy n_sel on public.mood_notes for select to authenticated using
  (user_id = auth.uid() or (shared and user_id in (select user_id from public.couple_members where couple_id = public.my_couple())));
create policy n_ins on public.mood_notes for insert to authenticated with check (user_id = auth.uid());
create policy n_upd on public.mood_notes for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create function public.save_mood(p_day date, p_mood text, p_intensity int, p_note text, p_shared boolean)
returns void language plpgsql security invoker set search_path='' as $$
begin
  insert into public.mood_entries (day, mood, intensity) values (p_day, p_mood, p_intensity)
    on conflict (user_id, day) do update set mood = excluded.mood, intensity = excluded.intensity, updated_at = now();
  insert into public.mood_notes (day, note, shared) values (p_day, p_note, p_shared)
    on conflict (user_id, day) do update set note = excluded.note, shared = excluded.shared;
end $$;
revoke execute on function public.save_mood(date,text,int,text,boolean) from public, anon;
grant execute on function public.save_mood(date,text,int,text,boolean) to authenticated;
commit;
