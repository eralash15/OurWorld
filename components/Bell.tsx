"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Bell as Icon } from "lucide-react";
import { sb } from "../lib/supabase";

export default function Bell() {
  const [list, setList] = useState<any[]>([]);
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState("");
  const load = useCallback(async () => {
    const { data, error } = await sb.from("notifications").select().order("visible_at", { ascending: false }).limit(50);
    if (data) setList(data); else setMsg(error!.message);
  }, []);
  useEffect(() => {
    load();
    const t = setInterval(load, 60000);
    const ch = sb.channel("bell").on("postgres_changes", { event: "*", schema: "public", table: "notifications" }, load).subscribe();
    return () => { clearInterval(t); sb.removeChannel(ch); };
  }, [load]);
  const unread = list.filter((n) => !n.read_at);
  async function readAll() {
    await sb.from("notifications").update({ read_at: new Date().toISOString() }).in("id", unread.map((n) => n.id)); load();
  }
  async function enable() {
    try {
      if (!("serviceWorker" in navigator) || !("PushManager" in window)) return setMsg("На iPhone сначала добавьте сайт на экран «Домой» и откройте его оттуда.");
      if ((await Notification.requestPermission()) !== "granted") return setMsg("Уведомления запрещены. Разрешите их в настройках телефона или браузера.");
      const { data } = await sb.from("app_config").select().eq("key", "vapid_public").maybeSingle();
      if (!data) return setMsg("Push ещё не настроен в Supabase.");
      const base = (process.env.NEXT_PUBLIC_BASE_PATH || "") + "/";
      await navigator.serviceWorker.register(base + "sw.js", { scope: base });
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: data.value });
      const { error } = await sb.rpc("save_push", { p_sub: sub.toJSON() });
      setMsg(error ? error.message : "Уведомления на этом устройстве включены ✓");
    } catch (e) { setMsg("Не получилось включить: " + (e as Error).message); }
  }
  return (
    <>
      <button className="h-gear relative" aria-label={`Уведомления, новых: ${unread.length}`} onClick={() => setOpen(true)}><Icon size={20} />{unread.length > 0 && <i className="h-badge">{unread.length}</i>}</button>
      {open && (
        <div className="m-shade" onClick={() => setOpen(false)}>
          <div role="dialog" aria-label="Уведомления" className="m-glass m-sheet" style={{ letterSpacing: 0 }} onClick={(e) => e.stopPropagation()}>
            <div className="m-row"><b>Уведомления</b><button className="m-link" onClick={() => setOpen(false)}>Закрыть</button></div>
            <div className="m-row"><button className="m-link" onClick={enable}>Включить push</button><button className="m-link" disabled={!unread.length} onClick={readAll}>Прочитать все</button></div>
            {msg && <p role="status">{msg}</p>}
            {!list.length && <p className="m-dim">Пока здесь тихо…</p>}
            {list.map((n) => (
              <Link key={n.id} href={"/" + n.url} className="m-item block" onClick={() => setOpen(false)}>
                <p style={{ fontWeight: n.read_at ? 500 : 800 }}>{n.text}</p><p className="m-dim">{new Date(n.visible_at).toLocaleString("ru-RU", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}</p>
              </Link>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
