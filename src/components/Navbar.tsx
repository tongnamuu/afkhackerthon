"use client";

import React, { useEffect, useState } from "react";
import { Moon, Sun, Monitor, Building2 } from "lucide-react";

export function Navbar() {
  const [theme, setTheme] = useState<"system" | "light" | "dark">("system");
  const [scrolled, setScrolled] = useState<boolean>(false);

  useEffect(() => {
    const saved = localStorage.getItem("theme") as "system" | "light" | "dark" | null;
    if (saved) {
      setTheme(saved);
      applyTheme(saved);
    }

    const handleScroll = () => {
      setScrolled(window.scrollY > 20);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const applyTheme = (t: "system" | "light" | "dark") => {
    const root = document.documentElement;
    if (t === "system") {
      root.removeAttribute("data-theme");
      localStorage.removeItem("theme");
    } else {
      root.setAttribute("data-theme", t);
      localStorage.setItem("theme", t);
    }
  };

  const handleThemeChange = (t: "system" | "light" | "dark") => {
    setTheme(t);
    applyTheme(t);
  };

  return (
    <header
      className={`sticky top-0 z-50 transition-all duration-200 ${
        scrolled
          ? "bg-[var(--surface)] shadow-xs border-b border-[var(--line)]"
          : "bg-[var(--surface)] border-b border-[var(--line)]"
      }`}
    >
      <div className="max-w-[880px] mx-auto px-4 py-3.5 flex items-center justify-between gap-4">
        {/* Brand Logo & Title */}
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <div className="flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#0050d9] text-white font-black text-[15px] sm:text-[16px] shrink-0">
            청
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-[15px] sm:text-[17px] font-black tracking-tight text-[var(--fg)] whitespace-nowrap">
                청약 부적격 사전 점검기
              </span>
              <span className="hidden sm:inline-flex text-[12px] font-bold px-2 py-0.5 rounded-full bg-[#e8f2ff] text-[#0050d9] whitespace-nowrap">
                2026.11 개정 반영
              </span>
            </div>
            <p className="hidden sm:block text-[13px] text-[var(--muted)] whitespace-nowrap">
              「주택공급에 관한 규칙」 제53조 & 별표 1 기준
            </p>
          </div>
        </div>

        {/* Theme Selector */}
        <div className="flex items-center bg-[var(--bg)] p-1 rounded-xl border border-[var(--line)]">
          <button
            type="button"
            onClick={() => handleThemeChange("system")}
            className={`px-2.5 py-1 text-[13px] rounded-lg transition-all flex items-center gap-1 ${
              theme === "system"
                ? "bg-[var(--surface)] text-[var(--fg)] font-bold shadow-xs"
                : "text-[var(--muted)] hover:text-[var(--fg)]"
            }`}
          >
            <Monitor className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">시스템</span>
          </button>
          <button
            type="button"
            onClick={() => handleThemeChange("light")}
            className={`px-2.5 py-1 text-[13px] rounded-lg transition-all flex items-center gap-1 ${
              theme === "light"
                ? "bg-[var(--surface)] text-[var(--fg)] font-bold shadow-xs"
                : "text-[var(--muted)] hover:text-[var(--fg)]"
            }`}
          >
            <Sun className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">라이트</span>
          </button>
          <button
            type="button"
            onClick={() => handleThemeChange("dark")}
            className={`px-2.5 py-1 text-[13px] rounded-lg transition-all flex items-center gap-1 ${
              theme === "dark"
                ? "bg-[var(--surface)] text-[var(--fg)] font-bold shadow-xs"
                : "text-[var(--muted)] hover:text-[var(--fg)]"
            }`}
          >
            <Moon className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">다크</span>
          </button>
        </div>
      </div>
    </header>
  );
}
