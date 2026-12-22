"use client";
import { createContext, useCallback, useContext, useEffect, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { Heart, Home, Settings, Smile } from "lucide-react";
import type { Session } from "@supabase/supabase-js";
import { applyLook, loadLook } from "../lib/look";
import { sb, KINDS } from "../lib/supabase";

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
  const [toast, setToast] = useState<{ id: number; text: string; icon: string } | null>(null);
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
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "love_signals" }, async ({ new: s }) => {
        if (s.sender_id === uid) return;
        const { data } = await sb.from("profiles").select("name").eq("id", s.sender_id).single();
        const k = KINDS[s.kind];
        // новое уведомление заменяет прежнее, они не копятся
        setToast({ id: s.id, icon: k[2], text: `${data?.name} ${k[1]}${s.body ? `: ${s.body}` : ""}` });
        navigator.vibrate?.(60);
      }).subscribe();
    return () => { sb.removeChannel(ch); };
  }, [uid, reload]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(t);
  }, [toast]);

  let body: ReactNode;
  if (error) body = <Center><p role="alert">{error}</p><button className="btn" onClick={reload}>Повторить</button></Center>;
  else if (session === undefined || (session && world === undefined)) body = <Center><Heart className="beat mx-auto" /></Center>;
  else if (recovery) body = <NewPassword done={() => setRecovery(false)} />;
  else if (!session) body = <Auth />;
  else if (!world) body = <Pair reload={reload} />;
  else body = (
    <Ctx.Provider value={{ ...world, reload }}>
      <nav className="glass fixed z-20 inset-x-3 bottom-3 flex justify-around p-2 md:inset-y-4 md:left-4 md:right-auto md:w-48 md:flex-col md:justify-start md:gap-2">
        {([["/", "Дом", Home], ["/miss", "Скучаю", Heart], ["/mood", "Настроение", Smile], ["/settings", "Настройки", Settings]] as const).map(([href, label, Icon]) => (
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
      <AnimatePresence>
        {toast && (
          <motion.button key={toast.id} onClick={() => setToast(null)} initial={{ y: -140, scale: 0.8 }} animate={{ y: 0, scale: 1 }} exit={{ y: -160, scale: 0.9 }} transition={{ type: "spring", stiffness: 300, damping: 24 }}
            className="solid fixed z-30 top-4 inset-x-4 mx-auto max-w-sm p-5 text-center">
            <span className="block text-4xl">{toast.icon}</span>{toast.text}
          </motion.button>
        )}
      </AnimatePresence>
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
