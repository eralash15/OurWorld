"use client";
import { useEffect, useState, type FormEvent } from "react";
import { motion } from "framer-motion";
import { useWorld } from "../../components/Shell";
import Sheet from "../../components/Sheet";
import { sb, today } from "../../lib/supabase";
import { useLive } from "../../lib/live";
import { ru } from "../../lib/dates";
import "../../components/extra.css";

async function shrink(file: File) {
  const img = new Image(); img.src = URL.createObjectURL(file); await img.decode();
  const k = Math.min(1, 2048 / Math.max(img.width, img.height)), c = document.createElement("canvas");
  c.width = img.width * k; c.height = img.height * k; c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  URL.revokeObjectURL(img.src);
  return new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("Не удалось обработать фото"))), "image/jpeg", 0.88));
}

export default function Memories() {
  const { me, partner, couple } = useWorld();
  const { rows, error, load } = useLive("memories", "day");
  const comments = useLive("memory_comments", "created_at");
  const hearts = useLive("memory_hearts", "memory_id");
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [form, setForm] = useState<any>(null); // {} новое, запись: правка
  const [preview, setPreview] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [view, setView] = useState("new");
  const [full, setFull] = useState<number | null>(null);
  const [menu, setMenu] = useState("");
  const [del, setDel] = useState<any>(null);
  const [more, setMore] = useState("");
  const name = (id: string) => (id === me.id ? me.name : partner?.name);

  useEffect(() => {
    const need = rows.map((r) => r.path).filter((p) => !urls[p]);
    if (need.length) sb.storage.from("memories").createSignedUrls(need, 86400).then(({ data }) => setUrls((u) => ({ ...u, ...Object.fromEntries((data || []).map((d) => [d.path, d.signedUrl])) })));
  }, [rows, urls]);
  useEffect(() => { if (location.hash && rows.length) document.getElementById(location.hash.slice(1))?.scrollIntoView(); }, [rows.length]);
  useEffect(() => { if (!msg) return; const t = setTimeout(() => setMsg(""), 3500); return () => clearTimeout(t); }, [msg]);

  const list = rows.filter((r) => view !== "fav" || r.favorite);
  if (view === "old") list.reverse();
  const shut = () => { setForm(null); setPreview(""); };

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true);
    const f = new FormData(e.currentTarget), file = f.get("photo") as File;
    const data: any = { title: f.get("title"), description: f.get("description"), day: f.get("day"), place: f.get("place") };
    try {
      if (file.size) {
        data.path = `${couple.id}/${crypto.randomUUID()}.jpg`;
        const up = await sb.storage.from("memories").upload(data.path, await shrink(file), { contentType: "image/jpeg" });
        if (up.error) throw up.error;
      }
      const r = form.id ? await sb.from("memories").update(data).eq("id", form.id) : await sb.from("memories").insert({ ...data, favorite: !!f.get("fav") });
      if (r.error) { if (data.path) await sb.storage.from("memories").remove([data.path]); throw r.error; }
      if (form.id && data.path) await sb.storage.from("memories").remove([form.path]);
      shut(); setMsg("Воспоминание сохранено ✓"); load();
    } catch (x) { setMsg("Не сохранилось: " + (x as Error).message); }
    setBusy(false);
  }
  async function remove() {
    const { error } = await sb.from("memories").delete().eq("id", del.id);
    if (error) setMsg(error.message); else await sb.storage.from("memories").remove([del.path]);
    setDel(null); load();
  }

  return (
    <div className="x-page">
      <h1 className="display x-title">Воспоминания</h1>
      <button className="x-glass x-accent" onClick={() => setForm({})}>Добавить фото</button>
      <div className="x-glass x-tabs">{[["new", "Сначала новые"], ["old", "Сначала старые"], ["fav", "Самые любимые"]].map(([v, t]) => <button key={v} aria-pressed={view === v} onClick={() => setView(v)}>{view === v && <motion.i layoutId="tab" />}<span>{t}</span></button>)}</div>
      {error && <p role="alert">{error}</p>}
      {!list.length && <p className="muted text-center">{view === "fav" ? "Закрепите самые дорогие моменты." : "Альбом пока пуст."}</p>}
      {list.map((m, index) => {
        const likes = hearts.rows.filter((h) => h.memory_id === m.id), liked = likes.some((h) => h.user_id === me.id);
        const long = m.description?.length > 160;
        return (
          <motion.article id={m.id} key={m.id} className="x-glass x-memory" initial={{ y: 24 }} whileInView={{ y: 0 }} viewport={{ once: true }}>
            <div className="x-frame">
              {urls[m.path] && <motion.img src={urls[m.path]} alt={m.title} loading="lazy" initial={{ opacity: 0 }} animate={{ opacity: 1 }} onClick={() => setFull(index)} />}
              <button className="x-round x-dots" aria-label="Действия" aria-expanded={menu === m.id} onClick={() => setMenu(menu === m.id ? "" : m.id)}>⋯</button>
              {menu === m.id && (
                <div className="x-menu">
                  <button onClick={async () => { setMenu(""); try { await navigator.clipboard.writeText(`${location.origin}${location.pathname}#${m.id}`); setMsg("Ссылка скопирована"); } catch { setMsg("Не удалось скопировать"); } }}>Скопировать ссылку</button>
                  {m.author_id === me.id && <><button onClick={() => { setMenu(""); setForm(m); }}>Редактировать</button><button onClick={() => { setMenu(""); setDel(m); }}>Удалить</button></>}
                </div>
              )}
            </div>
            <div><h2 className="display text-2xl break-words">{m.title}</h2><p className="muted text-sm">{ru(m.day)} · Добавил(а): {name(m.author_id)}{m.place && ` · ${m.place}`}</p></div>
            {m.description && <div><p className={`whitespace-pre-wrap break-words ${long && more !== m.id ? "line-clamp-3" : ""}`}>{m.description}</p>{long && <button className="underline text-sm" onClick={() => setMore(more === m.id ? "" : m.id)}>{more === m.id ? "Свернуть" : "Читать полностью"}</button>}</div>}
            <div className="flex flex-wrap gap-3">
              <button className="x-pill" aria-pressed={liked} onClick={async () => { await (liked ? sb.from("memory_hearts").delete().eq("memory_id", m.id).eq("user_id", me.id) : sb.from("memory_hearts").insert({ memory_id: m.id })); hearts.load(); }}><motion.span key={String(liked)} initial={{ scale: 1.6 }} animate={{ scale: 1 }}>{liked ? "❤️" : "🤍"}</motion.span> {likes.length}</button>
              <button className="x-pill" aria-pressed={m.favorite} onClick={async () => { const { error } = await sb.from("memories").update({ favorite: !m.favorite }).eq("id", m.id); setMsg(error ? error.message : m.favorite ? "Убрано из любимых" : "Добавлено в любимые ✓"); load(); }}>📌 {m.favorite ? "В любимых" : "В любимые"}</button>
            </div>
            {comments.rows.filter((c) => c.memory_id === m.id).reverse().map((c) => (
              <div key={c.id} className="flex justify-between gap-2 text-sm"><p className="min-w-0 break-words"><b>{name(c.author_id)}</b> {c.body}<span className="block muted text-xs">{ru(c.created_at.slice(0, 10))}</span></p>
                {c.author_id === me.id && <button className="shrink-0 muted" aria-label="Удалить комментарий" onClick={async () => { if (!confirmId(c.id)) return; await sb.from("memory_comments").delete().eq("id", c.id); comments.load(); }}>✕</button>}</div>
            ))}
            <form className="flex gap-2" onSubmit={async (e) => { e.preventDefault(); const f = e.currentTarget; const { error } = await sb.from("memory_comments").insert({ memory_id: m.id, body: new FormData(f).get("c") }); if (error) setMsg(error.message); else { f.reset(); comments.load(); } }}>
              <input name="c" className="field x-comment min-w-0" required maxLength={300} placeholder="Оставить тёплые слова…" /><button className="x-round" aria-label="Отправить">➤</button>
            </form>
          </motion.article>
        );
      })}
      {form && (
        <Sheet title={form.id ? "Редактировать" : "Новое воспоминание"} close={shut}>
          <form className="space-y-4" onSubmit={submit}>
            <input name="photo" type="file" accept="image/*" required={!form.id} className="x-file" onChange={(e) => setPreview(e.target.files?.[0] ? URL.createObjectURL(e.target.files[0]) : "")} />
            {(preview || urls[form.path]) && <img src={preview || urls[form.path]} alt="Предпросмотр" className="x-preview" />}
            <input name="title" className="field" required maxLength={80} placeholder="Название воспоминания" defaultValue={form.title} />
            <textarea name="description" className="field x-area" rows={3} maxLength={1000} placeholder="Описание" defaultValue={form.description} />
            <label className="lab">Дата<input name="day" type="date" className="field" required defaultValue={form.day || today()} /></label>
            <input name="place" className="field" maxLength={80} placeholder="Место" defaultValue={form.place} />
            {!form.id && <label className="flex gap-3 items-center"><input type="checkbox" name="fav" className="w-5 h-5" />Любимое воспоминание</label>}
            <button className="x-glass x-accent w-full" disabled={busy}>{busy ? "Сохраняем…" : "Сохранить воспоминание"}</button>
            <button type="button" className="x-pill w-full" onClick={shut}>Отмена</button>
            {msg && <p role="alert">{msg}</p>}
          </form>
        </Sheet>
      )}
      {del && <Sheet title="Удалить это воспоминание?" close={() => setDel(null)}><p>Фотография и связанные с ней данные будут удалены.</p><div className="flex gap-3"><button className="x-pill flex-1" onClick={() => setDel(null)}>Отмена</button><button className="x-glass x-accent flex-1" onClick={remove}>Удалить</button></div></Sheet>}
      {full !== null && list[full] && (
        <Sheet title={list[full].title} close={() => setFull(null)}>
          <img src={urls[list[full].path]} alt={list[full].title} className="x-big" />
          <div className="flex justify-between"><button className="x-round" disabled={full === 0} onClick={() => setFull(full - 1)} aria-label="Предыдущее">‹</button><button className="x-round" disabled={full === list.length - 1} onClick={() => setFull(full + 1)} aria-label="Следующее">›</button></div>
        </Sheet>
      )}
      {msg && !form && <p role="status" className="x-toast">{msg}</p>}
    </div>
  );
}
const confirmId = (() => { let last = ""; return (id: string) => { const ok = last === id; last = id; if (!ok) alert("Нажмите ✕ ещё раз, чтобы удалить комментарий"); return ok; }; })();
