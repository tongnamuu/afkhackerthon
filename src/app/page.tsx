import { Navbar } from "@/components/Navbar";
import { MainChecker } from "@/components/MainChecker";

export default function Home() {
  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg)] text-[var(--body-text)]">
      <Navbar />
      <main className="flex-1">
        <MainChecker />
      </main>
      <footer className="border-t border-[var(--line)] py-8 px-4 text-[13px] text-[var(--muted)] bg-[var(--surface)]">
        <div className="max-w-[880px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
          <div className="space-y-1">
            <p className="text-[13px] text-[var(--muted)]">
              주택공급에 관한 규칙(2026-11-24 시행) 제53조와 별표 1로 계산해요.
            </p>
          </div>
          <div className="text-[13px] text-[var(--muted)]">
            최종 자격은 사업주체와 청약홈이 판단해요.
          </div>
        </div>
      </footer>
    </div>
  );
}
