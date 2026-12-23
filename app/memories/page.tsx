"use client";
import { useEffect, useState, type FormEvent } from "react";
import { motion } from "framer-motion";
import { useWorld } from "../../components/Shell";
import Del from "../../components/Del";
import { sb, today } from "../../lib/supabase";
import { useLive } from "../../lib/live";
import { ru } from "../../lib/dates";
import "../../components/extra.css";

async function shrink(file: File) {
  const img = new Image(); img.src = URL.createObjectURL(file); await img.decode();
  const k = Math.min(1, 1600 / Math.max(img.width, img.height)), c = document.createElement("canvas");
  c.width = img.width * k; c.height = img.height * k; c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  URL.revokeObjectURL(img.src);
  return new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("Не удалось обработать фото"))), "image/jpeg", 0.82));
}

export default function Memories() {
  const { me, partner, couple } = useWorld();
  const { rows, error, load } = useLive("memories", "day");
  const comments = useLive("memory_comments", "created_at");
  const hearts = useLive("memory_hearts", "memory_id");
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [add, setAdd] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [view, setView] = useState("new");
  const [full, setFull] = useState("");
  const name = (id: string) => (id === me.id ? me.name : partner?.name);
  useEffect(() => {
    if (rows.length) sb.storage.from("memories").createSignedUrls(rows.map((r) => r.path), 3600).then(({ data }) => setUrls(Object.fromEntries((data || []).map((d) => [d.path, d.signedUrl]))));
  }, [rows]);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setMsg("");
    const f = new FormData(e.currentTarget), path = `${couple.id}/${crypto.randomUUID()}.jpg`;
    try {
      const up = await sb.storage.from("memories").upload(path, await shrink(f.get("photo") as File), { contentType: "image/jpeg" });
      if (up.error) throw up.error;
      const { error } = await sb.from("memories").insert({ path, title: f.get("title"), description: f.get("description"), day: f.get("day"), place: f.get("place") });
      if (error) { await sb.storage.from("memories").remove([path]); throw error; }
      setAdd(false); load();
    } catch (x) { setMsg("Не сохранилось: " + (x as Error).message); }
    setBusy(false);
  }
  const list = rows.filter((r) => view !== "fav" || r.favorite);
  if (view === "old") list.reverse();

  return (
    <div className="space-y-4">
      <h1 className="display text-3xl">Воспоминания</h1>
      <button className="btn" onClick={() => setAdd(!add)}>{add ? "Отменить" : "Добавить фото"}</button>
      {add && (
        <form className="glass space-y-4" onSubmit={submit}>
          <input name="photo" type="file" accept="image/*" required className="x-file" />
          <input name="title" className="field" required maxLength={80} placeholder="Название" />
          <textarea name="description" className="field x-area" rows={3} maxLength={1000} placeholder="Описание" />
          <label className="lab">Дата<input name="day" type="date" className="field" required defaultValue={today()} /></label>
          <input name="place" className="field" maxLength={80} placeholder="Место" />
          <button className="btn" disabled={busy}>{busy ? "Загружаем…" : "Сохранить"}</button>
        </form>
      )}
      <div className="x-chips">{[["new", "Сначала новые"], ["old", "Сначала старые"], ["fav", "Самые любимые"]].map(([v, t]) => <button key={v} className="seg" aria-pressed={view === v} onClick={() => setView(v)}>{t}</button>)}</div>
      <p role="alert">{msg || error}</p>
      {!list.length && <p className="muted text-center">{view === "fav" ? "Закрепите самые дорогие моменты." : "Альбом пока пуст."}</p>}
      {list.map((m) => {
        const likes = hearts.rows.filter((h) => h.memory_id === m.id), liked = likes.some((h) => h.user_id === me.id);
        return (
          <motion.article key={m.id} className="glass space-y-4" initial={{ scale: 0.94 }} whileInView={{ scale: 1 }} viewport={{ once: true }}>
            {urls[m.path] && <img src={urls[m.path]} alt={m.title} loading="lazy" className="x-photo" onClick={() => setFull(urls[m.path])} />}
            <div><h2 className="display text-xl break-words">{m.title}</h2><p className="muted text-sm">{ru(m.day)}{m.place && `, ${m.place}`}. Добавил(а): {name(m.author_id)}</p></div>
            {m.description && <p className="whitespace-pre-wrap break-words">{m.description}</p>}
            <div className="x-chips">
              <button className="seg" aria-pressed={liked} onClick={async () => { await (liked ? sb.from("memory_hearts").delete().eq("memory_id", m.id).eq("user_id", me.id) : sb.from("memory_hearts").insert({ memory_id: m.id })); hearts.load(); }}>{liked ? "❤️" : "🤍"} {likes.length}</button>
              <button className="seg" aria-pressed={m.favorite} onClick={async () => { await sb.from("memories").update({ favorite: !m.favorite }).eq("id", m.id); load(); }}>{m.favorite ? "📌 В любимых" : "📌 В любимые"}</button>
            </div>
            {comments.rows.filter((c) => c.memory_id === m.id).reverse().map((c) => (
              <div key={c.id} className="flex justify-between gap-2"><p className="min-w-0 break-words"><b>{name(c.author_id)}:</b> {c.body}</p>{c.author_id === me.id && <Del run={async () => { await sb.from("memory_comments").delete().eq("id", c.id); comments.load(); }} />}</div>
            ))}
            <form className="flex gap-2" onSubmit={async (e) => { e.preventDefault(); const f = e.currentTarget; const { error } = await sb.from("memory_comments").insert({ memory_id: m.id, body: new FormData(f).get("c") }); if (error) setMsg(error.message); else { f.reset(); comments.load(); } }}>
              <input name="c" className="field min-w-0" required maxLength={300} placeholder="Комментарий" /><button className="btn" aria-label="Отправить">➤</button>
            </form>
            {m.author_id === me.id && <Del run={async () => { const { error } = await sb.from("memories").delete().eq("id", m.id); if (!error) await sb.storage.from("memories").remove([m.path]); load(); }} />}
          </motion.article>
        );
      })}
      {full && <button className="x-full" onClick={() => setFull("")} aria-label="Закрыть фото"><img src={full} alt="" /></button>}
    </div>
  );
}
