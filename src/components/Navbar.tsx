"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Sprout, Menu, X, ArrowRight, Languages } from "lucide-react";
import { useState } from "react";
import { useLanguage } from "@/lib/i18n";

export function Navbar() {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { lang, setLang, isHindi } = useLanguage();

  const navLinks = [
    { href: "/", label: isHindi ? "अवलोकन" : "Overview" },
    { href: "/input", label: isHindi ? "फसल जानकारी" : "Farmer Input" },
    { href: "/results", label: isHindi ? "मंडी परिणाम" : "Results" },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-emerald-900/10 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-2.5 text-slate-900 transition-opacity hover:opacity-90"
          onClick={() => setMobileMenuOpen(false)}
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-900 text-emerald-100 shadow-sm">
            <Sprout className="h-5 w-5" />
          </span>
          <div className="flex flex-col">
            <span className="text-lg font-bold tracking-tight text-emerald-950 leading-none">
              MandiMind
            </span>
            <span className="text-[11px] font-medium text-emerald-700 leading-tight">
              {isHindi ? "सही मंडी, सही कमाई" : "Net Return Intelligence"}
            </span>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden md:flex items-center gap-1" aria-label="Primary navigation">
          {navLinks.map((link) => {
            const isActive = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors ${
                  isActive
                    ? "bg-emerald-50 text-emerald-900"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 sm:gap-3">
          {/* Prominent Hindi / English Toggle (always accessible on mobile & desktop) */}
          <div
            className="inline-flex items-center rounded-xl border border-emerald-200 bg-emerald-50/70 p-0.5"
            role="group"
            aria-label={isHindi ? "भाषा चुनें" : "Language selector"}
          >
            <button
              type="button"
              onClick={() => setLang("hi")}
              aria-pressed={lang === "hi"}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold transition-colors ${
                lang === "hi"
                  ? "bg-emerald-900 text-white shadow-xs"
                  : "text-emerald-900 hover:bg-emerald-100/70"
              }`}
            >
              <Languages className="h-3.5 w-3.5 hidden sm:inline" />
              हिन्दी
            </button>
            <button
              type="button"
              onClick={() => setLang("en")}
              aria-pressed={lang === "en"}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-bold transition-colors ${
                lang === "en"
                  ? "bg-emerald-900 text-white shadow-xs"
                  : "text-emerald-900 hover:bg-emerald-100/70"
              }`}
            >
              English
            </button>
          </div>

          <Link
            href="/input"
            className="hidden md:inline-flex items-center gap-1.5 rounded-xl bg-emerald-900 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-emerald-800"
          >
            {isHindi ? "मंडियों की तुलना करें" : "Compare Mandis"}
            <ArrowRight className="h-4 w-4" />
          </Link>

          {/* Mobile menu toggle */}
          <button
            type="button"
            className="inline-flex items-center justify-center rounded-lg p-2 text-slate-600 hover:bg-slate-100 md:hidden"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown */}
      {mobileMenuOpen && (
        <div className="border-t border-slate-100 bg-white px-4 py-3 md:hidden">
          <div className="flex flex-col gap-1">
            {navLinks.map((link) => {
              const isActive = pathname === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`rounded-xl px-3.5 py-3 text-base font-semibold ${
                    isActive
                      ? "bg-emerald-50 text-emerald-900"
                      : "text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
            <Link
              href="/input"
              onClick={() => setMobileMenuOpen(false)}
              className="mt-2 inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-900 px-4 py-3.5 text-base font-bold text-white"
            >
              {isHindi ? "मंडियों की तुलना करें" : "Compare Mandis"}
              <ArrowRight className="h-5 w-5" />
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
