"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import sv from "../messages/sv.json";

/** Zucchini, tomato and almond, drawn to sit behind the name. */
function Produce() {
  return (
    <svg className="produce" viewBox="0 0 220 72" aria-hidden="true">
      <g transform="translate(6 18) rotate(-9 55 32)">
        <rect x="6" y="22" width="98" height="22" rx="11" fill="#4f8a3c" />
        <path d="M18 28H88M14 34H94M20 39H84" stroke="#a9cf7e" strokeWidth="2" strokeLinecap="round" strokeDasharray="14 7" />
        <path d="M102 30l11-3 2 8-11 4z" fill="#8a7a3a" />
      </g>
      <g transform="translate(36 -7)">
      <circle cx="122" cy="33" r="21" fill="#e0503a" />
      <ellipse cx="114" cy="26" rx="6" ry="4" fill="#fff" opacity=".35" />
      <path d="M122 15l3-8 1 9 10-3-7 7 8 5-11-2-4 8-3-8-11 2 8-6-7-7z" fill="#3f7a34" />
      </g>
      <g transform="translate(34 8) rotate(28 156 38)">
        <path d="M156 16c10 9 14 19 12 28-1 8-6 12-12 12s-11-4-12-12c-2-9 2-19 12-28z" fill="#b97a45" />
        <path d="M156 24v25M150 31l1 17M162 31l-1 17" stroke="#7d4c26" strokeWidth="1.5" strokeLinecap="round" fill="none" />
      </g>
    </svg>
  );
}

const ICONS = {
  pantry: "M5 3h14v18H5zM5 10h14M9 6v1M9 13v3",
  recipes: "M4 11h16v3a6 6 0 0 1-6 6h-4a6 6 0 0 1-6-6zM2 11h20M9 7c0-2 2-2 2-4M14 7c0-2 2-2 2-4",
  log: "M6 3h12a1 1 0 0 1 1 1v17H7a2 2 0 0 1-2-2V4a1 1 0 0 1 1-1zM5 19a2 2 0 0 1 2-2h12M9 8h6",
  shopping: "M3 4h2l2.5 11h10L20 7H6M9 20h.01M17 20h.01",
  household: "M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM2 20a6 6 0 0 1 12 0M16 11a3 3 0 0 0 0-6M17 14a6 6 0 0 1 5 6",
};

function Icon({ name }: { name: keyof typeof ICONS }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={ICONS[name]} />
    </svg>
  );
}

const TABS = [
  { href: "/", icon: "pantry", label: sv.nav.pantry, also: ["/item", "/find", "/scan", "/receipt"] },
  { href: "/recipes", icon: "recipes", label: sv.recipes.title, also: [] },
  { href: "/log", icon: "log", label: sv.nav.log, also: [] },
  { href: "/shopping", icon: "shopping", label: sv.nav.shopping, also: [] },
] as const;

const under = (path: string, root: string) => path === root || path.startsWith(`${root}/`);

export function Header() {
  const path = usePathname();
  return (
    <header className="top">
      <Link href="/" className="brand">
        <Produce />
        <span>{sv.appName}</span>
      </Link>
      {path !== "/login" && (
        <Link href="/household" className="round" aria-label={sv.household.title} aria-current={path === "/household" ? "page" : undefined}>
          <Icon name="household" />
        </Link>
      )}
    </header>
  );
}

export function TabBar() {
  const path = usePathname();
  if (path === "/login") return null;
  return (
    <nav className="tabs">
      {TABS.map((tab) => {
        const active = path === tab.href || [tab.href, ...tab.also].some((root) => root !== "/" && under(path, root));
        return (
          <Link key={tab.href} href={tab.href} aria-current={active ? "page" : undefined}>
            <Icon name={tab.icon} />
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
