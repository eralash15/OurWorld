"use client";
import { useCallback, useEffect, useState, type CSSProperties } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, History, X } from "lucide-react";
import { useWorld } from "../../components/Shell";
import { sb, today } from "../../lib/supabase";
import { LEVELS, MOODS, color, split } from "../../lib/mood";
import "./mood.css";

const tint = (m?: string) => ({ "--c": color(m) }) as CSSProperties;
const REACT: [string, string, string?][] = [["Сердечко", "love"], ["Поддержать", "reply", "Я рядом и поддерживаю тебя"], ["Обнять", "hug"], ["Приятное", "sweet", "Мне очень повезло с тобой"]];
const date = (d: string) => new Date(d + "T00:00").toLocaleDateString("ru-RU", { day: "numeric", month: "long" });

function MoodFace({ mood, size = 40 }: { mood?: string; size?: number }) {
  const name = split(mood)[0];
  const love = name === "Влюблённое";
  const calm = name === "Спокойное" || name === "Уставшее";
  const joy = name === "Радостное" || name === "Счастливое";
  const anxious = name === "Тревожное" || name === "Одинокое";
  const angry = name === "Раздражённое";
  const attention = name === "Хочу внимания";
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 64 64" fill="none"
      xmlns="http://www.w3.org/2000/svg" className="mood-face">
      <circle cx="32" cy="32" r="26" stroke="currentColor" strokeWidth="3.2" />
      {love ? <>
        <path d="M17 25c0-4 6-6 9-1 3-5 9-3 9 1 0 5-9 10-9 10s-9-5-9-10Z" fill="currentColor" />
        <path d="M39 25c0-4 6-6 9-1 3-5 9-3 9 1 0 5-9 10-9 10s-9-5-9-10Z" fill="currentColor" />
      </> : calm ? <>
        <path d="M17 27q5 6 10 0M37 27q5 6 10 0" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      </> : angry ? <>
        <path d="m17 22 10 4M47 22l-10 4" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
        <circle cx="23" cy="31" r="2" fill="currentColor"/><circle cx="41" cy="31" r="2" fill="currentColor"/>
      </> : anxious ? <>
        <ellipse cx="22" cy="27" rx="4" ry="5" fill="currentColor"/>
        <ellipse cx="42" cy="27" rx="4" ry="5" fill="currentColor"/>
      </> : <>
        <circle cx="22" cy="27" r="2.8" fill="currentColor"/>
        <circle cx="42" cy="27" r="2.8" fill="currentColor"/>
      </>}
      {attention ? <>
        <path d="M25 47c-7-5-10-9-10-13 0-5 7-7 11-2 4-5 11-3 11 2 0 4-5 9-12 13Z" stroke="currentColor" strokeWidth="2.8" strokeLinejoin="round"/>
      </> : joy ? <>
        <path d="M20 39q12 18 24 0" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round"/>
      </> : name === "Грустное" || anxious ? <>
        <path d="M20 47q12-14 24 0" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round"/>
      </> : angry ? <>
        <path d="M24 45q8-5 16 0" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round"/>
      </> : calm ? <>
        <path d="M23 43q9 7 18 0" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round"/>
      </> : <>
        <path d="M21 41q11 12 22 0" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round"/>
      </>}
      {name === "Уставшее" && <path d="M49 10h8m-4-4v8" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>}
    </svg>
  );
}

