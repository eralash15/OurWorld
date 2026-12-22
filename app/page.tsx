"use client";
import { useCallback, useEffect, useState } from "react";
import { Heart } from "lucide-react";
import { animate, useReducedMotion } from "framer-motion";
import { useWorld } from "../components/Shell";
import { sb, KINDS, today } from "../lib/supabase";

const MOODS = ["Счастливое 😊", "Романтичное 🥰", "Спокойное 😌", "Усталое 😴", "Грустное 😔", "Хочу внимания 🥺", "Скучаю 💗", "Хочу поговорить 💬"];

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
      <section className="glass p-5 space-y-3">
        <h2 className="display text-2xl">Сегодня у нас</h2>
        {[me, partner].map((p) => p && (
          <p key={p.id}>{p.name}: {moods.find((x) => x.user_id === p.id)?.mood || "настроение пока не выбрано"}
            <span className="block muted">{moods.find((x) => x.user_id === p.id)?.note}</span></p>
        ))}
        <p className="muted">{last ? `Последний сигнал: ${KINDS[last.kind][2]} ${last.body || KINDS[last.kind][0]}` : "Сигналов ещё не было"}</p>
        <form key={mine?.mood + mine?.note} className="space-y-2" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); save(String(f.get("mood")), String(f.get("note"))); }}>
          <select name="mood" className="field" defaultValue={mine?.mood} aria-label="Настроение">{MOODS.map((m) => <option key={m}>{m}</option>)}</select>
          <input name="note" className="field" maxLength={200} placeholder="Короткая заметка" defaultValue={mine?.note || ""} />
          <button className="btn">Сохранить настроение</button>
        </form>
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
