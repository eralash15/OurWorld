import { useCallback, useEffect, useState } from "react";
import { sb } from "./supabase";
export function useLive(table: string, order: string) {
  const [rows, setRows] = useState<any[]>([]);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    const { data, error } = await sb.from(table).select().order(order, { ascending: false });
    setError(error?.message || ""); if (data) setRows(data);
  }, [table, order]);
  useEffect(() => {
    load();
    const ch = sb.channel("live-" + table).on("postgres_changes", { event: "*", schema: "public", table }, load).subscribe();
    return () => { sb.removeChannel(ch); };
  }, [table, load]);
  return { rows, error, load };
}
