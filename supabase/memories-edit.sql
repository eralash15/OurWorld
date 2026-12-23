begin;
grant update (title, description, day, place, path) on public.memories to authenticated;
-- партнёр может только закреплять в любимых, менять содержимое может автор
create function public.memory_guard() returns trigger language plpgsql set search_path='' as $$
begin
  if (new.title, new.description, new.day, new.place, new.path) is distinct from (old.title, old.description, old.day, old.place, old.path)
     and (auth.uid() <> old.author_id or split_part(new.path,'/',1) <> old.couple_id::text) then
    raise exception 'Редактировать может только автор';
  end if;
  return new;
end $$;
create trigger memory_guard before update on public.memories for each row execute function public.memory_guard();
commit;
