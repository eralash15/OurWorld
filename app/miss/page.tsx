"use client";
import { useRef, useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useWorld } from "../../components/Shell";
import { History, useMessages, useName, when } from "../../components/MissShared";
import { sb } from "../../lib/supabase";

export default function Miss() {
  const { me } = useWorld();
  const { list, error, load } = useMessages("miss-page", 40);
  const name = useName();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [wave, setWave] = useState(0);
  const [history, setHistory] = useState(false);
  const lock = useRef(false);
  const retry = useRef({ key: "", id: "" });
  const last = list?.find((m) => m.sender_id !== me.id);

  async function send(content: string | null) {
    if (lock.current) return false;
    lock.current = true; setBusy(true); setStatus("Отправляем…");
    // при повторе после сбоя сети используется тот же id, поэтому дубля не будет
    const key = content ?? "";
    if (retry.current.key !== key || !retry.current.id) retry.current = { key, id: crypto.randomUUID() };
    const { error } = await sb.from("miss_you_messages").insert({ id: retry.current.id, message_type: content ? "custom" : "quick", content });
    lock.current = false; setBusy(false);
    if (error && error.code !== "23505") {
      setStatus(error.message.includes("too_fast") ? "Только что отправлено, подожди пару секунд" : "Не удалось отправить. Проверь соединение и попробуй ещё раз");
      return false;
    }
    retry.current = { key: "", id: "" };
    setStatus(content ? "Твоё сообщение отправлено" : "Сообщение отправлено"); setWave(Date.now()); navigator.vibrate?.(25); load();
    return true;
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const box = e.currentTarget.querySelector("textarea")!;
    if (text.trim() && (await send(text.trim()))) { setText(""); box.style.height = ""; }
  }

  return (
    <div className="m-page">
      <header><p className="m-brand">OUR LITTLE WORLD</p><h1>Я скучаю</h1><p className="m-dim">Иногда достаточно просто дать знать, что скучаешь</p></header>
      <div className="m-center">
        {wave > 0 && <motion.span key={wave} className="m-wave" initial={{ scale: 1, opacity: 0.7 }} animate={{ scale: 1.9, opacity: 0 }} transition={{ duration: 1.2, ease: "easeOut" }} />}
        <motion.button className="m-orb" disabled={busy} whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.93 }} transition={{ type: "spring", stiffness: 320, damping: 18 }} onClick={() => send(null)}>
          {wave > 0 && <motion.i key={wave} initial={{ x: "-130%" }} animate={{ x: "130%" }} transition={{ duration: 0.8, ease: "easeInOut" }} />}
          Скучаю
        </motion.button>
      </div>
      <p role="status" className="m-status">{status}</p>
      <form className="m-glass m-box" onSubmit={submit}>
        <label htmlFor="msg"><b>Хочешь сказать что-то своё?</b></label>
        <textarea id="msg" rows={2} maxLength={500} value={text} placeholder="Напиши, что сейчас чувствуешь…" onChange={(e) => { setText(e.target.value); e.target.style.height = "auto"; e.target.style.height = e.target.scrollHeight + 2 + "px"; }} />
        <span className="m-dim m-count">{text.length}/500</span>
        <button className="m-send" disabled={busy || !text.trim()}>Отправить сообщение</button>
      </form>
      <section>
        <h2 className="m-dim">Последнее сообщение</h2>
        {error ? <button className="m-link" onClick={load}>Не удалось загрузить. Повторить</button>
          : last ? <div className="m-glass m-box"><p className="m-text">{last.content || "Скучаю"}</p><p className="m-dim">{name(last.sender_id)}, {when(last.created_at)}</p></div>
          : <p className="m-dim">{list ? "Здесь пока тихо…" : "Загружаем…"}</p>}
      </section>
      <button className="m-link" onClick={() => setHistory(true)}>История</button>
      <AnimatePresence>{history && <History close={() => setHistory(false)} />}</AnimatePresence>
    </div>
  );
}
