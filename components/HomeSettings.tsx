"use client";
import { useState, type FormEvent } from "react";
import { useWorld } from "./Shell";
import { sb } from "../lib/supabase";
import { ru, useExtras } from "../lib/dates";

const ZONES = [["Europe/Kaliningrad", "Калининград"], ["Europe/Moscow", "Москва"], ["Europe/Samara", "Самара"], ["Asia/Yekaterinburg", "Екатеринбург"], ["Asia/Omsk", "Омск"], ["Asia/Krasnoyarsk", "Красноярск"], ["Asia/Irkutsk", "Иркутск"], ["Asia/Yakutsk", "Якутск"], ["Asia/Vladivostok", "Владивосток"], ["Asia/Kamchatka", "Камчатка"], ["Europe/Minsk", "Минск"], ["Europe/Kyiv", "Киев"], ["Asia/Almaty", "Алматы"]];

export default function HomeSettings() {
  const { couple, reload } = useWorld();
  const c = couple as any;
  const { events, phrases, load } = useExtras("settings-extras");
  const [msg, setMsg] = useState("");
  const [ask, setAsk] = useState("");
  const run = async (q: PromiseLike<{ error: { message: string } | null }>) => { const { error } = await q; setMsg(error ? error.message : "Сохранено ✓"); load(); reload(); return !error; };
  const submit = (fn: (f: Record<string, string>) => PromiseLike<{ error: { message: string } | null }>, reset = true) => async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); const form = e.currentTarget;
    if ((await run(fn(Object.fromEntries(new FormData(form)) as Record<string, string>))) && reset) form.reset();
  };
  const item = (table: string, id: string, label: string) => (
    <p key={id} className="flex items-center justify-between gap-2"><span className="min-w-0 break-words">{label}</span>
      <button type="button" className="underline shrink-0" onClick={() => (ask === id ? run(sb.from(table).delete().eq("id", id)) : setAsk(id))}>{ask === id ? "Точно удалить?" : "Удалить"}</button></p>
  );
  return (
    <section className="glass space-y-4">
      <h2 className="display text-xl">Главный экран</h2>
      <form key={c.timezone + c.heart_rate} className="space-y-4" onSubmit={submit((f) => sb.from("couples").update({ timezone: f.zone, heart_rate: Number(f.rate) }).eq("id", c.id), false)}>
        <label className="lab">Часовой пояс пары<select name="zone" className="field" defaultValue={c.timezone}>{ZONES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>
        <label className="lab">Средний пульс для расчёта<input name="rate" type="number" min={40} max={140} required className="field" defaultValue={c.heart_rate} /></label>
        <button className="btn">Сохранить</button>
      </form>
      <h3 className="font-bold">Важные даты</h3>
      {events.map((e) => item("couple_events", e.id, `${e.title}, ${ru(e.day)}`))}
      <form className="space-y-4" onSubmit={submit((f) => sb.from("couple_events").insert({ title: f.title.trim(), day: f.day }))}>
        <input name="title" className="field" required maxLength={60} placeholder="Например, первая встреча" />
        <label className="lab">Дата<input name="day" type="date" className="field" required /></label>
        <button className="btn">Добавить дату</button>
      </form>
      <h3 className="font-bold">Ваши фразы</h3>
      {phrases.map((p) => item("couple_phrases", p.id, p.text))}
      <form className="space-y-4" onSubmit={submit((f) => sb.from("couple_phrases").insert({ text: f.text.trim() }))}>
        <input name="text" className="field" required maxLength={120} placeholder="Короткая фраза для главной" />
        <button className="btn">Добавить фразу</button>
      </form>
      {msg && <p role="status">{msg}</p>}
    </section>
  );
}
