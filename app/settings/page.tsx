"use client";
import { useState } from "react";
import { useWorld } from "../../components/Shell";
import { sb, today } from "../../lib/supabase";

export default function SettingsPage() {
  const { me, partner, couple, reload } = useWorld();
  const [msg, setMsg] = useState("");
  const theme = () => {
    const t = document.documentElement.dataset.theme === "light" ? "dark" : "light";
    document.documentElement.dataset.theme = t;
    try { localStorage.setItem("theme", t); } catch {}
  };
  return (
    <div className="space-y-4">
      <h1 className="display text-3xl">Настройки</h1>
      <form className="glass p-5 space-y-3" onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const a = await sb.from("profiles").update({ name: String(f.get("name")).trim() }).eq("id", me.id);
        const b = await sb.from("couples").update({ start_date: f.get("date") || null }).eq("id", couple.id);
        setMsg(a.error?.message || b.error?.message || "Сохранено");
        reload();
      }}>
        <label className="block">Ваше имя<input name="name" className="field" defaultValue={me.name} required maxLength={40} /></label>
        <label className="block">Начало отношений<input name="date" type="date" className="field" defaultValue={couple.start_date || ""} min="1950-01-01" max={today()} /></label>
        <button className="btn">Сохранить</button>
        <p role="status">{msg}</p>
      </form>
      {!partner && <div className="glass p-5">Код приглашения для второго человека:<p className="display text-3xl select-all">{couple.invite_code}</p></div>}
      <button className="btn w-full" onClick={theme}>Сменить тему</button>
      <button className="glass w-full p-3" onClick={() => sb.auth.signOut()}>Выйти из аккаунта</button>
    </div>
  );
}
