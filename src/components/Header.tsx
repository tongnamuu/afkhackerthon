import { ShieldCheck } from 'lucide-react';

interface HeaderProps {
  currentStep: 1 | 2 | 3 | 'family';
  onGoHome: () => void;
}

const STEPS = [
  { step: 1 as const, label: '1. 기본·공고 정보' },
  { step: 2 as const, label: '2. 숨은 함정 확인' },
  { step: 3 as const, label: '3. 판정 · 근거 조문' },
];

export function Header({ currentStep, onGoHome }: HeaderProps) {
  return (
    <header className="border-b border-[#E5E8EB] bg-white">
      <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <button
          type="button"
          onClick={onGoHome}
          className="inline-flex items-center gap-2 rounded-lg text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B56E8]"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#1B56E8] text-white shadow-xs">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="flex flex-col leading-tight">
            <span className="text-[15px] font-bold tracking-tight text-[#191F28]">청약체크</span>
            <span className="text-[11px] font-medium text-[#6B7684]">민영·국민임대 사전 점검기</span>
          </span>
        </button>

        <span className="inline-flex items-center rounded-full border border-[#D6E4FF] bg-[#F0F5FF] px-2.5 py-1 text-[11px] font-semibold text-[#1B56E8] sm:text-xs">
          주택공급규칙 2026.11.24 기준
        </span>
      </div>

      {currentStep !== 'family' && (
        <div className="border-t border-[#F2F4F6] bg-[#FAFBFD]">
          <div className="mx-auto grid max-w-3xl grid-cols-3 gap-1.5 px-4 py-2 sm:px-6">
            {STEPS.map((item) => {
              const isActive = currentStep === item.step;
              const isDone = typeof currentStep === 'number' && currentStep > item.step;
              return (
                <div
                  key={item.step}
                  aria-current={isActive ? 'step' : undefined}
                  className={`flex items-center justify-center rounded-lg px-2 py-1.5 text-center text-xs font-semibold transition-colors sm:text-[13px] ${
                    isActive
                      ? 'bg-[#1B56E8] text-white shadow-xs'
                      : isDone
                        ? 'bg-[#E8F2FF] text-[#0F3CC9]'
                        : 'text-[#8B95A1]'
                  }`}
                >
                  {item.label}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </header>
  );
}
