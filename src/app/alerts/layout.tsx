import type { Metadata } from "next";
import { Navbar } from "@/components/landing/Navbar";

// One-time links from an email: never worth indexing.
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function AlertsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[#0a0a0b] text-neutral-100">
      <Navbar />
      <main className="px-5 pb-24 pt-40 sm:px-6">{children}</main>
    </div>
  );
}
