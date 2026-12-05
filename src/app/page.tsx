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
            <p className="font-bold text-[var(--fg)] text-[14px]">
              청약 부적격 사전 점검기
            </p>
            <p className="text-[13px] text-[var(--muted)]">
              본 서비스는 대한민국 「주택공급에 관한 규칙」(국토교통부령 제1415호) 제53조 및 별표 1을 기준으로 동작합니다.
            </p>
          </div>
          <div className="text-[13px] text-[var(--muted)]">
            최종 자격은 사업주체와 청약홈이 판단합니다.
          </div>
        </div>
      </footer>
    </div>
  );
}
