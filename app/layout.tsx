import type { ReactNode } from "react";
import Shell from "../components/Shell";
import "./globals.css";
export const metadata = { title: "Our Little World ♡", robots: { index: false }, manifest: (process.env.NEXT_PUBLIC_BASE_PATH || "") + "/manifest.webmanifest", appleWebApp: { capable: true, title: "Наш мир" } };
export const viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };
export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="ru" suppressHydrationWarning><body><Shell>{children}</Shell></body></html>;
}
