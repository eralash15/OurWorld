"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { sb, KINDS } from "../lib/supabase";
import { send, flush, sound, STATUS } from "../lib/signals";
import { useWorld } from "./Shell";
import "./signals.css";

const REPLIES = ["Я тоже скучаю", "Обнимаю", "Иди сюда ♡", "Думаю о тебе", "Ты у меня в мыслях"];

export default function Incoming() {
  const { me, partner } = useWorld();
  const [list, setList] = useState<any[]>([]);
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const { data } = await sb.from("love_signals").select().eq("receiver_id", me.id).is("read_at", null).order("id", { ascending: false }).limit(100);
    if (!data) return;
    setList(data);
    const fresh = data.filter((s) => !s.delivered_at).map((s) => s.id);
    if (fresh.length) { sound(880); navigator.vibrate?.(60); await sb.rpc("mark_signals", { ids: fresh, is_read: false }); }
  }, [me.id]);
  useEffect(() => {
    const back = () => { flush(me.id); load(); };
    back();
    window.addEventListener("online", back); window.addEventListener("focus", back);
    const ch = sb.channel("inbox").on("postgres_changes", { event: "INSERT", schema: "public", table: "love_signals" }, load).subscribe();
    return () => { sb.removeChannel(ch); window.removeEventListener("online", back); window.removeEventListener("focus", back); };
  }, [me.id, load]);

  const s = list[0];
  async function close() {
    const ids = list.map((x) => x.id);
    setList([]); setOpen(false); setMsg("");
    await sb.rpc("mark_signals", { ids, is_read: true });
  }
  async function answer(kind: string, body?: string) {
    setBusy(true);
    const r = await send(me.id, kind, body, s.id);
    setBusy(false);
    if (r === "error") setMsg(STATUS.error); else close();
  }
  return (
    <AnimatePresence>
      {s && (
        <motion.div key={s.id} className="s-shade" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <motion.div role="dialog" aria-label="Новый сигнал" className="s-card" initial={{ y: 80, scale: 0.85 }} animate={{ y: 0, scale: 1 }} transition={{ type: "spring", bounce: 0.4, delay: 0.2 }}>
            <button className="s-x" onClick={close} aria-label="Закрыть">✕</button>
            <motion.div className="text-7xl" initial={{ scale: 0 }} animate={{ scale: [0, 1.4, 1, 1.15, 1] }} transition={{ delay: 0.5, duration: 1.1 }}>{KINDS[s.kind][2]}</motion.div>
            <p className="display text-2xl">{partner?.name} {KINDS[s.kind][1]}</p>
            {s.body && <p className="break-words">«{s.body}»</p>}
            <p className="muted text-sm">{new Date(s.created_at).toLocaleString("ru-RU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}{list.length > 1 && `, и ещё сигналов: ${list.length - 1}`}</p>
            <div className="s-chips">
              <button className="s-chip" aria-expanded={open} onClick={() => setOpen(!open)}>Ответить</button>
              <button className="s-chip" disabled={busy} onClick={() => answer("love")}>Отправить сердечко</button>
            </div>
            {open && <motion.div className="s-chips" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
              {REPLIES.map((t) => <button key={t} className="s-chip" disabled={busy} onClick={() => answer("reply", t)}>{t}</button>)}
              <Link href="/miss" className="s-chip" onClick={close}>Свой сигнал</Link>
              <form className="flex gap-2 w-full" onSubmit={(e) => { e.preventDefault(); answer("reply", String(new FormData(e.currentTarget).get("t"))); }}><input name="t" required maxLength={200} className="field min-w-0" placeholder="Написать сообщение" /><button className="s-chip" disabled={busy} aria-label="Отправить">➤</button></form>
            </motion.div>}
            <p role="alert">{msg}</p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
