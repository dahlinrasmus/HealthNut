import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import sv from "../messages/sv.json";

export const metadata: Metadata = { title: sv.appName };
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="sv">
      <body style={{ fontFamily: "system-ui, sans-serif", margin: 0, padding: 16 }}>{children}</body>
    </html>
  );
}
