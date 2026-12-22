"use client";
import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { useWorld } from "../../components/Shell";
import { sb, KINDS } from "../../lib/supabase";

const SWEET = ["Ты — моё любимое «привет»", "С тобой даже обычный день особенный", "Улыбнись, это мне очень нужно", "Ты мой дом"];
const GROUPS: [string, string[]][] = [["Нежности", ["hug", "kiss", "love"]], ["Мысли о тебе", ["think", "lack", "see"]], ["Когда нужно", ["need", "sweet"]]];

export default function Miss() {
  const { me, partner } = useWorld();
  const [list, setList] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [fx, setFx] = useState<{ id: number; kind: string } | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const r = await sb.from("love_signals").select("*", { count: "exact" }).order("created_at", { ascending: false }).limit(30);
    if (r.error) return setError(r.error.message);
    setList(r.data); setTotal(r.count || 0);
  }, []);
  useEffect(() => {
    load();
    const ch = sb.channel("miss").on("postgres_changes", { event: "INSERT", schema: "public", table: "love_signals" }, load).subscribe();
    return () => { sb.removeChannel(ch); };
  }, [load]);
  useEffect(() => {
    if (!fx) return;
    const t = setTimeout(() => setFx(null), 1800);
    return () => clearTimeout(t);
  }, [fx]);

  async function send(kind: string, body?: string, reply_to?: number) {
    setFx({ id: Date.now(), kind }); navigator.vibrate?.([25, 40, 25]);
    const { error } = await sb.from("love_signals").insert({ kind, body, reply_to });
    if (error) { setFx(null); setError("Не отправилось: " + error.message); return false; }
    setError(""); load();
    return true;
  }

  return (
    <div className="space-y-4">
      <h1 className="display text-3xl">Скучаю</h1>
      <motion.button whileTap={{ scale: 0.97 }} className="hero" onClick={() => send("miss")}>
        <motion.span key={fx?.kind === "miss" ? fx.id : 0} className="text-6xl" animate={fx?.kind === "miss" ? { scale: [1, 1.35, 0.95, 1.2, 1] } : {}} transition={{ duration: 0.9 }}>💗</motion.span>
        <span className="display text-2xl">Я скучаю по тебе</span>
        <span className="text-sm muted">{fx?.kind === "miss" ? "Отправлено ✓" : `Коснись, и ${partner?.name || "твой человек"} узнает`}</span>
        {fx?.kind === "miss" && [15, 30, 70, 85].map((x, i) => (
          <motion.i key={fx.id + i} aria-hidden className="absolute bottom-0 not-italic" style={{ left: `${x}%` }} initial={{ y: 0, opacity: 0 }} animate={{ y: -150, opacity: [0, 0.9, 0] }} transition={{ duration: 1.4, delay: i * 0.1 }}>♥</motion.i>
        ))}
      </motion.button>
      {GROUPS.map(([title, keys]) => (
        <section key={title} className="space-y-4">
          <h2 className="display text-lg">{title}</h2>
          {keys.map((k) => (
            <motion.button key={k} whileTap={{ scale: 0.97 }} className="row" onClick={() => send(k, k === "sweet" ? SWEET[Math.floor(Math.random() * SWEET.length)] : undefined)}>
              <span className="orb">{KINDS[k][2]}</span>
              <span className="flex-1 text-left">{KINDS[k][0]}</span>
              <motion.span key={fx?.kind === k ? "ok" : "go"} initial={{ scale: 0.3 }} animate={{ scale: 1 }} className="send">{fx?.kind === k ? "✓" : "➤"}</motion.span>
            </motion.button>
          ))}
        </section>
      ))}
      <p role="alert">{error}</p>
      <p className="text-center muted">Всего сигналов: {total}</p>
      {!list.length && <p className="text-center muted">Здесь появится ваша переписка сигналами.</p>}
      {list.map((s) => {
        const mine = s.sender_id === me.id;
        return (
          <motion.div layout key={s.id} initial={{ scale: 0.8 }} animate={{ scale: 1 }} className={`bubble ${mine ? "mine self-end" : "self-start"}`}>
            <p>{KINDS[s.kind][2]} {s.body || KINDS[s.kind][0]}</p>
            <p className="muted text-xs">{mine ? me.name : partner?.name}, {new Date(s.created_at).toLocaleString("ru-RU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</p>
            {!mine && open !== s.id && <button className="text-sm underline mt-1" onClick={() => setOpen(s.id)}>Ответить</button>}
            {open === s.id && (
              <form className="flex mt-2" onSubmit={async (e) => { e.preventDefault(); if (await send("reply", String(new FormData(e.currentTarget).get("t")), s.id)) setOpen(null); }}>
                <input name="t" autoFocus required maxLength={200} className="field min-w-0" placeholder="Я ещё сильнее" /><button className="btn" aria-label="Отправить">➤</button>
              </form>
            )}
          </motion.div>
        );
      })}
    </div>
  );
}
