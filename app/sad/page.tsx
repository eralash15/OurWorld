"use client";
import { useState, type FormEvent } from "react";
import { motion } from "framer-motion";
import { useWorld } from "../../components/Shell";
import Del from "../../components/Del";
import Sheet from "../../components/Sheet";
import { sb } from "../../lib/supabase";
import { useLive } from "../../lib/live";
import "../../components/extra.css";

const CATS = [["грустно", "🌧️"], ["скучаешь", "💗"], ["злишься", "🔥"], ["нет сил", "😴"], ["нужна поддержка", "🤝"], ["хочешь улыбнуться", "🌞"]];
const title = (c: string) => "Открой, когда " + (c === "нужна поддержка" ? "нужна поддержка" : c);

export default function Sad() {
  const { me, partner } = useWorld();
  const { rows, error, load } = useLive("comfort_messages", "id");
  const [open, setOpen] = useState<{ cat: string; body?: string } | null>(null);
  const [ask, setAsk] = useState(false);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  function show(cat: string) {
    const all = rows.filter((r) => r.category === cat && r.author_id !== me.id);
    setOpen({ cat, body: all[Math.floor(Math.random() * all.length)]?.body });
    navigator.vibrate?.(15);
  }
  async function call(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true);
    const { error } = await sb.from("love_signals").insert({ kind: "need", body: String(new FormData(e.currentTarget).get("t")).trim() });
    setBusy(false); setMsg(error ? "Не отправилось: " + error.message : "Просьба отправлена ♡");
    if (!error) setAsk(false);
  }
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true);
    const form = e.currentTarget, f = new FormData(form);
    const { error } = await sb.from("comfort_messages").insert({ category: f.get("c"), body: f.get("body") });
    setBusy(false);
    if (error) return setMsg("Не сохранилось: " + error.message);
    form.reset(); setMsg(""); setSaved(true); setTimeout(() => setSaved(false), 2500); load();
  }
  return (
    <div className="x-page">
      <h1 className="display x-title">Если сегодня не самый лучший день…</h1>
      <div className="x-cards">
        {CATS.map(([c, i], n) => (
          <motion.button key={c} className="x-glass x-card" data-on={open?.cat === c} initial={{ y: 14, scale: 0.96 }} animate={{ y: 0, scale: 1 }} transition={{ delay: n * 0.05 }} whileTap={{ scale: 0.95 }} onClick={() => show(c)}><span>{i}</span>{title(c)}</motion.button>
        ))}
      </div>
      <button className="x-glass x-accent" disabled={!partner} onClick={() => setAsk(true)}>Мне нужно немного твоего внимания</button>
      {(msg || error) && <p role="status" className="text-center">{msg || error}</p>}
      <form className="x-glass x-form" onSubmit={save}>
        <h2 className="display text-xl">Написать для: {partner?.name || "партнёра"}</h2>
        <select name="c" className="field" aria-label="Ситуация">{CATS.map(([c]) => <option key={c} value={c}>{title(c)}</option>)}</select>
        <textarea name="body" className="field x-area" rows={5} required maxLength={2000} placeholder="Слова, которые поддержат…" />
        <motion.button whileTap={{ scale: 0.96 }} className="x-glass x-accent" disabled={busy}>{saved ? "Сохранено ✓" : "Сохранить на будущее"}</motion.button>
      </form>
      {CATS.map(([c]) => {
        const mine = rows.filter((r) => r.author_id === me.id && r.category === c);
        return mine.length > 0 && (
          <details key={c} className="x-glass x-form"><summary className="font-bold">{title(c)} ({mine.length})</summary>
            {mine.map((r) => <div key={r.id} className="flex justify-between gap-3 mt-3"><p className="min-w-0 break-words whitespace-pre-wrap">{r.body}</p><Del run={async () => { await sb.from("comfort_messages").delete().eq("id", r.id); load(); }} /></div>)}
          </details>
        );
      })}
      {open && <Sheet title={title(open.cat)} close={() => setOpen(null)}><p className="whitespace-pre-wrap break-words text-lg">{open.body || "Здесь пока нет письма. Можно позвать прямо сейчас."}</p>{!open.body && <button className="x-glass x-accent" onClick={() => { setOpen(null); setAsk(true); }}>Позвать</button>}</Sheet>}
      {ask && <Sheet title={`Для: ${partner?.name}`} close={() => setAsk(false)}><form className="space-y-4" onSubmit={call}><textarea name="t" className="field x-area" rows={3} required maxLength={200} defaultValue="Мне сейчас нужно немного твоего внимания" /><button className="x-glass x-accent w-full" disabled={busy}>{busy ? "Отправляем…" : "Отправить"}</button>{msg && <p role="alert">{msg}</p>}</form></Sheet>}
    </div>
  );
}
