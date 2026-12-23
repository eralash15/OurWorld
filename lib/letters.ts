import { useCallback, useEffect, useState } from "react";
import { sb } from "./supabase";
export type Letter = { id: string; sender_id: string; title: string; open_at: string; opened_at: string | null };
export function useLetters(channel: string) {
  const [list, setList] = useState<Letter[] | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    const { data, error } = await sb.from("letters").select().order("created_at", { ascending: false });
    setError(error?.message || ""); if (data) setList(data);
  }, []);
  useEffect(() => {
    load();
    const t = setInterval(load, 30000);
    const ch = sb.channel(channel).on("postgres_changes", { event: "*", schema: "public", table: "letters" }, load).subscribe();
    return () => { clearInterval(t); sb.removeChannel(ch); };
  }, [channel, load]);
  return { list, error, load };
}
export const at = (d: string) => new Date(d).toLocaleString("ru-RU", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });
