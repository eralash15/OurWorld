"use client";
import { createContext, useCallback, useContext, useEffect, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MotionConfig, motion } from "framer-motion";
import { Heart, Grid2x2, Home, Mail, Smile } from "lucide-react";
import type { Session } from "@supabase/supabase-js";
import { applyLook, loadLook } from "../lib/look";
import Incoming from "./Incoming";
import MissToast from "./MissShared";
import { sb } from "../lib/supabase";

const siteUrl = () => location.origin + (process.env.NEXT_PUBLIC_BASE_PATH || "") + "/";
type Person = { id: string; name: string };
type World = { me: Person; partner?: Person; couple: { id: string; invite_code: string; start_date: string | null }; reload: () => void };
const Ctx = createContext<World | null>(null);
export const useWorld = () => useContext(Ctx)!;

export default function Shell({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>();
  const [world, setWorld] = useState<Omit<World, "reload"> | null>();
  const [error, setError] = useState("");
  const [recovery, setRecovery] = useState(false);
  const path = usePathname().replace(/(.)\/$/, "$1");
  const uid = session?.user.id;

  useEffect(() => {
    applyLook(loadLook());
    sb.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = sb.auth.onAuthStateChange((e, s) => { setSession(s); if (e === "PASSWORD_RECOVERY") setRecovery(true); });
    return () => data.subscription.unsubscribe();
  }, []);

  const reload = useCallback(async () => {
    if (!uid) return setWorld(undefined);
    const [c, p] = await Promise.all([sb.from("couples").select().maybeSingle(), sb.from("profiles").select()]);
    const err = c.error || p.error;
    if (err) return setError("Не удалось загрузить данные: " + err.message);
    setError("");
    const me = p.data!.find((x) => x.id === uid);
    setWorld(c.data && me ? { couple: c.data, me, partner: p.data!.find((x) => x.id !== uid) } : null);
  }, [uid]);

  useEffect(() => {
    reload();
    window.addEventListener("focus", reload);
    return () => window.removeEventListener("focus", reload);
  }, [reload]);

  useEffect(() => {
    if (!uid) return;
    const ch = sb.channel("world")
      .on("postgres_changes", { event: "*", schema: "public", table: "couple_members" }, reload)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "couples" }, reload)
      .subscribe();
    return () => { sb.removeChannel(ch); };
  }, [uid, reload]);

  let body: ReactNode;
  if (error) body = <Center><p role="alert">{error}</p><button className="btn" onClick={reload}>Повторить</button></Center>;
  else if (session === undefined || (session && world === undefined)) body = <Center><Heart className="beat mx-auto" /></Center>;
  else if (recovery) body = <NewPassword done={() => setRecovery(false)} />;
  else if (!session) body = <Auth />;
  else if (!world) body = <Pair reload={reload} />;
  else body = (
    <Ctx.Provider value={{ ...world, reload }}>
      <Incoming />
      <MissToast />
      <svg width="0" height="0" aria-hidden className="absolute"><clipPath id="s-clip" clipPathUnits="objectBoundingBox"><path d="M.5,.97 C.2,.78 .01,.56 .01,.32 C.01,.14 .14,.02 .29,.02 C.39,.02 .46,.08 .5,.16 C.54,.08 .61,.02 .71,.02 C.86,.02 .99,.14 .99,.32 C.99,.56 .8,.78 .5,.97 Z" /></clipPath></svg>
      <nav className="glass fixed z-20 inset-x-3 bottom-3 flex justify-around p-2 md:inset-y-4 md:left-4 md:right-auto md:w-48 md:flex-col md:justify-start md:gap-2">
        {([["/", "Дом", Home], ["/miss", "Скучаю", Heart], ["/mood", "Настроение", Smile], ["/letters", "Письма", Mail], ["/more", "Ещё", Grid2x2]] as const).map(([href, label, Icon]) => (
          <Link key={href} href={href} className={`relative flex flex-1 md:flex-none flex-col md:flex-row items-center justify-center md:justify-start gap-1 md:gap-3 px-1 py-2 text-xs md:text-sm ${path === href ? "active" : "muted"}`}>
            {path === href && <motion.span layoutId="pill" className="pill" transition={{ type: "spring", stiffness: 420, damping: 32 }} />}
            <Icon size={20} className="relative" /><span className="relative">{label}</span>
          </Link>
        ))}
      </nav>
      <main className="mx-auto max-w-2xl px-4 pt-6 pb-28 md:pb-10 md:pl-8">
        <motion.div key={path} initial={{ y: 16, scale: 0.98 }} animate={{ y: 0, scale: 1 }} transition={{ type: "spring", stiffness: 260, damping: 24 }}>{children}</motion.div>
      </main>
    </Ctx.Provider>
  );

  return (
    <MotionConfig reducedMotion="user">
      {body}
    </MotionConfig>
  );
}

