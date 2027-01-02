import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import sv from "../messages/sv.json";
import { Header, TabBar } from "./chrome";
import "./globals.css";

export const metadata: Metadata = { title: sv.appName };
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="sv">
      <body>
        <Header />
        {children}
        <TabBar />
      </body>
    </html>
  );
}
