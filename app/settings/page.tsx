"use client";
import { useEffect, useState } from "react";
import { useWorld } from "../../components/Shell";
import { sb, today } from "../../lib/supabase";
import HomeSettings from "../../components/HomeSettings";
import { Look, PALETTES, applyLook, loadLook } from "../../lib/look";

export default function SettingsPage() {
  const { me, partner, couple, reload } = useWorld();
  const [msg, setMsg] = useState("");
  const [look, setLook] = useState<Look | null>(null);
  useEffect(() => setLook(loadLook()), []);
  const set = (p: Partial<Look>) => { const l = { ...look!, ...p }; setLook(l); applyLook(l); };
  const seg = (on: boolean) => `seg ${on ? "on" : ""}`;
  return (
    <div className="space-y-4">
      <h1 className="display text-3xl">Настройки</h1>
      <form className="glass space-y-4" onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const a = await sb.from("profiles").update({ name: String(f.get("name")).trim() }).eq("id", me.id);
        const b = await sb.from("couples").update({ start_date: f.get("date") || null }).eq("id", couple.id);
        setMsg(a.error?.message || b.error?.message || "Сохранено ✓"); reload();
      }}>
        <h2 className="display text-xl">Мы</h2>
        <label className="lab">Ваше имя<input name="name" className="field" defaultValue={me.name} required maxLength={40} /></label>
        <label className="lab">Начало отношений<input name="date" type="date" className="field" defaultValue={couple.start_date || ""} min="1950-01-01" max={today()} /></label>
        <button className="btn">Сохранить</button>
        {msg && <p role="status" className="text-center">{msg}</p>}
      </form>
      <HomeSettings />
      {look && (
        <section className="glass space-y-4">
          <h2 className="display text-xl">Liquid Glass</h2>
          <div className="segs">{(["dark", "light"] as const).map((t) => <button key={t} className={seg(look.theme === t)} onClick={() => set({ theme: t })}>{t === "dark" ? "Тёмная" : "Светлая"}</button>)}</div>
          <div className="segs">{PALETTES.map((p, i) => <button key={p[0]} className={seg(look.palette === i)} onClick={() => set({ palette: i })}><i style={{ background: `linear-gradient(135deg,${p[1]},${p[2]})` }} />{p[0]}</button>)}</div>
          <label className="lab">Размытие<input type="range" min={0} max={40} value={look.blur} onChange={(e) => set({ blur: +e.target.value })} /></label>
          <label className="lab">Плотность стекла<input type="range" min={2} max={25} value={look.alpha} onChange={(e) => set({ alpha: +e.target.value })} /></label>
          <button className={seg(look.motion)} onClick={() => set({ motion: !look.motion })}>Живой фон: {look.motion ? "включён" : "выключен"}</button>
          <p className="muted text-sm">Оформление сохраняется на этом устройстве.</p>
        </section>
      )}
      {!partner && <div className="glass">Код приглашения:<p className="display text-2xl select-all break-all">{couple.invite_code}</p></div>}
      <button className="glass w-full" onClick={() => sb.auth.signOut()}>Выйти из аккаунта</button>
    </div>
  );
}
