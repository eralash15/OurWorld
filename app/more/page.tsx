import Link from "next/link";
import "../../components/extra.css";
export default function More() {
  return (
    <div className="space-y-4">
      <h1 className="display text-3xl">Ещё</h1>
      {[["/memories", "📷", "Воспоминания"], ["/jar", "🫙", "Баночка любви"], ["/sad", "🌧️", "Когда тебе грустно"], ["/settings", "⚙️", "Настройки"]].map(([h, i, t]) => <Link key={h} href={h} className="glass x-tile block"><span>{i}</span>{t}</Link>)}
    </div>
  );
}
