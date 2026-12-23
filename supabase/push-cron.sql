-- замените три значения ЗАМЕНИТЕ_..., затем Run
create extension if not exists pg_cron;
create extension if not exists pg_net;
insert into public.app_config values ('vapid_public', 'ЗАМЕНИТЕ_ПУБЛИЧНЫЙ_КЛЮЧ')
  on conflict (key) do update set value = excluded.value;
select cron.schedule('push', '* * * * *', $$
  select net.http_post(url := 'ЗАМЕНИТЕ_PROJECT_URL/functions/v1/push', headers := '{"x-secret":"ЗАМЕНИТЕ_СЕКРЕТ"}'::jsonb)
$$);