const Center = ({ children }: { children: ReactNode }) => (
  <main className="min-h-dvh grid place-items-center p-4"><div className="glass w-full max-w-sm p-6 space-y-3 text-center">{children}</div></main>
);

function useSubmit() {
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const run = (fn: (f: Record<string, string>) => PromiseLike<{ error: { message: string } | null }>, ok = "") =>
    async (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault(); setBusy(true); setMsg("");
      const { error } = await fn(Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>);
      setMsg(error ? error.message : ok); setBusy(false);
    };
  return { msg, busy, run };
}

function Auth() {
  const [mode, setMode] = useState<"in" | "up" | "reset">("in");
  const { msg, busy, run } = useSubmit();
  return (
    <Center>
      <h1 className="display text-4xl">Our Little World ♡</h1>
      <form className="space-y-3" onSubmit={run((f) =>
        mode === "in" ? sb.auth.signInWithPassword({ email: f.email, password: f.password })
        : mode === "up" ? sb.auth.signUp({ email: f.email, password: f.password, options: { data: { name: f.name }, emailRedirectTo: siteUrl() } })
        : sb.auth.resetPasswordForEmail(f.email, { redirectTo: siteUrl() }),
        mode === "in" ? "" : "Проверьте почту")}>
        {mode === "up" && <input className="field" name="name" placeholder="Ваше имя" maxLength={40} required />}
        <input className="field" name="email" type="email" placeholder="Почта" required />
        {mode !== "reset" && <input className="field" name="password" type="password" placeholder="Пароль (от 8 символов)" minLength={8} required />}
        <button className="btn w-full" disabled={busy}>{{ in: "Войти", up: "Создать аккаунт", reset: "Восстановить пароль" }[mode]}</button>
      </form>
      <p role="status">{msg}</p>
      <button className="muted underline" onClick={() => setMode(mode === "in" ? "up" : "in")}>{mode === "in" ? "Регистрация" : "У меня есть аккаунт"}</button>
      {mode === "in" && <button className="muted underline block mx-auto" onClick={() => setMode("reset")}>Забыли пароль?</button>}
    </Center>
  );
}

function NewPassword({ done }: { done: () => void }) {
  const { msg, run } = useSubmit();
  return (
    <Center>
      <form className="space-y-3" onSubmit={run(async (f) => { const r = await sb.auth.updateUser({ password: f.password }); if (!r.error) done(); return r; })}>
        <input className="field" name="password" type="password" placeholder="Новый пароль" minLength={8} required />
        <button className="btn w-full">Сохранить пароль</button>
      </form><p role="alert">{msg}</p>
    </Center>
  );
}

function Pair({ reload }: { reload: () => void }) {
  const { msg, busy, run } = useSubmit();
  const call = (fn: string, args?: object) => async () => { const r = await sb.rpc(fn, args); if (!r.error) reload(); return r; };
  return (
    <Center>
      <h1 className="display text-3xl">Ваше пространство</h1>
      <form onSubmit={run(call("create_couple"))}><button className="btn w-full" disabled={busy}>Создать пространство</button></form>
      <p className="muted">или войдите по приглашению</p>
      <form className="space-y-3" onSubmit={run((f) => call("join_couple", { code: f.code })())}>
        <input className="field" name="code" placeholder="Код приглашения" required />
        <button className="btn w-full" disabled={busy}>Присоединиться</button>
      </form>
      <p role="alert">{msg}</p>
      <button className="muted underline" onClick={() => sb.auth.signOut()}>Выйти</button>
    </Center>
  );
}
