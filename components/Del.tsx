import { useState } from "react";
export default function Del({ run }: { run: () => void }) {
  const [ask, setAsk] = useState(false);
  return <button type="button" className="underline text-sm shrink-0" onClick={() => (ask ? run() : setAsk(true))}>{ask ? "Точно удалить?" : "Удалить"}</button>;
}
