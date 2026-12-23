import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import Shell from "../components/Shell";
import "./globals.css";

export const metadata: Metadata = {
  title: "Our Little World ♡",
  description: "Our little world",
  robots: {
    index: false,
  },
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    title: "OurWorld",
    statusBarStyle: "black-translucent",
  },
  icons: {
    icon: "/icons/favicon.png",
    apple: "/icons/apple-icon.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#000000",
};

export default function Layout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <html lang="ru" suppressHydrationWarning>
      <body>
        <Shell>{children}</Shell>
      </body>
    </html>
  );
}
