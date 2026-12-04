"use client";

import { cn } from "@/lib/utils";
import {
  CalendarRange,
  LayoutDashboard,
  Radio,
  Settings,
  Sparkles,
  Users,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/roster", label: "My Roster", icon: Users },
  { href: "/live", label: "Live Games", icon: Radio },
  { href: "/free-agents", label: "Free Agents", icon: UserRound },
  { href: "/chat", label: "CourtVision AI", icon: Sparkles },
  { href: "/recommendations", label: "AI Recommendations", icon: Sparkles },
  { href: "/streaming", label: "Streaming Planner", icon: CalendarRange },
  { href: "/simulate", label: "Simulate Move", icon: Sparkles },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="mx-auto flex min-h-screen w-full max-w-7xl flex-col md:flex-row">
        <aside className="border-b border-border md:w-60 md:border-r md:border-b-0">
          <div className="px-4 py-5">
            <p className="text-xs tracking-[0.18em] text-muted-foreground uppercase">
              Personal league
            </p>
            <h1 className="text-lg font-semibold">CourtVision AI</h1>
          </div>
          <nav className="flex gap-1 overflow-x-auto px-2 pb-3 md:flex-col md:px-3 md:pb-6">
            {links.map((link) => {
              const active = pathname === link.href;
              const Icon = link.icon;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={cn(
                    "flex items-center gap-2 rounded-lg px-3 py-2 text-sm whitespace-nowrap transition-colors",
                    active
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  <Icon className="size-4" />
                  {link.label}
                </Link>
              );
            })}
          </nav>
        </aside>
        <main className="flex-1 px-4 py-6 md:px-8">{children}</main>
      </div>
    </div>
  );
}
