import Link from "next/link";
import "../../components/extra.css";

function CameraIcon() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" fill="none" className="x-tile__symbol">
      <path d="M8 16.5h7l3.2-4h11.6l3.2 4h7A3.5 3.5 0 0 1 43.5 20v17A3.5 3.5 0 0 1 40 40.5H8A3.5 3.5 0 0 1 4.5 37V20A3.5 3.5 0 0 1 8 16.5Z" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" />
      <circle cx="24" cy="28" r="8" stroke="currentColor" strokeWidth="2.5" />
      <path d="M35 22h.01" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" />
    </svg>
  );
}

function RainIcon() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" fill="none" className="x-tile__symbol">
      <path d="M13 29.5a8 8 0 0 1-.7-16 12.5 12.5 0 0 1 23.8 2.8 7 7 0 0 1-.6 13.2H13Z" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="m17 35-2 4m11-4-2 4m11-4-2 4" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

function ChevronIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" className="x-tile__chevron">
      <path d="m9 5 7 7-7 7" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const items = [
  { href: "/memories", title: "Воспоминания", Icon: CameraIcon },
  { href: "/sad", title: "Когда тебе грустно", Icon: RainIcon },
];

export default function More() {
  return (
    <div className="space-y-4 x-more-page">
      <h1 className="display text-3xl">Ещё</h1>
      <div className="x-more-list">
        {items.map(({ href, title, Icon }) => (
          <Link key={href} href={href} className="glass x-tile x-more-tile">
            <span className="x-tile__icon"><Icon /></span>
            <span className="x-tile__divider" aria-hidden="true" />
            <span className="x-tile__title">{title}</span>
            <span className="x-tile__next"><ChevronIcon /></span>
          </Link>
        ))}
      </div>
    </div>
  );
}