export default function MoodPage() {
  const { me, partner } = useWorld();
  const [rows, setRows] = useState<any[] | null>(null);
  const [notes, setNotes] = useState<any[]>([]);
  const [error, setError] = useState("");
  const [pick, setPick] = useState<string | null>(null);
  const [level, setLevel] = useState(3);
  const [note, setNote] = useState("");
  const [shared, setShared] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState("");
  const [open, setOpen] = useState(false);
  const [history, setHistory] = useState(false);
  const [range, setRange] = useState(7);
  const [filter, setFilter] = useState("");
  const day = today(), draft = `draft:${me.id}:${day}`;

  const load = useCallback(async () => {
    const [a, b] = await Promise.all([
      sb.from("mood_entries").select().order("day", { ascending: false }).limit(1000),
      sb.from("mood_notes").select().order("day", { ascending: false }).limit(1000),
    ]);
    const e = a.error || b.error;
    setError(e ? "Не удалось загрузить: " + e.message : "");
    if (!e) { setRows(a.data); setNotes(b.data!); }
  }, []);
  useEffect(() => {
    load();
    const ch = sb.channel("mood").on("postgres_changes", { event: "*", schema: "public", table: "mood_entries" }, load).subscribe();
    return () => { sb.removeChannel(ch); };
  }, [load]);
  useEffect(() => { if (done) { const t = setTimeout(() => setDone(""), 2200); return () => clearTimeout(t); } }, [done]);

  const get = (id?: string, d = day) => rows?.find((r) => r.user_id === id && r.day === d);
  const noteOf = (id?: string, d = day) => notes.find((n) => n.user_id === id && n.day === d);
  const mine = get(me.id), theirs = get(partner?.id);

  function choose(m: string) {
    let d: any = null;
    try { d = JSON.parse(localStorage.getItem(draft) || "null"); } catch {}
    setPick(m); setLevel(mine?.intensity || 3); setNote(d?.note ?? noteOf(me.id)?.note ?? ""); setShared(d?.shared ?? noteOf(me.id)?.shared ?? false);
    navigator.vibrate?.(15);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function back() {
    setPick(null);
    // после перехода показываем сетку эмоций
    setTimeout(() => document.querySelector(".picks")?.scrollIntoView({ behavior: "smooth", block: "center" }), 450);
  }
  function keep(n: string, s: boolean) {
    setNote(n); setShared(s);
    try { localStorage.setItem(draft, JSON.stringify({ note: n, shared: s })); } catch {}
  }
  async function save() {
    setBusy(true);
    const { error } = await sb.rpc("save_mood", { p_day: day, p_mood: pick, p_intensity: level, p_note: note.trim(), p_shared: shared });
    setBusy(false);
    if (error) return setError("Не сохранилось: " + error.message);
    try { localStorage.removeItem(draft); } catch {}
    setPick(null); setDone("Твоё настроение сохранено"); load();
  }
  async function react(kind: string, body?: string) {
    setBusy(true);
    const { error } = await sb.from("love_signals").insert({ kind, body });
    setBusy(false);
    if (error) setError("Не отправилось: " + error.message); else { setOpen(false); setDone("Отправлено"); }
  }

  const since = new Date(Date.now() - (range - 1) * 864e5).toLocaleDateString("sv-SE");
  const period = (rows || []).filter((r) => !range || r.day >= since);
  const shown = period.filter((r) => !filter || split(r.mood)[0] === filter);

  const face = (p: typeof partner) => {
    if (!p) return <div className="person-card calm"><div className="person-icon"><MoodFace size={34} /></div><div className="person-info"><b>—</b><p>Ожидаем второго участника</p></div></div>;
    const e = get(p.id);
    return (
      <div key={p.id} className="person-card calm" style={tint(e?.mood)}>
        <div className="person-icon"><MoodFace mood={e?.mood} size={36} /></div>
        <div className="person-info">
          <strong>{p.name[0]}</strong>
          <b>{p.name}</b>
          {e && <p className="sub">{new Date(e.updated_at).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" })}</p>}
          {!e && <p className="sub">Пока без отметки</p>}
        </div>
      </div>
    );
  };

  return (
    <div className="mood space-y-4">
      <header className="flex items-start gap-3">
        <div className="flex-1"><h1 className="display text-3xl">{history ? "История" : "Как ты сегодня?"}</h1><p className="sub">{history ? "Ваш общий дневник" : "Расскажи, что у тебя на душе"}</p><p className="sub">{date(day)}{busy && ", сохраняем…"}</p></div>
        <button className="round" aria-label={history ? "Закрыть историю" : "История"} onClick={() => setHistory(!history)}>{history ? <X /> : <History />}</button>
      </header>
      {error && <div role="alert" className="calm">{error}<button className="chip" onClick={load}>Повторить</button></div>}
      {!rows ? !error && <div className="calm sub">Загружаем…</div> : (
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={history ? "h" : pick ? "d" : "m"} className="space-y-4" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.2 }}>
        {history ? <>
          <div className="chips">{([[7, "7 дней"], [30, "30 дней"], [0, "Всё время"]] as const).map(([v, t]) => <button key={v} className="chip" aria-pressed={range === v} onClick={() => setRange(v)}>{t}</button>)}</div>
          <div className="calm">
            {MOODS.map(([m, c]) => { const [w, i] = split(m), n = period.filter((r) => split(r.mood)[0] === w).length; return n > 0 && (
              <button key={w} className="bar" aria-pressed={filter === w} onClick={() => setFilter(filter === w ? "" : w)}>
                <span className="history-mood"><MoodFace mood={m} size={22} />{w}</span><motion.i style={{ background: c }} initial={{ width: 0 }} animate={{ width: `${(n / period.length) * 50}%` }} /><span>{n}</span>
              </button>); })}
            <p className="sub">{period.length ? "Нажми на эмоцию, чтобы отфильтровать" : "За этот период записей нет"}</p>
          </div>
          {shown.map((r) => { const p = r.user_id === me.id ? me : partner, [w] = split(r.mood), n = noteOf(r.user_id, r.day); return (
            <div key={r.id} className="line" style={tint(r.mood)}><b className="history-mood"><MoodFace mood={r.mood} size={24} />{w}</b><p className="sub">{p?.name}, {date(r.day)}, {LEVELS[r.intensity - 1].toLowerCase()}</p>{n?.note && <p className="break-words">{n.note}</p>}</div>); })}
        </> : pick ? <>
          <div className="calm picked" style={tint(pick)}><motion.button type="button" whileTap={{ scale: 0.9 }} className="round back" aria-label="Назад к выбору настроения" onClick={back}><ArrowLeft size={18} /></motion.button><div className="picked-icon"><MoodFace mood={pick} size={58} /></div><b>{split(pick)[0]}</b></div>
          <label className="block" style={tint(pick)}>Насколько сильно ты это чувствуешь?<input type="range" min={1} max={5} value={level} onChange={(e) => setLevel(+e.target.value)} className="slider" aria-valuetext={LEVELS[level - 1]} /><span className="sub">{level}: {LEVELS[level - 1]}</span></label>
          <label className="block">Хочешь что-нибудь рассказать?<textarea className="area" rows={4} maxLength={500} value={note} onChange={(e) => keep(e.target.value, shared)} placeholder="Можешь написать, что у тебя на душе…" /></label>
          <div className="flex justify-between sub"><span>{note.length}/500</span>{note && <button onClick={() => keep("", shared)}>Очистить заметку</button>}</div>
          <div className="chips">{[false, true].map((v) => <button key={String(v)} className="chip" aria-pressed={shared === v} onClick={() => keep(note, v)}>{v ? "Поделиться с партнёром" : "Только для себя"}</button>)}</div>
          <motion.button whileTap={{ scale: 0.95 }} className="save" disabled={busy} onClick={save}>{busy ? "Сохраняем…" : "Сохранить настроение"}</motion.button>
        </> : <>
          <div className="grid grid-cols-2">{face(me)}{face(partner)}</div>
          {mine && theirs && <p className="today"><i style={tint(mine.mood)} />{split(mine.mood)[0] === split(theirs.mood)[0] ? "Сегодня мы на одной волне" : "Сегодня мы чувствуем по-разному, но всё равно рядом ♡"}<i style={tint(theirs.mood)} /></p>}
          {partner && theirs && (
            <motion.div layout className="calm" style={tint(theirs.mood)}>
              <h2 className="display text-xl">Как сегодня {partner.name}?</h2>
              <div className="partner-mood-icon"><MoodFace mood={theirs.mood} size={48} /></div><b>{split(theirs.mood)[0]}</b><p className="sub">{LEVELS[theirs.intensity - 1]}</p>
              {noteOf(partner.id)?.note && <p className="break-words">«{noteOf(partner.id).note}»</p>}
              <button className="chip" aria-expanded={open} onClick={() => setOpen(!open)}>Ответить на настроение</button>
              {open && <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} className="space-y-4">
                <div className="chips">{REACT.map(([t, k, b]) => <button key={t} className="chip react-chip" disabled={busy} onClick={() => react(k, b)}><span aria-hidden="true">{k === "love" ? "♡" : k === "reply" ? "＋" : k === "hug" ? "⌒" : "✧"}</span>{t}</button>)}</div>
                <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); react("reply", String(new FormData(e.currentTarget).get("t"))); }}><input name="t" required maxLength={200} className="field min-w-0" placeholder="Написать сообщение" /><button className="round" disabled={busy} aria-label="Отправить">➤</button></form>
              </motion.div>}
            </motion.div>
          )}
          <h2 className="display text-xl">Что ты сейчас чувствуешь?</h2>
          <div className="picks">{MOODS.map(([m, c, text, anim], n) => { const [w, i] = split(m), on = split(mine?.mood)[0] === w; return (
            <motion.button key={m} className="mc" aria-pressed={on} style={{ "--c": c } as CSSProperties} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: n * 0.035 }} whileTap={{ scale: 0.94 }} whileHover={{ y: -3 }} onClick={() => choose(m)}>
              <motion.span className="mood-icon" animate={(on ? anim : {}) as any} transition={{ duration: 0.8 }}><MoodFace mood={m} size={42} /></motion.span><b>{w}</b><span className="sub">{text}</span>
            </motion.button>); })}</div>
        </>}
        </motion.div>
      </AnimatePresence>)}
      <AnimatePresence>{done && <motion.div role="status" className="done" initial={{ y: -120 }} animate={{ y: 0 }} exit={{ y: -140 }}><motion.span className="done-heart" initial={{ scale: 0 }} animate={{ scale: [0, 1.6, 1] }}>♡</motion.span>{done}</motion.div>}</AnimatePresence>
    </div>
  );
}
