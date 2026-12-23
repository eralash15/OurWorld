"use client";
import { useState, type FormEvent } from "react";
import { motion } from "framer-motion";
import { useWorld } from "../../components/Shell";
import Del from "../../components/Del";
import { sb } from "../../lib/supabase";
import { useLive } from "../../lib/live";
import "../../components/extra.css";

const TYPES = ["Комплимент", "Почему люблю", "Воспоминание", "Поддержка", "Признание", "Забавное"];

export default function Jar() {
  const { me, partner } = useWorld();
  const notes = useLive("love_notes", "id");
  const state = useLive("note_state", "read_at");
  const [type, setType] = useState("");
  const [open, setOpen] = useState<any>(null);
  const [shake, setShake] = useState(0);
  const [msg, setMsg] = useState("");
  const st = (id: string) => state.rows.find((s) => s.note_id === id);
  const pool = notes.rows.filter((n) => n.author_id !== me.id && (!type || n.type === type));
  const unread = pool.filter((n) => !st(n.id));

  async function draw() {
    if (!pool.length) return setMsg("Здесь пока нет записок от второго человека.");
    // сначала непрочитанные; когда кончились, самые давно прочитанные
    const n = unread.length ? unread[Math.floor(Math.random() * unread.length)] : [...pool].sort((a, b) => st(a.id)!.read_at.localeCompare(st(b.id)!.read_at))[0];
    setMsg(""); setShake(Date.now()); setOpen(n); navigator.vibrate?.(30);
    await sb.from("note_state").upsert({ note_id: n.id, user_id: me.id, read_at: new Date().toISOString() });
    state.load();
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget, f = new FormData(form);
    const { error } = await sb.from("love_notes").insert({ type: f.get("type"), body: f.get("body"), for_id: f.get("to") || null });
    if (error) return setMsg(error.message);
    form.reset(); setMsg("Записка в баночке ✓"); notes.load();
  }
  const favorite = async (id: string, v: boolean) => { await sb.from("note_state").upsert({ note_id: id, user_id: me.id, favorite: v }); state.load(); };

  return (
    <div className="space-y-4">
      <h1 className="display text-3xl">Баночка любви</h1>
      <div className="x-chips">{["", ...TYPES].map((t) => <button key={t} className="seg" aria-pressed={type === t} onClick={() => setType(t)}>{t || "Все"}</button>)}</div>
      <motion.div key={shake} className="x-jar" animate={shake ? { rotate: [0, -8, 8, -5, 3, 0] } : {}} transition={{ duration: 0.7 }} aria-hidden>
        {notes.rows.slice(0, 14).map((n, i) => <i key={n.id} style={{ left: `${12 + ((i * 29) % 62)}%`, bottom: `${6 + ((i * 13) % 45)}%`, rotate: `${(i * 47) % 60 - 30}deg` }} />)}
      </motion.div>
      <p className="muted text-center text-sm">Непрочитанных: {unread.length}</p>
      <button className="btn" onClick={draw}>Достать записку</button>
      {open && (
        <motion.div key={shake} className="x-paper" initial={{ scaleY: 0.05, y: -60 }} animate={{ scaleY: 1, y: 0 }} transition={{ type: "spring", bounce: 0.35, delay: 0.4 }}>
          <p className="text-xs">{open.type}</p><p className="whitespace-pre-wrap break-words text-lg">{open.body}</p>
          <button className="underline" onClick={() => favorite(open.id, !st(open.id)?.favorite)}>{st(open.id)?.favorite ? "★ В любимых" : "☆ Сохранить в любимые"}</button>
        </motion.div>
      )}
      <form className="glass space-y-4" onSubmit={submit}>
        <h2 className="display text-xl">Новая записка</h2>
        <select name="type" className="field">{TYPES.map((t) => <option key={t}>{t}</option>)}</select>
        <select name="to" className="field" aria-label="Кому"><option value="">В общую баночку</option>{partner && <option value={partner.id}>Только для: {partner.name}</option>}</select>
        <textarea name="body" className="field x-area" rows={3} required maxLength={500} placeholder="Напиши что-нибудь тёплое…" />
        <button className="btn">Положить в баночку</button>
      </form>
      <p role="status">{msg || notes.error}</p>
      {state.rows.some((s) => s.favorite) && <h2 className="display text-xl">Любимые</h2>}
      {notes.rows.filter((n) => st(n.id)?.favorite).map((n) => <div key={n.id} className="glass"><p className="break-words">{n.body}</p><button className="underline text-sm" onClick={() => favorite(n.id, false)}>Убрать из любимых</button></div>)}
      {notes.rows.some((n) => n.author_id === me.id) && <details className="glass"><summary>Мои записки</summary>{notes.rows.filter((n) => n.author_id === me.id).map((n) => <div key={n.id} className="flex justify-between gap-2 mt-2"><p className="min-w-0 break-words">{n.body}</p><Del run={async () => { await sb.from("love_notes").delete().eq("id", n.id); notes.load(); }} /></div>)}</details>}
    </div>
  );
}
