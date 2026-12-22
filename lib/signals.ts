import { sb } from "./supabase";
type Sig = { kind: string; body?: string; reply_to?: number; client_id: string; uid: string };
const read = (): Sig[] => { try { return JSON.parse(localStorage.getItem("queue") || "[]"); } catch { return []; } };
const write = (q: Sig[]) => { try { localStorage.setItem("queue", JSON.stringify(q)); } catch {} };

export function sound(hz = 620) {
  try {
    if (localStorage.getItem("sound") !== "1") return;
    const a = new AudioContext(), o = a.createOscillator(), g = a.createGain();
    o.frequency.value = hz; g.gain.setValueAtTime(0.05, a.currentTime); g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + 0.5);
    o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime + 0.5); o.onended = () => a.close();
  } catch {}
}
async function push({ uid, ...s }: Sig) {
  const { error, status } = await sb.from("love_signals").insert(s);
  if (!error || error.code === "23505") return "sent" as const; // 23505: уже доставлено раньше
  return status === 0 ? ("offline" as const) : ("error" as const);
}
export async function send(uid: string, kind: string, body?: string, reply_to?: number) {
  const s = { uid, kind, body, reply_to, client_id: crypto.randomUUID() };
  const r = await push(s);
  if (r === "offline") write([...read(), s]);
  if (r === "sent") sound();
  return r;
}
let flushing = false;
export async function flush(uid: string) {
  if (flushing) return; flushing = true;
  for (const s of read().filter((x) => x.uid === uid)) {
    if ((await push(s)) === "offline") break;
    write(read().filter((x) => x.client_id !== s.client_id));
  }
  flushing = false;
}
export const STATUS = { sent: "Твоё тепло уже отправлено ♡", offline: "Связь пропала. Сигнал сохранён и отправится позже", error: "Не удалось отправить сигнал. Попробуй ещё раз" };
