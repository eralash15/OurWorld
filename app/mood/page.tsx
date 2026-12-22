"use client";
import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { useWorld } from "../../components/Shell";
import { sb, today } from "../../lib/supabase";
import { MOODS, split } from "../../lib/mood";

export default function MoodPage() {
  const { me, partner } = useWorld();
  const [rows, setRows] = useState<any[]>([]);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    const r = await sb.from("mood_entries").select().order("day", { ascending: false }).limit(60);
    setError(r.error?.message || ""); setRows(r.data || []);
  }, []);
  useEffect(() => {
    load();
    const ch = sb.channel("mood").on("postgres_changes", { event: "*", schema: "public", table: "mood_entries" }, load).subscribe();
    return () => { sb.removeChannel(ch); };
  }, [load]);
  async function save(mood: string, note: string) {
    navigator.vibrate?.(20);
    const { error } = await sb.from("mood_entries").upsert({ day: today(), mood, note }, { onConflict: "user_id,day" });
    if (error) setError(error.message); else load();
  }
  const get = (id: string | undefined, day: string) => rows.find((x) => x.user_id === id && x.day === day);
  const mine = get(me.id, today());
  const past = [...new Set(rows.map((x) => x.day as string))].filter((d) => d !== today());

  return (
    <div className="space-y-4">
      <h1 className="display text-3xl">Настроение</h1>
      <div className="grid grid-cols-2">
        {[me, partner].map((p) => {
          if (!p) return null;
          const e = get(p.id, today()), [word, icon] = split(e?.mood);
          return (
            <div key={p.id} className="bubble text-center">
              <motion.div key={icon} className="text-6xl" initial={{ scale: 0.4 }} animate={{ scale: 1 }} transition={{ type: "spring", bounce: 0.55 }}>{icon}</motion.div>
              <p><b>{p.name}</b></p><p className="text-sm">{word}</p>
              {e?.note && <p className="text-xs muted break-words">«{e.note}»</p>}
            </div>
          );
        })}
      </div>
      <h2 className="display text-xl">Как вы сейчас?</h2>
      <div className="grid grid-cols-4 tiles">
        {MOODS.map((m) => {
          const [word, icon] = split(m);
          return (
            <motion.button key={m} whileTap={{ scale: 0.9 }} aria-pressed={mine?.mood === m} className="tile" onClick={() => save(m, mine?.note || "")}>
              {mine?.mood === m && <motion.span layoutId="mood" className="pill" />}
              <span className="text-3xl relative">{icon}</span><span className="relative">{word}</span>
            </motion.button>
          );
        })}
      </div>
      {mine && (
        <form key={mine.note} className="flex" onSubmit={(e) => { e.preventDefault(); save(mine.mood, String(new FormData(e.currentTarget).get("note"))); }}>
          <input name="note" className="field min-w-0" maxLength={200} placeholder="Пара слов о дне" defaultValue={mine.note || ""} />
          <button className="btn" aria-label="Сохранить заметку">✓</button>
        </form>
      )}
      <p role="alert">{error}</p>
      <h2 className="display text-xl">Прошлые дни</h2>
      {!past.length && <p className="muted">История появится завтра.</p>}
      {past.map((d) => (
        <div key={d} className="bubble">
          <p className="muted text-xs">{new Date(d + "T00:00").toLocaleDateString("ru-RU", { day: "numeric", month: "long" })}</p>
          {[me, partner].map((p) => { const e = p && get(p.id, d); return e && <p key={p!.id}>{split(e.mood)[1]} {p!.name}: {split(e.mood)[0]}{e.note && `, «${e.note}»`}</p>; })}
        </div>
      ))}
    </div>
  );
}
