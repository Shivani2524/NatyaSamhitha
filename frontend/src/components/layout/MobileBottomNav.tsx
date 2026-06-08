"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Users, Settings } from "lucide-react";

const NAV_ITEMS = [
  { href: "/", icon: Home, label: "Home" },
  { href: "/community", icon: Users, label: "Community" },
  { href: "/settings", icon: Settings, label: "Settings" },
] as const;

/** Bottom navigation bar shown only on mobile screens. */
export function MobileBottomNav() {
  const pathname = usePathname();

  // Don't render on login or community sub-pages (community has its own nav)
  if (!pathname || pathname === "/login") return null;

  return (
    <nav
      className="md:hidden fixed bottom-0 inset-x-0 z-[80] flex items-stretch justify-around
        bg-[var(--maroon-black)]/95 backdrop-blur-md
        border-t border-[var(--gold-royal)]/20
        h-16"
      style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
    >
      {NAV_ITEMS.map(({ href, icon: Icon, label }) => {
        const isActive =
          href === "/"
            ? pathname === "/"
            : pathname.startsWith(href);

        return (
          <Link
            key={href}
            href={href}
            className={`flex flex-col items-center justify-center gap-1 flex-1 transition-all duration-200 ${
              isActive
                ? "text-[var(--gold-bright)]"
                : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
            }`}
          >
            {isActive && (
              <span className="absolute top-0 w-8 h-0.5 rounded-full bg-[var(--gold-bright)]" />
            )}
            <Icon className={`w-5 h-5 transition-transform duration-200 ${isActive ? "scale-110" : ""}`} />
            <span className="text-[9px] font-nav tracking-[0.15em] uppercase">
              {label}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
