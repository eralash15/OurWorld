"use client";
import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { sb } from "../lib/supabase";
import { useWorld } from "./Shell";
import "./miss.css";

export type Msg = { id: string; sender_id: string; message_type: "quick" | "custom"; content: string | null; created_at: string; is_read: boolean };
export const when = (d: string) => new Date(d).toLocaleString("ru-RU", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });

export function useName() {
  const { me, partner } = useWorld();
  return (id: string) => (id === me.id ? me.name : partner?.name || "Партнёр");
}
export function useMessages(channel: string, limit: number) {
  const { couple } = useWorld();
  const [list, setList] = useState<Msg[] | null>(null);
  const [error, setError] = useState(false);
  const load = useCallback(async () => {
    const { data, error } = await sb.from("miss_you_messages").select().order("created_at", { ascending: false }).limit(limit);
    setError(!!error); if (data) setList(data);
  }, [limit]);
  useEffect(() => {
    load();
    window.addEventListener("online", load); window.addEventListener("focus", load);
    const ch = sb.channel(channel).on("postgres_changes", { event: "INSERT", schema: "public", table: "miss_you_messages", filter: `couple_id=eq.${couple.id}` }, load).subscribe();
    return () => { sb.removeChannel(ch); window.removeEventListener("online", load); window.removeEventListener("focus", load); };
  }, [channel, couple.id, load]);
  return { list, error, load };
}

export function History({ close }: { close: () => void }) {
  const [limit, setLimit] = useState(40);
  const { list, error, load } = useMessages("miss-history", limit);
  const name = useName();
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [close]);
  return (
    <motion.div className="m-shade" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={close}>
      <motion.div role="dialog" aria-modal="true" aria-label="История" className="m-glass m-sheet" initial={{ y: 60 }} animate={{ y: 0 }} exit={{ y: 60 }} onClick={(e) => e.stopPropagation()}>
        <div className="m-row"><b>История</b><button autoFocus className="m-link" onClick={close}>Закрыть</button></div>
        {error && <button className="m-link" onClick={load}>Не удалось загрузить. Повторить</button>}
        {!list && !error && <p className="m-dim">Загружаем…</p>}
        {list?.length === 0 && <p className="m-dim">Здесь пока тихо…</p>}
        {list?.map((m) => (
          <div key={m.id} className="m-item"><p className="m-text">{m.content || "Скучаю"}</p><p className="m-dim">{name(m.sender_id)}, {when(m.created_at)}</p></div>
        ))}
        {list?.length === limit && <button className="m-link" onClick={() => setLimit(limit + 40)}>Показать ещё</button>}
      </motion.div>
    </motion.div>
  );
}

export default function MissToast() {
  const { me } = useWorld();
  const { list, load } = useMessages("miss-toast", 40);
  const name = useName();
  const [history, setHistory] = useState(false);
  const [closed, setClosed] = useState<string[]>([]);
  const unread = (list || []).filter((m) => m.sender_id !== me.id && !m.is_read && !closed.includes(m.id));
  const m = unread[0];
  async function dismiss() {
    const ids = unread.map((x) => x.id);
    setClosed((c) => [...c, ...ids]);
    if (ids.length) { await sb.from("miss_you_messages").update({ is_read: true }).in("id", ids); load(); }
  }
  return (
    <>
      <AnimatePresence>
        {m && !history && (
          <motion.div key={m.id} role="status" className="m-glass m-toast" initial={{ y: 90, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 90, opacity: 0 }}>
            <div className="m-row"><b>{name(m.sender_id)} скучает по тебе</b><button className="m-link" onClick={dismiss}>Закрыть</button></div>
            {m.content && <p className="m-text m-clamp">«{m.content}»</p>}
            <div className="m-row"><span className="m-dim">{when(m.created_at)}{unread.length > 1 && `, ещё ${unread.length - 1}`}</span><button className="m-link" onClick={() => { setHistory(true); dismiss(); }}>История</button></div>
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>{history && <History close={() => setHistory(false)} />}</AnimatePresence>
    </>
  );
}
