"use client";
import { useCallback, useEffect, useState } from "react";
import { Heart } from "lucide-react";
import { animate, motion, useReducedMotion } from "framer-motion";
import { useWorld } from "../components/Shell";
import { sb, KINDS, today } from "../lib/supabase";

const MOODS = ["Счастливое 😊", "Романтичное 🥰", "Спокойное 😌", "Усталое 😴", "Грустное 😔", "Хочу внимания 🥺", "Скучаю 💗", "Хочу поговорить 💬"];

const split = (m: string) => [m.slice(0, m.lastIndexOf(" ")), m.slice(m.lastIndexOf(" ") + 1)];

function stats(start: string) {
  const [y, m, d] = start.split("-").map(Number);
  const [Y, M, D] = today().split("-").map(Number);
  const now = Date.UTC(Y, M - 1, D);
  const days = Math.round((now - Date.UTC(y, m - 1, d)) / 864e5);
  const months = Math.max(0, (Y - y) * 12 + M - m - (D < d ? 1 : 0));
  let n = Math.max(1, Y - y);
  if (Date.UTC(y + n, m - 1, d) < now) n++;
  const next = new Date(Date.UTC(y + n, m - 1, d));
  return { days, months, years: Math.floor(months / 12), next, left: Math.round((+next - now) / 864e5) };
}

export default function HomePage() {
  const { me, partner, couple } = useWorld();
  const [moods, setMoods] = useState<any[]>([]);
  const [last, setLast] = useState<any>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const [a, b] = await Promise.all([
      sb.from("mood_entries").select().eq("day", today()),
      sb.from("love_signals").select().order("created_at", { ascending: false }).limit(1).maybeSingle(),
    ]);
    setError(a.error?.message || b.error?.message || "");
    setMoods(a.data || []); setLast(b.data);
  }, []);
  useEffect(() => {
    load();
    const ch = sb.channel("home")
      .on("postgres_changes", { event: "*", schema: "public", table: "mood_entries" }, load)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "love_signals" }, load).subscribe();
    return () => { sb.removeChannel(ch); };
  }, [load]);

  async function save(mood: string, note: string) {
    const { error } = await sb.from("mood_entries").upsert({ day: today(), mood, note }, { onConflict: "user_id,day" });
    if (error) setError(error.message); else load();
  }
  const mine = moods.find((x) => x.user_id === me.id);
  const s = couple.start_date ? stats(couple.start_date) : null;

  return (
    <div className="space-y-5 text-center">
      <h1 className="display text-3xl">Our Little World</h1>
      <div className="flex items-center justify-center gap-6">
        <Face name={me.name} /><Heart className="beat" fill="currentColor" /><Face name={partner?.name || "…"} />
      </div>
      <section className="glass p-8">
        {s ? <>
          <p>Мы вместе уже</p>
          <p className="display text-8xl" style={{ color: "var(--rose)" }}><Count to={s.days} /></p>
          <p>дней</p>
          <p className="muted mt-3">Полных месяцев: {s.months}, полных лет: {s.years}</p>
          <p className="muted">Годовщина {s.next.toLocaleDateString("ru-RU", { timeZone: "UTC" })}, осталось дней: {s.left}</p>
          <p className="display text-xl mt-4">И каждый день — наша маленькая история ♡</p>
        </> : <p>Укажите дату начала отношений в настройках, и здесь появится ваш счётчик.</p>}
      </section>
      <section className="glass space-y-4">
        <h2 className="display text-2xl">Как мы сегодня</h2>
        <div className="grid grid-cols-2">
          {[me, partner].map((p) => {
            if (!p) return null;
            const e = moods.find((x) => x.user_id === p.id);
            const [word, icon] = split(e?.mood || "Ещё не выбрано 🫥");
            return (
              <div key={p.id} className="bubble text-center">
                <motion.div key={icon} className="text-5xl" initial={{ scale: 0, rotate: -40 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", bounce: 0.6 }}>{icon}</motion.div>
                <p><b>{p.name}</b></p><p className="text-sm">{word}</p>
                {e?.note && <p className="text-xs muted break-words">«{e.note}»</p>}
              </div>
            );
          })}
        </div>
        <div className="grid grid-cols-4 tiles">
          {MOODS.map((m) => {
            const [word, icon] = split(m);
            return (
              <motion.button key={m} type="button" whileTap={{ scale: 0.82 }} aria-pressed={mine?.mood === m} className="tile" onClick={() => { navigator.vibrate?.(20); save(m, mine?.note || ""); }}>
                {mine?.mood === m && <motion.span layoutId="mood" className="pill" />}
                <motion.span className="text-3xl relative" animate={mine?.mood === m ? { scale: [1, 1.5, 1.15], rotate: [0, -15, 12, 0] } : { scale: 1 }}>{icon}</motion.span>
                <span className="relative">{word}</span>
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
        <p className="muted text-sm">{last ? `Последний сигнал: ${KINDS[last.kind][2]} ${last.body || KINDS[last.kind][0]}` : "Сигналов ещё не было"}</p>
        <p role="alert">{error}</p>
      </section>
    </div>
  );
}
const Face = ({ name }: { name: string }) => <div><div className="avatar display mx-auto">{name[0]}</div><p>{name}</p></div>;

function Count({ to }: { to: number }) {
  const [n, setN] = useState(0);
  const reduce = useReducedMotion();
  useEffect(() => {
    const a = animate(0, to, { duration: reduce ? 0 : 1.4, ease: "easeOut", onUpdate: (v) => setN(Math.round(v)) });
    return () => a.stop();
  }, [to, reduce]);
  return <>{n}</>;
}
