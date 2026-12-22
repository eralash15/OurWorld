"use client";
import { useCallback, useEffect, useState, type CSSProperties, type MouseEvent } from "react";
import { motion } from "framer-motion";
import { useWorld } from "../../components/Shell";
import { sb, KINDS } from "../../lib/supabase";
import { send, STATUS } from "../../lib/signals";

// тип, подпись, цвет, своя анимация
const ACTS: [string, string, string, any][] = [
  ["hug", "Хочу обнять", "#f5b58a", { scale: [0.4, 1.9, 0.9, 1.3] }], ["kiss", "Хочу поцеловать", "#ff8fb1", { scale: [0, 1.6, 1], rotate: [-30, 15, 0] }],
  ["think", "Думаю о тебе", "#dca5f2", { x: [-90, 0, 90] }], ["see", "Хочу увидеться", "#a9bdf5", { rotateX: [180, 0, 25, 0] }],
  ["lack", "Мне тебя не хватает", "#8fa6d9", { y: [-50, 8, 0] }], ["love", "Просто люблю", "#ff7f9f", { scale: [1, 2, 1, 1.5, 1] }],
  ["need", "Ты мне важна/важен", "#c7a0f0", { rotate: [0, -20, 20, -10, 0] }], ["sweet", "Отправить тепло", "#ffcf7d", { rotate: [0, 360], scale: [0, 1.4, 1] }],
];
const PHRASES = ["Ты сегодня особенно часто в моих мыслях", "Надеюсь, у тебя всё хорошо", "Отправляю тебе немного тепла", "Мне с тобой очень хорошо", "Ты делаешь мои дни лучше"];
const FILTERS = ["Все", "Мои", "Полученные", "Сердечки", "Объятия"];

