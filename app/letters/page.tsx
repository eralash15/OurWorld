"use client";
import { useState, type FormEvent } from "react";
import { motion } from "framer-motion";
import { useWorld } from "../../components/Shell";
import { sb } from "../../lib/supabase";
import { at, useLetters, type Letter } from "../../lib/letters";

export default function Letters() {
  const { me, partner } = useWorld();
  const { list, error, load } = useLetters("letters");
  const [write, setWrite] = useState(false);
  const [when, setWhen] = useState("");
  const [read, setRead] = useState<{ id: string; body: string } | null>(null);
  const [ask, setAsk] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true);
    const f = new FormData(e.currentTarget);
    const { error } = await sb.rpc("send_letter", { p_title: String(f.get("title")).trim(), p_body: String(f.get("body")), p_open: when ? new Date(when).toISOString() : null });
    setBusy(false);
    if (error) return setMsg("Не отправилось: " + error.message);
    setWrite(false); setWhen(""); setMsg("Письмо запечатано ✓"); load();
  }
  async function openLetter(l: Letter) {
    if (read?.id === l.id) return setRead(null);
    const { data, error } = await sb.from("letter_bodies").select("body").eq("letter_id", l.id).maybeSingle();
    if (!data) return setMsg(error?.message || "Это письмо пока закрыто");
    setRead({ id: l.id, body: data.body });
    if (l.sender_id !== me.id) { await sb.rpc("open_letter", { p_id: l.id }); load(); }
  }
  function inMonth() {
    const d = new Date(); d.setMonth(d.getMonth() + 1);
    setWhen(d.toLocaleString("sv-SE").slice(0, 16).replace(" ", "T"));
  }

  return (
    <div className="space-y-4">
      <h1 className="display text-3xl">Письма</h1>
      {!partner ? <p className="muted">Письма появятся, когда присоединится второй участник.</p>
        : <button className="btn" onClick={() => setWrite(!write)}>{write ? "Отменить" : "Написать письмо"}</button>}
      {write && (
        <form className="glass space-y-4" onSubmit={submit}>
          <p>Кому: <b>{partner?.name}</b></p>
          <input name="title" className="field" required maxLength={80} placeholder="Надпись на конверте" />
          <textarea name="body" className="field" style={{ borderRadius: "1.25rem", padding: "1rem" }} rows={8} required maxLength={5000} placeholder="Твоё письмо…" />
          <label className="lab">Когда открыть (пусто: сразу)<input type="datetime-local" className="field" value={when} onChange={(e) => setWhen(e.target.value)} style={{ minWidth: 0, appearance: "none", WebkitAppearance: "none" }} /></label>
          <button type="button" className="seg" onClick={inMonth}>Письмо из будущего: через месяц</button>
          <button className="btn" disabled={busy}>{busy ? "Запечатываем…" : "Отправить"}</button>
        </form>
      )}
      <p role="status">{msg || error}</p>
      {list?.length === 0 && <p className="muted text-center">Писем пока нет.</p>}
      {list?.map((l) => {
        const mine = l.sender_id === me.id, locked = !mine && Date.parse(l.open_at) > Date.now();
        return (
          <motion.div layout key={l.id} className="glass space-y-4">
            <button className="w-full text-left" disabled={locked} onClick={() => openLetter(l)}>
              <b className="break-words">{locked ? "🔒" : l.opened_at || mine ? "📖" : "💌"} {l.title}</b>
              <span className="block muted text-sm">{mine ? `Для: ${partner?.name}` : `От: ${partner?.name}`}. {Date.parse(l.open_at) > Date.now() ? `Откроется ${at(l.open_at)}` : mine ? (l.opened_at ? "Прочитано" : "Ещё не прочитано") : "Коснитесь, чтобы прочитать"}</span>
            </button>
            {read?.id === l.id && <motion.p initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} className="whitespace-pre-wrap break-words">{read!.body}</motion.p>}
            {mine && <button className="underline text-sm" onClick={async () => { if (ask !== l.id) return setAsk(l.id); await sb.from("letters").delete().eq("id", l.id); load(); }}>{ask === l.id ? "Точно удалить?" : "Удалить"}</button>}
          </motion.div>
        );
      })}
    </div>
  );
}
