import { useState } from 'react';
import { ArrowRight, CheckCircle2, Circle, ShieldCheck, Users } from 'lucide-react';
import type { FamilySharePayload } from '../engine/shareCodec';

interface FamilyCheckViewProps {
  payload: FamilySharePayload;
  onStartOwnCheck: () => void;
  onBackToResult?: () => void;
}

export function FamilyCheckView({
  payload,
  onStartOwnCheck,
  onBackToResult,
}: FamilyCheckViewProps) {
  const [checkedMap, setCheckedMap] = useState<Record<number, boolean>>({});

  const total = payload.checklist.length;
  const doneCount = Object.values(checkedMap).filter(Boolean).length;
  const allDone = total > 0 && doneCount === total;

  const toggleItem = (idx: number) => {
    setCheckedMap((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-[#DCE6F9] bg-white p-5 shadow-xs sm:p-6">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-[#EEF4FF] px-3 py-1 text-xs font-bold text-[#1B56E8]">
          <Users className="h-3.5 w-3.5" aria-hidden="true" />
          가족·세대원 청약 교차 확인 요청
        </div>

        <h1 className="mt-3 text-xl font-bold tracking-tight text-[#191F28]">
          청약 신청 전, 가족 확인 항목 {total}가지만 체크해 주세요
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-[#4E5968]">
          대상 공고: <strong className="text-[#191F28]">{payload.noticeTitle}</strong> (공고 기준일{' '}
          <span className="tabular-nums font-semibold">{payload.announcementDate}</span>)
        </p>

        <div className="mt-4 rounded-xl border border-[#E5E8EB] bg-[#FAFBFD] p-4">
          <p className="text-xs font-semibold text-[#6B7684]">신청자 사전 점검 요약</p>
          <p className="mt-1 text-sm font-bold text-[#191F28]">{payload.verdictTitle}</p>
          <p className="tabular-nums mt-0.5 text-xs text-[#4E5968]">
            확인된 가점 {payload.verifiedScore}점 / 84점
            {payload.overclaimGap > 0
              ? ` (기존 예상보다 ${payload.overclaimGap}점 과다 기재 위험 사전 차단)`
              : ''}
          </p>
        </div>

        <div className="mt-5 space-y-2.5">
          <div className="flex items-center justify-between text-xs font-semibold text-[#6B7684]">
            <span>확인할 항목 (눌러서 확인 완료 표시)</span>
            <span className="tabular-nums text-[#1B56E8]">
              {doneCount} / {total} 확인됨
            </span>
          </div>

          {payload.checklist.map((item, idx) => {
            const checked = Boolean(checkedMap[idx]);
            return (
              <button
                key={item}
                type="button"
                aria-pressed={checked}
                onClick={() => toggleItem(idx)}
                className={`flex w-full items-start gap-3 rounded-xl border p-3.5 text-left transition-colors ${
                  checked
                    ? 'border-[#10B981] bg-[#ECFDF5] text-[#065F46]'
                    : 'border-[#E5E8EB] bg-white text-[#191F28] hover:border-[#B0B8C1]'
                }`}
              >
                {checked ? (
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#059669]" />
                ) : (
                  <Circle className="mt-0.5 h-5 w-5 shrink-0 text-[#9CA3AF]" />
                )}
                <span className="text-sm font-medium leading-snug">{item}</span>
              </button>
            );
          })}
        </div>

        {allDone && (
          <div
            role="status"
            className="mt-4 flex items-center gap-2 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] p-3.5 text-sm font-bold text-[#065F46]"
          >
            <ShieldCheck className="h-5 w-5 shrink-0 text-[#059669]" aria-hidden="true" />
            모든 가족 교차 확인 항목이 완료되었습니다! 신청자에게 확인 완료를 알려주세요.
          </div>
        )}

        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
          {onBackToResult && (
            <button
              type="button"
              onClick={onBackToResult}
              className="inline-flex flex-1 items-center justify-center rounded-xl border border-[#D1D6DB] bg-white px-4 py-3 text-sm font-semibold text-[#333D4B] hover:bg-[#F2F4F6]"
            >
              내 판정 결과로 돌아가기
            </button>
          )}
          <button
            type="button"
            onClick={onStartOwnCheck}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#1B56E8] px-4 py-3 text-sm font-bold text-white shadow-xs hover:bg-[#1446C4]"
          >
            나도 내 청약 가점 무료 점검하기
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </section>
    </div>
  );
}
