begin;
create table public.memories (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null default public.my_couple() references public.couples on delete cascade,
  author_id uuid not null default auth.uid() references public.profiles on delete cascade,
  title text not null check (title ~ '\S' and char_length(title) <= 80),
  description text check (char_length(description) <= 1000),
  day date not null, place text check (char_length(place) <= 80),
  path text not null, favorite boolean not null default false,
  unique (couple_id, id)
);
create table public.memory_comments (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null default public.my_couple(),
  memory_id uuid not null,
  author_id uuid not null default auth.uid() references public.profiles on delete cascade,
  body text not null check (body ~ '\S' and char_length(body) <= 300),
  created_at timestamptz not null default now(),
  foreign key (couple_id, memory_id) references public.memories (couple_id, id) on delete cascade
);
create table public.memory_hearts (
  couple_id uuid not null default public.my_couple(),
  memory_id uuid not null,
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  primary key (memory_id, user_id),
  foreign key (couple_id, memory_id) references public.memories (couple_id, id) on delete cascade
);
create table public.love_notes (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null default public.my_couple() references public.couples on delete cascade,
  author_id uuid not null default auth.uid() references public.profiles on delete cascade,
  for_id uuid references public.profiles on delete cascade,
  type text not null check (char_length(type) <= 30),
  body text not null check (body ~ '\S' and char_length(body) <= 500)
);
create table public.note_state (
  note_id uuid not null references public.love_notes on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  read_at timestamptz not null default now(), favorite boolean not null default false,
  primary key (note_id, user_id)
);
create table public.comfort_messages (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null default public.my_couple() references public.couples on delete cascade,
  author_id uuid not null default auth.uid() references public.profiles on delete cascade,
  category text not null check (char_length(category) <= 40),
  body text not null check (body ~ '\S' and char_length(body) <= 2000)
);
do $$ declare t text; begin
  foreach t in array array['memories','memory_comments','memory_hearts','love_notes','note_state','comfort_messages'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, delete on public.%I to authenticated', t);
    execute format('alter publication supabase_realtime add table public.%I', t);
  end loop;
  foreach t in array array['memories','memory_comments','memory_hearts','comfort_messages'] loop
    execute format('create policy sel on public.%I for select to authenticated using (couple_id = public.my_couple())', t);
  end loop;
end $$;
grant update (favorite) on public.memories to authenticated;
grant update on public.note_state to authenticated;
create policy ins on public.memories for insert to authenticated with check (couple_id = public.my_couple() and author_id = auth.uid() and split_part(path,'/',1) = couple_id::text);
create policy upd on public.memories for update to authenticated using (couple_id = public.my_couple()) with check (couple_id = public.my_couple());
create policy del on public.memories for delete to authenticated using (couple_id = public.my_couple() and author_id = auth.uid());
create policy ins on public.memory_comments for insert to authenticated with check (couple_id = public.my_couple() and author_id = auth.uid());
create policy del on public.memory_comments for delete to authenticated using (author_id = auth.uid());
create policy ins on public.memory_hearts for insert to authenticated with check (couple_id = public.my_couple() and user_id = auth.uid());
create policy del on public.memory_hearts for delete to authenticated using (user_id = auth.uid());
create policy sel on public.love_notes for select to authenticated using (couple_id = public.my_couple() and (for_id is null or for_id = auth.uid() or author_id = auth.uid()));
create policy ins on public.love_notes for insert to authenticated with check (couple_id = public.my_couple() and author_id = auth.uid()
  and (for_id is null or for_id in (select user_id from public.couple_members where couple_id = public.my_couple())));
create policy del on public.love_notes for delete to authenticated using (author_id = auth.uid());
create policy own on public.note_state for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid() and note_id in (select id from public.love_notes));
create policy ins on public.comfort_messages for insert to authenticated with check (couple_id = public.my_couple() and author_id = auth.uid());
create policy del on public.comfort_messages for delete to authenticated using (author_id = auth.uid());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('memories','memories',false,5242880,array['image/jpeg']);
create policy mem_read on storage.objects for select to authenticated using (bucket_id = 'memories' and (storage.foldername(name))[1] = public.my_couple()::text);
create policy mem_add on storage.objects for insert to authenticated with check (bucket_id = 'memories' and (storage.foldername(name))[1] = public.my_couple()::text);
create policy mem_del on storage.objects for delete to authenticated using (bucket_id = 'memories' and owner_id = auth.uid()::text);

create function public.notify_extra() returns trigger language plpgsql security definer set search_path='' as $$
declare sender uuid; other uuid; n text;
begin
  if tg_table_name = 'love_notes' then sender := new.author_id; else sender := new.sender_id; end if;
  select user_id into other from public.couple_members where couple_id = new.couple_id and user_id <> sender;
  if other is null then return new; end if;
  select name into n from public.profiles where id = sender;
  if tg_table_name = 'love_notes' then
    if new.for_id is null or new.for_id = other then
      insert into public.notifications (user_id, text, url) values (other, n || ': новая записка в баночке', 'jar/');
    end if;
  else
    insert into public.notifications (user_id, text, url) values (other, n || ': мне нужно немного твоего внимания', 'sad/');
  end if;
  return new;
end $$;
drop trigger n_signal on public.love_signals;
create trigger n_signal after insert on public.love_signals for each row when (new.kind <> 'need') execute function public.notify();
create trigger n_need after insert on public.love_signals for each row when (new.kind = 'need') execute function public.notify_extra();
create trigger n_note after insert on public.love_notes for each row execute function public.notify_extra();
commit;
