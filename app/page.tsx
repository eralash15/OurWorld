"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { Clock, HeartPulse, Moon, Settings, Sunrise } from "lucide-react";
import { useWorld } from "../components/Shell";
import { sb } from "../lib/supabase";
import { plural, ru, until, useExtras, utc } from "../lib/dates";
import Bell from "../components/Bell";
import { at, useLetters } from "../lib/letters";
import "../components/home.css";

const PHRASES = ["Из всех случайностей эта была самой приятной", "Рядом с тобой время идёт иначе", "Наша история всё ещё пишется", "Маленькие дни складываются в большое"];
const up = { initial: { opacity: 0, y: 14 }, animate: { opacity: 1, y: 0 } };

export default function HomePage() {
  const { couple, me } = useWorld();
  const { list: letters } = useLetters("home-letters");
  const mail = (letters || []).filter((l) => l.sender_id !== me.id && !l.opened_at);
  const ready = mail.filter((l) => Date.parse(l.open_at) <= Date.now());
  const sealed = mail.filter((l) => Date.parse(l.open_at) > Date.now()).sort((a, b) => Date.parse(a.open_at) - Date.parse(b.open_at))[0];
  const { start_date, timezone = "Europe/Moscow", heart_rate = 70 } = couple as any;
  const { events, phrases } = useExtras("home-extras");
  const [time, setTime] = useState<{ skew: number; start: number } | null>(null);
  const [now, setNow] = useState(Date.now());
  const [error, setError] = useState("");

  useEffect(() => {
    const sync = async () => {
      const { data, error } = await sb.rpc("home_time");
      setError(error?.message || "");
      if (data) { setTime({ skew: Date.parse(data.now) - Date.now(), start: Date.parse(data.start) }); setNow(Date.now()); }
    };
    sync();
    const t = setInterval(() => setNow(Date.now()), 15000); // часы идут локально, без запросов к базе
    window.addEventListener("focus", sync);
    return () => { clearInterval(t); window.removeEventListener("focus", sync); };
  }, [start_date, timezone]);

  const server = now + (time?.skew || 0);
  const today = new Date(server).toLocaleDateString("sv-SE", { timeZone: timezone });
  const days = start_date ? Math.max(0, Math.round((utc(today) - utc(start_date)) / 864e5)) : 0;
  const hours = time ? Math.max(0, Math.floor((server - time.start) / 36e5)) : 0;
  const all = [...PHRASES, ...phrases.map((p) => p.text)];
  const next = start_date && [
    { label: "До нашей годовщины", name: "наша годовщина", left: until(start_date, today) || (days ? 0 : 365) },
    ...events.map((e) => ({ label: `До даты «${e.title}»`, name: e.title, left: until(e.day, today) })),
  ].sort((a, b) => a.left - b.left)[0];
  const stats = [
    [HeartPulse, "Ударов сердца", days * 1440 * heart_rate, "примерно, расчёт"],
    [Sunrise, "Утр встретили", days, "утр нашей истории"],
    [Moon, "Ночей нашей истории", days, plural(days, "ночь", "ночи", "ночей")],
    [Clock, "Часов нашей истории", hours, plural(hours, "час", "часа", "часов")],
  ] as const;

  return (
    <div className="home">
      <header><span>OUR LITTLE WORLD</span><div className="flex gap-2"><Bell /><Link href="/settings" className="h-gear" aria-label="Настройки"><Settings size={20} /></Link></div></header>
      {error && <p role="alert" className="h-card">Не удалось получить время: {error}</p>}
      {!start_date ? <p className="h-card">Укажите дату начала отношений в <Link href="/settings" className="underline">настройках</Link>.</p> : <>
        <motion.section {...up} className="h-hero">
          <p className="h-cap">Наша история началась</p>
          <p>{ru(start_date)}</p>
          <div className="h-num display" style={{ fontSize: `min(${Math.floor(120 / Math.max(3, String(days).length))}vw, ${Math.floor(30 / Math.max(3, String(days).length))}rem)` }} aria-label={String(days)}>
            {String(days).split("").map((c, i, a) => (
              <span key={a.length - i} aria-hidden>
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.b key={c} initial={{ y: "70%", opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: "-70%", opacity: 0 }}>{c}</motion.b>
                </AnimatePresence>
              </span>
            ))}
          </div>
          <p className="h-cap">{plural(days, "день", "дня", "дней")} вместе</p>
          <p className="h-dim">И каждый день немного особенный</p>
        </motion.section>
        <Link href="/letters" className="h-card">
          <span className="h-cap">Письма</span>
          <strong>{ready.length ? "Тебя ждёт письмо" : sealed ? "Запечатанное письмо" : "Написать письмо"}</strong>
          {sealed && !ready.length && <span className="h-dim">откроется {at(sealed.open_at)}</span>}
        </Link>
        <h2 className="h-cap">Пока шло время</h2>
        <div className="h-grid">
          {stats.map(([Icon, title, value, note], i) => (
            <motion.div key={title} {...up} transition={{ delay: 0.15 + i * 0.08 }} className="h-card">
              <Icon size={22} strokeWidth={1.6} /><p className="h-dim">{title}</p><strong>{value.toLocaleString("ru-RU")}</strong><p className="h-dim">{note}</p>
            </motion.div>
          ))}
        </div>
        <p className="h-dim">Удары сердца посчитаны при {heart_rate} ударах в минуту. Это не измерение.</p>
        <p className="h-phrase">{all[Math.floor(utc(today) / 864e5) % all.length]}</p>
        {next && (
          <motion.div {...up} transition={{ delay: 0.5 }} className="h-card">
            <p className="h-cap">Следующая глава</p>
            {next.left > 1 && <p>{next.label}</p>}
            <strong>{next.left === 0 ? `Сегодня ${next.name}` : next.left === 1 ? "Уже завтра" : `${next.left} ${plural(next.left, "день", "дня", "дней")}`}</strong>
            {next.left === 1 && <p className="h-dim">{next.name}</p>}
          </motion.div>
        )}
      </>}
    </div>
  );
}
