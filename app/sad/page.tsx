"use client";
import { useState } from "react";
import { motion } from "framer-motion";
import { useWorld } from "../../components/Shell";
import Del from "../../components/Del";
import { sb } from "../../lib/supabase";
import { useLive } from "../../lib/live";
import "../../components/extra.css";

const CATS = [["грустно", "🌧️"], ["скучаешь", "💗"], ["злишься", "🔥"], ["нет сил", "😴"], ["нужна поддержка", "🤝"], ["хочешь улыбнуться", "🌞"]];
const title = (c: string) => (c === "нет сил" ? "Открой, когда нет сил" : c === "нужна поддержка" ? "Открой, когда нужна поддержка" : c === "хочешь улыбнуться" ? "Открой, когда хочешь улыбнуться" : `Открой, когда ${c}`);

export default function Sad() {
  const { me, partner } = useWorld();
  const { rows, error, load } = useLive("comfort_messages", "id");
  const [open, setOpen] = useState<{ cat: string; body: string; n: number } | null>(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  function show(cat: string) {
    const all = rows.filter((r) => r.category === cat && r.author_id !== me.id);
    const pool = all.filter((r) => r.body !== open?.body), pick = (pool.length ? pool : all)[Math.floor(Math.random() * (pool.length || all.length))];
    setOpen({ cat, body: pick?.body || "Здесь пока нет письма. Можно позвать прямо сейчас кнопкой ниже.", n: Date.now() });
  }
  async function call() {
    setBusy(true);
    const { error } = await sb.from("love_signals").insert({ kind: "need", body: "Мне сейчас нужно немного твоего внимания" });
    setBusy(false); setMsg(error ? "Не отправилось: " + error.message : "Просьба отправлена ♡");
  }
  return (
    <div className="space-y-4">
      <h1 className="display text-3xl">Если сегодня не самый лучший день…</h1>
      <div className="grid grid-cols-2">{CATS.map(([c, i]) => <motion.button key={c} whileTap={{ scale: 0.93 }} className="glass x-tile" onClick={() => show(c)}><span>{i}</span>{title(c)}</motion.button>)}</div>
      {open && <motion.div key={open.n} className="x-paper" initial={{ scaleY: 0.05 }} animate={{ scaleY: 1 }} transition={{ type: "spring", bounce: 0.3 }}><p className="text-xs">{title(open.cat)}</p><p className="whitespace-pre-wrap break-words text-lg">{open.body}</p><button className="underline" onClick={() => setOpen(null)}>Закрыть</button></motion.div>}
      <button className="btn" disabled={busy || !partner} onClick={call}>Мне нужно немного твоего внимания</button>
      <p role="status">{msg || error}</p>
      <form className="glass space-y-4" onSubmit={async (e) => { e.preventDefault(); const form = e.currentTarget, f = new FormData(form); const { error } = await sb.from("comfort_messages").insert({ category: f.get("c"), body: f.get("body") }); if (error) return setMsg(error.message); form.reset(); setMsg("Письмо сохранено ✓"); load(); }}>
        <h2 className="display text-xl">Написать для: {partner?.name || "партнёра"}</h2>
        <select name="c" className="field">{CATS.map(([c]) => <option key={c} value={c}>{title(c)}</option>)}</select>
        <textarea name="body" className="field x-area" rows={4} required maxLength={2000} placeholder="Слова, которые поддержат…" />
        <button className="btn">Сохранить на будущее</button>
      </form>
      {rows.filter((r) => r.author_id === me.id).map((r) => <div key={r.id} className="glass"><b>{title(r.category)}</b><p className="break-words">{r.body}</p><Del run={async () => { await sb.from("comfort_messages").delete().eq("id", r.id); load(); }} /></div>)}
    </div>
  );
}