export default function Miss() {
  const { me, partner } = useWorld();
  const [list, setList] = useState<any[] | null>(null);
  const [filter, setFilter] = useState("Все");
  const [limit, setLimit] = useState(30);
  const [fx, setFx] = useState<{ id: number; kind: string; x: number; y: number } | null>(null);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [snd, setSnd] = useState(false);
  useEffect(() => { try { setSnd(localStorage.getItem("sound") === "1"); } catch {} }, []);

  const load = useCallback(async () => {
    let q = sb.from("love_signals").select().order("id", { ascending: false }).limit(limit);
    if (filter === "Мои") q = q.eq("sender_id", me.id);
    if (filter === "Полученные") q = q.neq("sender_id", me.id);
    if (filter === "Сердечки") q = q.in("kind", ["miss", "love"]);
    if (filter === "Объятия") q = q.eq("kind", "hug");
    const { data, error } = await q;
    if (error) setStatus("Не удалось загрузить историю: " + error.message); else setList(data);
  }, [filter, limit, me.id]);
  useEffect(() => {
    load();
    const ch = sb.channel("miss").on("postgres_changes", { event: "*", schema: "public", table: "love_signals" }, load).subscribe();
    return () => { sb.removeChannel(ch); };
  }, [load]);

  async function go(kind: string, e: MouseEvent, body?: string) {
    if (busy) return;
    const r = e.currentTarget.getBoundingClientRect();
    setBusy(true); setStatus("Отправляем…"); navigator.vibrate?.(30);
    const result = await send(me.id, kind, body);
    setBusy(false); setStatus(STATUS[result]);
    if (result === "sent") { setFx({ id: Date.now(), kind, x: e.clientX - r.left, y: e.clientY - r.top }); load(); }
  }
  function phrase() {
    let last = "";
    try { last = localStorage.getItem("phrase") || ""; } catch {}
    const pool = PHRASES.filter((p) => p !== last), p = pool[Math.floor(Math.random() * pool.length)];
    try { localStorage.setItem("phrase", p); } catch {}
    return p;
  }
  const act = ACTS.find((a) => a[0] === fx?.kind);
  const name = (id: string) => (id === me.id ? me.name : partner?.name);

  return (
    <div className="space-y-4">
      <header className="text-center"><h1 className="display text-3xl">Я скучаю</h1><p className="muted">Иногда достаточно одного нажатия, чтобы сказать самое важное.</p></header>
      <div className="s-stage">
        <div className="s-ava">{me.name[0]}</div>
        <div className="s-line">
          {fx && <motion.i key={fx.id} initial={{ left: "0%", opacity: 0 }} animate={{ left: "100%", opacity: [0, 1, 1, 0] }} transition={{ duration: 1.2 }} />}
          {fx && act && <motion.span key={"a" + fx.id} animate={{ ...act[3], opacity: [0, 1, 1, 0] }} transition={{ duration: 1.5 }}>{KINDS[fx.kind][2]}</motion.span>}
        </div>
        <div className="s-ava">{partner?.name[0] || "…"}</div>
      </div>
      <motion.button className="s-heart" disabled={busy} whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.88 }} transition={{ type: "spring", stiffness: 380, damping: 12 }} onClick={(e) => go("miss", e)}>
        <span className="s-glass">
          {fx?.kind === "miss" && <motion.i key={fx.id} style={{ left: fx.x, top: fx.y }} initial={{ scale: 0, opacity: 0.9 }} animate={{ scale: 18, opacity: 0 }} transition={{ duration: 1 }} />}
        </span>
        <b>СКУЧАЮ<br />♡</b>
        {fx?.kind === "miss" && Array.from({ length: 9 }, (_, i) => <motion.em key={fx.id + i} initial={{ x: 0, y: 0, opacity: 1 }} animate={{ x: Math.cos(i * 0.7) * 140, y: Math.sin(i * 0.7) * 130, opacity: 0 }} transition={{ duration: 1.1, ease: "easeOut" }} />)}
      </motion.button>
      <p role="status" className="text-center min-h-6">{status}</p>
      <div className="s-acts">
        {ACTS.map(([k, label, c, anim]) => (
          <motion.button key={k} className="s-act" style={{ "--c": c } as CSSProperties} disabled={busy} whileTap={{ scale: 0.92 }} onClick={(e) => go(k, e)}>
            <motion.span key={fx?.kind === k ? fx.id : 0} animate={fx?.kind === k ? anim : {}} transition={{ duration: 0.9 }}>{KINDS[k][2]}</motion.span>{label}
          </motion.button>
        ))}
      </div>
      <button className="s-chip" disabled={busy} onClick={(e) => go(["love", "sweet", "hug", "kiss", "think"][Math.floor(Math.random() * 5)], e, phrase())}>🎁 Удиви меня</button>
      <details className="s-box"><summary>Просто напоминаю о себе</summary><div className="s-chips">{PHRASES.slice(0, 3).map((p) => <button key={p} className="s-chip" disabled={busy} onClick={(e) => go("think", e, p)}>{p}</button>)}</div></details>
      <button className="s-chip" aria-pressed={snd} onClick={() => { try { localStorage.setItem("sound", snd ? "0" : "1"); } catch {} setSnd(!snd); }}>{snd ? "🔔 Звуки включены" : "🔕 Звуки выключены"}</button>
      <h2 className="display text-2xl">Наше тепло</h2>
      <div className="s-chips">{FILTERS.map((f) => <button key={f} className="s-chip" aria-pressed={filter === f} onClick={() => { setFilter(f); setLimit(30); }}>{f}</button>)}</div>
      {!list && <p className="muted text-center">Загружаем…</p>}
      {list?.length === 0 && <p className="muted text-center">Пока здесь тихо. Но это только начало нашей истории.</p>}
      {list?.map((s) => (
        <motion.div layout key={s.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className={`s-box ${s.sender_id === me.id ? "s-mine" : ""}`}>
          <p><b>{name(s.sender_id)} → {name(s.receiver_id) || "…"}</b></p>
          <p className="break-words">{KINDS[s.kind][2]} {s.body || KINDS[s.kind][0]}</p>
          <p className="muted text-xs">{s.reply_to && "↳ ответ, "}{new Date(s.created_at).toLocaleString("ru-RU", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}{s.sender_id === me.id && (s.read_at ? ", прочитано ✓✓" : s.delivered_at ? ", доставлено ✓✓" : ", отправлено ✓")}</p>
        </motion.div>
      ))}
      {list?.length === limit && <button className="s-chip" onClick={() => setLimit(limit + 30)}>Показать ещё</button>}
    </div>
  );
}
