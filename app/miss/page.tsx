"use client";
import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useWorld } from "../../components/Shell";
import { sb, KINDS } from "../../lib/supabase";

const SWEET = ["Ты — моё любимое «привет»", "С тобой даже обычный день особенный", "Улыбнись, это мне очень нужно", "Ты мой дом"];

export default function Miss() {
  const { me, partner } = useWorld();
  const [list, setList] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [burst, setBurst] = useState<{ id: number; icon: string } | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const r = await sb.from("love_signals").select("*", { count: "exact" }).order("created_at", { ascending: false }).limit(50);
    if (r.error) return setError(r.error.message);
    setList(r.data); setTotal(r.count || 0);
  }, []);
  useEffect(() => {
    load();
    const ch = sb.channel("miss").on("postgres_changes", { event: "INSERT", schema: "public", table: "love_signals" }, load).subscribe();
    return () => { sb.removeChannel(ch); };
  }, [load]);

  async function send(kind: string, body?: string, reply_to?: number) {
    const { error } = await sb.from("love_signals").insert({ kind, body, reply_to });
    if (error) { setError("Не отправилось: " + error.message); return false; }
    setError(""); setBurst({ id: Date.now(), icon: KINDS[kind][2] }); navigator.vibrate?.(30); load();
    return true;
  }
  const click = (k: string) => send(k, k === "sweet" ? SWEET[Math.floor(Math.random() * SWEET.length)] : undefined);
  const name = (id: string) => (id === me.id ? me.name : partner?.name);

  return (
    <div className="space-y-5">
      <AnimatePresence>
        {burst && [-90, -45, 0, 45, 90].map((x, i) => (
          <motion.span key={burst.id + i} aria-hidden className="fixed left-1/2 top-1/2 z-10 text-4xl pointer-events-none"
            initial={{ x, y: 80, opacity: 1 }} animate={{ y: -220 - i * 20, opacity: 0 }} transition={{ duration: 1.3, delay: i * 0.07 }}>{burst.icon}</motion.span>
        ))}
      </AnimatePresence>
      <button className="btn display w-full text-3xl !py-10" onClick={() => click("miss")}>♡ Я скучаю по тебе</button>
      <div className="grid grid-cols-2 gap-3">
        {Object.entries(KINDS).filter(([k]) => k !== "miss" && k !== "reply").map(([k, v]) => (
          <button key={k} className="glass p-4 text-sm active:scale-95" onClick={() => click(k)}><span className="block text-2xl">{v[2]}</span>{v[0]}</button>
        ))}
      </div>
      <p role="alert">{error}</p>
      <h2 className="display text-2xl">Всего сигналов: {total}</h2>
      {!list.length && <p className="muted">История пока пуста. Отправьте первый сигнал.</p>}
      {list.map((s) => (
        <div key={s.id} className="glass p-4">
          <p>{KINDS[s.kind][2]} <b>{name(s.sender_id)}</b>: {s.body || KINDS[s.kind][0]}</p>
          <p className="muted text-xs">{new Date(s.created_at).toLocaleString("ru-RU")}{s.reply_to && " · это ответ"}</p>
          {s.sender_id !== me.id && (
            <form className="flex gap-2 mt-2" onSubmit={async (e) => { e.preventDefault(); const f = e.currentTarget; if (await send("reply", String(new FormData(f).get("t")), s.id)) f.reset(); }}>
              <input name="t" className="field" required maxLength={200} placeholder="Я ещё сильнее" /><button className="btn">Ответить</button>
            </form>
          )}
        </div>
      ))}
    </div>
  );
}
