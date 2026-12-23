import { useCallback, useEffect, useState } from "react";
import { sb } from "./supabase";
export const utc = (d: string) => Date.parse(d + "T00:00:00Z");
export const ru = (d: string) => new Date(utc(d)).toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).replace(" г.", "");
export const plural = (n: number, a: string, b: string, c: string) => ({ one: a, few: b } as Record<string, string>)[new Intl.PluralRules("ru").select(n)] || c;
/** дней до ближайшего ежегодного повторения */
export function until(day: string, today: string) {
  const [, m, d] = day.split("-").map(Number), y = Number(today.slice(0, 4));
  let next = Date.UTC(y, m - 1, d);
  if (next < utc(today)) next = Date.UTC(y + 1, m - 1, d);
  return Math.round((Math.max(next, utc(day)) - utc(today)) / 864e5);
}
export function useExtras(channel: string) {
  const [events, setEvents] = useState<{ id: string; title: string; day: string }[]>([]);
  const [phrases, setPhrases] = useState<{ id: string; text: string }[]>([]);
  const load = useCallback(async () => {
    const [a, b] = await Promise.all([sb.from("couple_events").select().order("day"), sb.from("couple_phrases").select().order("id")]);
    setEvents(a.data || []); setPhrases(b.data || []);
  }, []);
  useEffect(() => {
    load();
    const ch = sb.channel(channel)
      .on("postgres_changes", { event: "*", schema: "public", table: "couple_events" }, load)
      .on("postgres_changes", { event: "*", schema: "public", table: "couple_phrases" }, load).subscribe();
    return () => { sb.removeChannel(ch); };
  }, [channel, load]);
  return { events, phrases, load };
}
