"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, Grid2x2Plus } from "lucide-react";
import { Sidebar } from "@/components/layout/Sidebar";
import { NotificationBell } from "@/components/layout/NotificationBell";
import { DemoExperience } from "@/components/demo/DemoExperience";
import { VerifyEmailBanner } from "@/components/dashboard/VerifyEmailBanner";
import {
  EmailConfirmationGate,
  useConfirmationRequired,
} from "@/components/dashboard/EmailConfirmationGate";
import { ActiveProjectProvider } from "@/contexts/ActiveProjectContext";
import { PersonalProvider } from "@/contexts/PersonalContext";
import { PersonalizePanel } from "@/components/personal/PersonalizePanel";
import { useAuth } from "@/contexts/AuthContext";

export function DashboardShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const { isLoading, isAuthenticated, isDemo } = useAuth();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const pathname = usePathname();
  const mustConfirmEmail = useConfirmationRequired();

  // Close the mobile drawer whenever the route changes. Adjusting during
  // render (React's "storing information from previous renders" pattern)
  // rather than in an effect avoids a committed open-then-close flash.
  const [drawerPathname, setDrawerPathname] = useState(pathname);
  if (drawerPathname !== pathname) {
    setDrawerPathname(pathname);
    setMobileNavOpen(false);
  }

  // Show loading spinner while checking authentication
  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#0d0d0f] flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-sky-500"></div>
      </div>
    );
  }

  // AuthProvider handles redirect to login if not authenticated
  // This is a safety check - render nothing while redirecting
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-[#0d0d0f] flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-sky-500"></div>
      </div>
    );
  }

  // Past the confirmation deadline set by the admin policy: the API refuses
  // dashboard requests until the address is confirmed, so show the one thing
  // that resolves it instead of a dashboard full of failed loads.
  if (mustConfirmEmail) {
    return (
      <main className="min-h-screen bg-[#0d0d0f] px-4 sm:px-6">
        <EmailConfirmationGate />
      </main>
    );
  }

  return (
    <ActiveProjectProvider>
      <PersonalProvider>
        <Sidebar
          mobileOpen={mobileNavOpen}
          onMobileClose={() => setMobileNavOpen(false)}
        />

        {/* Drawer overlay (mobile only) */}
        {mobileNavOpen && (
          <div
            className="fixed inset-0 z-30 bg-black/60 backdrop-blur-sm lg:hidden"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
        )}

        {/* Mobile top bar */}
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-neutral-800 bg-neutral-950/80 px-4 backdrop-blur-xl lg:hidden print:hidden">
          <button
            onClick={() => setMobileNavOpen(true)}
            aria-label="Open navigation"
            className="-ml-2 flex h-11 w-11 items-center justify-center rounded-lg text-neutral-400 hover:bg-neutral-800 hover:text-white"
          >
            <Menu size={20} />
          </button>
          <Link href="/dashboard" className="flex items-center gap-2">
            <Grid2x2Plus className="size-6 text-sky-400" />
            <span className="text-base font-semibold text-white">AgentCost</span>
          </Link>
          <NotificationBell />
        </header>

        <main className="min-h-screen transition-[margin-left] duration-200 ease-out lg:ml-(--sidebar-width,15rem) lg:p-2 lg:pl-0 print:m-0 print:p-0">
          {/* The content panel is the raised surface; the sidebar sits on the
              page ground behind it (the Linear / Attio structure). */}
          <div
            className={`min-h-full p-4 sm:p-6 lg:min-h-[calc(100dvh-1rem)] lg:rounded-xl lg:border lg:border-white/8 lg:bg-[#101013] lg:p-8 print:rounded-none print:border-0 print:bg-transparent print:p-0 ${
              // The floating demo banner (fixed, ~100px tall) must never cover
              // page-bottom controls like pagination — reserve space for it.
              isDemo ? "pb-36 sm:pb-36 lg:pb-32" : ""
            }`}
          >
            <div className="fixed right-8 top-5 z-30 hidden lg:block print:hidden">
              <NotificationBell />
            </div>
            <VerifyEmailBanner />
            {children}
          </div>
        </main>
        <PersonalizePanel />
        <DemoExperience />
      </PersonalProvider>
    </ActiveProjectProvider>
  );
}
