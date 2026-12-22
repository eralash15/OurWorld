"use client";
import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { useWorld } from "../../components/Shell";
import { sb, KINDS } from "../../lib/supabase";

const SWEET = ["Ты — моё любимое «привет»", "С тобой даже обычный день особенный", "Улыбнись, это мне очень нужно", "Ты мой дом"];
const SHORT: Record<string, string> = { hug: "Обнять", kiss: "Поцелуй", think: "Думаю", see: "Увидеться", lack: "Не хватает", love: "Люблю", need: "Нужен(на)", sweet: "Сюрприз" };
// своё движение для каждого сигнала
const MOVE: Record<string, any> = {
  miss: { scale: [0, 1.4, 1, 1.25, 1] }, hug: { scale: [0.3, 1.8, 0.8, 1.2] }, kiss: { scale: [0, 1.5, 1], rotate: [-30, 20, 0] },
  think: { y: [80, -20, 0], scale: [0.4, 1] }, see: { rotate: [-180, 0], scale: [0, 1] }, lack: { y: [-90, 10, 0], rotate: [0, -12, 12, 0] },
  love: { scale: [0, 1.6, 1.1, 1.6, 1.2] }, need: { x: [-160, 20, 0] }, sweet: { rotate: [0, 360], scale: [0, 1.4, 1] }, reply: { y: [90, 0], scale: [0.5, 1] },
};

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
    const t = setTimeout(() => setFx(null), 1600);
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
      {fx && (
        <div key={fx.id} aria-hidden className="fixed inset-0 z-30 grid place-items-center pointer-events-none">
          <motion.div className="col-start-1 row-start-1 text-8xl" animate={{ ...MOVE[fx.kind], opacity: [0, 1, 1, 1, 0] }} transition={{ duration: 1.5, ease: "easeInOut" }}>{KINDS[fx.kind][2]}</motion.div>
          {Array.from({ length: 10 }, (_, i) => (
            <motion.span key={i} className="col-start-1 row-start-1 text-2xl" initial={{ opacity: 0 }}
              animate={{ x: Math.cos(i * 0.628) * 150, y: Math.sin(i * 0.628) * 150, opacity: [0, 1, 0], scale: [0.4, 1.2] }}
              transition={{ duration: 1.1, delay: 0.25, ease: "easeOut" }}>{KINDS[fx.kind][2]}</motion.span>
          ))}
        </div>
      )}
      <div className="flex justify-center py-6">
        <div className="relative">
          <span className="ring" /><span className="ring" style={{ animationDelay: "1.2s" }} />
          <motion.button className="heartbtn" whileTap={{ scale: 0.88 }} onClick={() => send("miss")}>
            <span className="text-6xl">♥</span>Я скучаю<br />по тебе
          </motion.button>
        </div>
      </div>
      <div className="grid grid-cols-4 tiles">
        {Object.keys(SHORT).map((k) => (
          <motion.button key={k} whileTap={{ scale: 0.85 }} className="tile" aria-label={KINDS[k][0]}
            onClick={() => send(k, k === "sweet" ? SWEET[Math.floor(Math.random() * SWEET.length)] : undefined)}>
            <span className="text-3xl">{KINDS[k][2]}</span>{SHORT[k]}
          </motion.button>
        ))}
      </div>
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
