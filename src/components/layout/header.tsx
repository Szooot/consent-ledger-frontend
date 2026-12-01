"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { ConnectButton } from "@/components/wallet/connect-button";
import { cn } from "@/lib/cn";
import { Logo } from "./logo";
import { SearchBar } from "./search-bar";

const NAV = [
  { href: "/datasets", label: "Your data" },
  { href: "/access", label: "Access" },
  { href: "/explore", label: "Explore" },
];

function NavLinks({ pathname, mobile }: { pathname: string | null; mobile?: boolean }) {
  return NAV.map((item) => {
    const active = pathname !== null && (pathname === item.href || pathname.startsWith(`${item.href}/`));
    return (
      <Link
        key={item.href}
        href={item.href}
        className={cn(
          mobile
            ? "rounded-full px-3.5 py-1.5 text-sm font-medium whitespace-nowrap"
            : "rounded-xl px-3 py-2 text-[15px] font-medium transition-colors",
          active
            ? mobile
              ? "bg-surface-3 text-neutral-1"
              : "text-neutral-1"
            : "text-neutral-2 hover:text-neutral-1",
        )}
      >
        {item.label}
      </Link>
    );
  });
}

// usePathname suspends while prerendering routes with unknown dynamic params,
// so the active state is resolved inside a Suspense boundary.
function ActiveNavLinks({ mobile }: { mobile?: boolean }) {
  return <NavLinks pathname={usePathname()} mobile={mobile} />;
}

export function Header() {
  return (
    <header className="sticky top-0 z-30 bg-surface-1/80 backdrop-blur-xl">
      <div className="mx-auto flex h-[72px] max-w-[1200px] items-center gap-4 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2 font-semibold" aria-label="Consent Ledger home">
          <Logo />
          <span className="hidden text-lg tracking-tight lg:inline">Consent Ledger</span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          <Suspense fallback={<NavLinks pathname={null} />}>
            <ActiveNavLinks />
          </Suspense>
        </nav>

        <SearchBar className="mx-auto hidden w-full max-w-[420px] sm:block" />

        <div className="ml-auto flex items-center gap-2 sm:ml-0">
          <ConnectButton />
        </div>
      </div>

      <nav className="flex gap-1 overflow-x-auto px-4 pb-2 md:hidden">
        <Suspense fallback={<NavLinks pathname={null} mobile />}>
          <ActiveNavLinks mobile />
        </Suspense>
      </nav>
    </header>
  );
}
