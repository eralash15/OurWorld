begin;
alter table public.love_signals
  add column receiver_id uuid references public.profiles on delete cascade,
  add column delivered_at timestamptz, add column read_at timestamptz, add column client_id uuid,
  add constraint love_signals_once unique (sender_id, client_id);
create function public.set_receiver() returns trigger language plpgsql security definer set search_path='' as $$
begin
  new.receiver_id := (select user_id from public.couple_members where couple_id = new.couple_id and user_id <> new.sender_id);
  return new;
end $$;
create trigger love_receiver before insert on public.love_signals for each row execute function public.set_receiver();
update public.love_signals s set read_at = now(), delivered_at = now(),
  receiver_id = (select user_id from public.couple_members m where m.couple_id = s.couple_id and m.user_id <> s.sender_id);
grant insert (client_id) on public.love_signals to authenticated;
create function public.mark_signals(ids bigint[], is_read boolean) returns void language sql security definer set search_path='' as $$
  update public.love_signals set delivered_at = coalesce(delivered_at, now()),
    read_at = case when is_read then coalesce(read_at, now()) else read_at end
  where id = any(ids) and receiver_id = auth.uid();
$$;
revoke execute on function public.mark_signals(bigint[],boolean) from public, anon;
grant execute on function public.mark_signals(bigint[],boolean) to authenticated;
commit;
