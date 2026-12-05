import { useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  FileSearch,
  RefreshCw,
  Share2,
  SlidersHorizontal,
} from 'lucide-react';
import type { CheongyakInput, EvaluationResult, SupplyType } from '../engine/types';
import type { ParsedNoticeHighlight, ParsedNoticeInfo } from '../engine/noticeParser';
import { LAW_CITATIONS } from '../engine/laws';
import { buildFamilyShareUrl, type FamilySharePayload } from '../engine/shareCodec';

interface Step3ResultProps {
  input: CheongyakInput;
  result: EvaluationResult;
  parsedNotice?: ParsedNoticeInfo | null;
  isSimulated: boolean;
  onSimulatePatch: (patch: Partial<CheongyakInput>, label: string) => void;
  simulationLabel: string | null;
  onResetSimulation: () => void;
  onEditInputs: () => void;
  onStartOver: () => void;
  onPreviewFamilyView: (payload: FamilySharePayload) => void;
}

function getSupplyTypeLabel(supplyType: SupplyType): string {
  switch (supplyType) {
    case 'public-rental-national':
      return '공공임대 · 국민임대주택';
    case 'elderly-parent-special':
      return '노부모부양 특공';
    case 'private-general':
      return '민영 일반공급';
  }
}

function getNoticeHighlightBadgeClass(category: ParsedNoticeHighlight['category']): string {
  switch (category) {
    case 'trap':
      return 'bg-[#DC2626] text-white';
    case 'qualification':
      return 'bg-[#D97706] text-white';
    case 'asset':
      return 'bg-[#1B56E8] text-white';
    case 'schedule':
      return 'bg-[#4E5968] text-white';
  }
}

export function Step3Result({
  input,
  result,
  parsedNotice,
  isSimulated,
  onSimulatePatch,
  simulationLabel,
  onResetSimulation,
  onEditInputs,
  onStartOver,
  onPreviewFamilyView,
}: Step3ResultProps) {
  const [openLawSection, setOpenLawSection] = useState<string | null>('homeless');
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const isPublicRental = result.evaluationMode === 'public-rental';
  const criticalTrapCount = result.traps.filter((t) => t.severity === 'critical').length;

  const sharePayload: FamilySharePayload = {
    noticeTitle:
      input.noticeTitle.trim() || `${getSupplyTypeLabel(input.supplyType)} 사전 점검`,
    announcementDate: input.announcementDate,
    verifiedScore: result.verifiedScore,
    overclaimGap: result.overclaimGap,
    verdictTitle: result.verdictTitle,
    checklist: result.familyChecklist,
  };

  const handleGenerateShareLink = () => {
    const url = buildFamilyShareUrl(sharePayload);
    setShareUrl(url);
    setCopied(false);
  };

  const handleCopyLink = async () => {
    if (!shareUrl) return;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      }
      setCopied(true);
    } catch {
      setCopied(true);
    }
  };

  const verdictStyles =
    result.verdict === 'disqualified'
      ? {
          card: 'border-[#FECACA] bg-gradient-to-br from-[#FEF2F2] to-[#FFFFFF]',
          badge: 'bg-[#DC2626] text-white',
          badgeText: isPublicRental ? '국민임대 부적격 고위험' : '부적격 고위험',
          title: 'text-[#991B1B]',
          icon: <AlertOctagon className="h-6 w-6 text-[#DC2626]" aria-hidden="true" />,
        }
      : result.verdict === 'caution-overclaim'
        ? {
            card: 'border-[#FCD34D] bg-gradient-to-br from-[#FFFBEB] to-[#FFFFFF]',
            badge: 'bg-[#D97706] text-white',
            badgeText: isPublicRental
              ? `과거 계약 감점 -${result.overclaimGap}점 주의`
              : `가점 +${result.overclaimGap}점 과다 기재 함정 적발`,
            title: 'text-[#92400E]',
            icon: <AlertTriangle className="h-6 w-6 text-[#D97706]" aria-hidden="true" />,
          }
        : {
            card: 'border-[#A7F3D0] bg-gradient-to-br from-[#ECFDF5] to-[#FFFFFF]',
            badge: 'bg-[#059669] text-white',
            badgeText: isPublicRental ? '국민임대 사전 점검 적격' : '사전 점검 적격',
            title: 'text-[#065F46]',
            icon: <CheckCircle2 className="h-6 w-6 text-[#059669]" aria-hidden="true" />,
          };

  const hasPdfReference =
    parsedNotice &&
    (Boolean(parsedNotice.schedule) || parsedNotice.highlights.length > 0);

  return (
    <div className="space-y-5">
      {/* 1. Hero Verdict Summary Card */}
      <section className={`rounded-2xl border p-5 shadow-xs sm:p-6 ${verdictStyles.card}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span
            className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-bold ${verdictStyles.badge}`}
          >
            {verdictStyles.badgeText}
          </span>
          <span className="tabular-nums text-xs font-medium text-[#6B7684]">
            공고 기준일 {input.announcementDate} · {getSupplyTypeLabel(input.supplyType)}
            {input.housingManageNo ? ` · 관리번호 ${input.housingManageNo}` : ''}
          </span>
        </div>

        <div className="mt-3 flex items-start gap-3">
          <div className="mt-0.5 shrink-0">{verdictStyles.icon}</div>
          <div className="space-y-1">
            <h1 className={`text-lg font-bold tracking-tight sm:text-xl ${verdictStyles.title}`}>
              {result.verdictTitle}
            </h1>
            <p className="text-sm leading-relaxed text-[#333D4B]">{result.verdictSubtitle}</p>
          </div>
        </div>

        {/* Score / Eligibility Comparison Bar */}
        {isPublicRental ? (
          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-[#E5E8EB] bg-white p-3.5">
              <p className="text-xs font-semibold text-[#6B7684]">
                국민임대 예상 배점 (전용 50㎡ 미만)
              </p>
              <p className="tabular-nums mt-1 text-2xl font-extrabold text-[#191F28]">
                {result.verifiedScore}
                <span className="ml-1 text-sm font-semibold text-[#8B95A1]">
                  / {result.scoreScaleMax}점
                </span>
              </p>
              <p className="mt-0.5 text-[11px] font-medium text-[#1B56E8]">
                {result.isHomelessEligible
                  ? '무주택세대구성원 인정'
                  : '유주택 부적격 (60세·소형 예외 미적용)'}
              </p>
            </div>

            <div className="rounded-xl border border-[#E5E8EB] bg-white p-3.5">
              <p className="text-xs font-semibold text-[#6B7684]">소득·자산·자격 적격 판정</p>
              <p
                className={`mt-1 text-lg font-extrabold leading-tight ${
                  result.verdict === 'disqualified'
                    ? 'text-[#DC2626]'
                    : result.overclaimGap > 0
                      ? 'text-[#D97706]'
                      : 'text-[#059669]'
                }`}
              >
                {result.verdict === 'disqualified'
                  ? `부적격 사유 ${criticalTrapCount}건 적발`
                  : result.overclaimGap > 0
                    ? `과거 계약 감점 -${result.overclaimGap}점`
                    : '무주택 · 소득 · 자산 충족'}
              </p>
              <p className="mt-1 text-[11px] font-medium text-[#6B7684]">
                {result.verdict === 'disqualified'
                  ? '무주택·소득·자산·중복 중 기준 미충족'
                  : result.overclaimGap > 0
                    ? `감점 미반영 예상 배점 ${result.naiveScore}점`
                    : '세대원 전원 자격 기준 통과'}
              </p>
            </div>

            <div className="rounded-xl border border-[#E5E8EB] bg-white p-3.5">
              <p className="text-xs font-semibold text-[#6B7684]">부적격·중복신청 시 불이익</p>
              <p className="mt-1 text-sm font-bold leading-snug text-[#B91C1C]">
                {result.banDurationText}
              </p>
              <p className="mt-0.5 text-[11px] text-[#6B7684]">
                공공주택 특별법 · LH 모집공고 기준
              </p>
            </div>
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-[#E5E8EB] bg-white p-3.5">
              <p className="text-xs font-semibold text-[#6B7684]">법령 기준 실제 인정 가점</p>
              <p className="tabular-nums mt-1 text-2xl font-extrabold text-[#191F28]">
                {result.verifiedScore}
                <span className="ml-1 text-sm font-semibold text-[#8B95A1]">
                  / {result.scoreScaleMax}점
                </span>
              </p>
              <p className="mt-0.5 text-[11px] font-medium text-[#1B56E8]">
                {result.isHomelessEligible ? '무주택 자격 인정' : '유주택 판정 (무주택 요건 불가)'}
              </p>
            </div>

            <div className="rounded-xl border border-[#E5E8EB] bg-white p-3.5">
              <p className="text-xs font-semibold text-[#6B7684]">흔히 오기입하는 예상 가점</p>
              <p className="tabular-nums mt-1 text-2xl font-extrabold text-[#4E5968]">
                {result.naiveScore}
                <span className="ml-1 text-sm font-semibold text-[#8B95A1]">
                  / {result.scoreScaleMax}점
                </span>
              </p>
              <p className="mt-0.5 text-[11px] font-medium text-[#6B7684]">
                {result.overclaimGap > 0
                  ? `실제보다 +${result.overclaimGap}점 과다 기재 위험`
                  : '실제 인정 점수와 일치'}
              </p>
            </div>

            <div className="rounded-xl border border-[#E5E8EB] bg-white p-3.5">
              <p className="text-xs font-semibold text-[#6B7684]">부적격 시 법정 불이익</p>
              <p className="mt-1 text-sm font-bold leading-snug text-[#B91C1C]">
                {result.banDurationText}
              </p>
              <p className="mt-0.5 text-[11px] text-[#6B7684]">주택공급에 관한 규칙 제58조 제3항</p>
            </div>
          </div>
        )}
      </section>

      {/* 2. What-If Live Recalculation Bar */}
      <section className="rounded-2xl border border-[#DCE6F9] bg-white p-4 shadow-xs sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-[#1B56E8]" aria-hidden="true" />
            <h2 className="text-sm font-bold text-[#191F28]">
              조건 바꿔서 즉시 재검증 (규칙 엔진 시뮬레이션)
            </h2>
          </div>
          {isSimulated && (
            <button
              type="button"
              onClick={onResetSimulation}
              className="inline-flex items-center gap-1 rounded-lg border border-[#B7D4FF] bg-[#EEF4FF] px-2.5 py-1 text-xs font-semibold text-[#0F3CC9] hover:bg-[#DCE9FF]"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              원래 조건 복원
            </button>
          )}
        </div>

        {simulationLabel && (
          <p
            role="status"
            className="mt-2 rounded-lg bg-[#EEF4FF] px-3 py-2 text-xs font-semibold text-[#0F3CC9]"
          >
            시뮬레이션 적용 중: {simulationLabel} — 아래 판정과 근거 조문이 즉시 재계산되었습니다.
          </p>
        )}

        <div className="mt-3 flex flex-wrap gap-2">
          {isPublicRental ? (
            <>
              <button
                type="button"
                onClick={() =>
                  onSimulatePatch(
                    { supplyType: 'private-general' },
                    '공급유형 → 민영주택 일반공급 (60세 부모 무주택 예외 · 부부 동시청약 허용 대비)'
                  )
                }
                className="rounded-xl border border-[#D1D6DB] bg-[#FAFBFD] px-3.5 py-2 text-xs font-semibold text-[#191F28] hover:border-[#1B56E8] hover:bg-[#EEF4FF]"
              >
                민영 일반공급으로 비교하기
              </button>

              {input.birthBonusChildrenCount === 0 && (
                <button
                  type="button"
                  onClick={() =>
                    onSimulatePatch(
                      { birthBonusChildrenCount: 1 },
                      '출산자녀 1명 가산(+10%) 적용 (총자산 37,900만 원 · 자동차 4,996만 원 한도 상향)'
                    )
                  }
                  className="rounded-xl border border-[#D1D6DB] bg-[#FAFBFD] px-3.5 py-2 text-xs font-semibold text-[#191F28] hover:border-[#1B56E8] hover:bg-[#EEF4FF]"
                >
                  출산자녀 1명 가산(+10%) 적용 시 비교
                </button>
              )}

              {input.livingWithParents && input.parentsOwnHouse && (
                <button
                  type="button"
                  onClick={() =>
                    onSimulatePatch(
                      { livingWithParents: false },
                      '유주택 부모님과 세대분리 가정 (공공임대 무주택 요건 충족 비교)'
                    )
                  }
                  className="rounded-xl border border-[#D1D6DB] bg-[#FAFBFD] px-3.5 py-2 text-xs font-semibold text-[#191F28] hover:border-[#1B56E8] hover:bg-[#EEF4FF]"
                >
                  부모님과 세대분리하면?
                </button>
              )}

              {input.duplicateApply !== 'none' && (
                <button
                  type="button"
                  onClick={() =>
                    onSimulatePatch(
                      { duplicateApply: 'none' },
                      '본인 단독 청약으로 조정 (1세대 1주택 중복 무효 해소 비교)'
                    )
                  }
                  className="rounded-xl border border-[#D1D6DB] bg-[#FAFBFD] px-3.5 py-2 text-xs font-semibold text-[#191F28] hover:border-[#1B56E8] hover:bg-[#EEF4FF]"
                >
                  본인 단독 청약으로 조정 시 비교
                </button>
              )}
            </>
          ) : (
            <>
              {input.supplyType === 'private-general' ? (
                <button
                  type="button"
                  onClick={() =>
                    onSimulatePatch(
                      { supplyType: 'elderly-parent-special' },
                      '공급유형 → 노부모부양 특별공급 (60세 예외 미적용 비교)'
                    )
                  }
                  className="rounded-xl border border-[#D1D6DB] bg-[#FAFBFD] px-3.5 py-2 text-xs font-semibold text-[#191F28] hover:border-[#1B56E8] hover:bg-[#EEF4FF]"
                >
                  노부모부양 특공으로 비교하기
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    onSimulatePatch(
                      { supplyType: 'private-general' },
                      '공급유형 → 민영주택 일반공급'
                    )
                  }
                  className="rounded-xl border border-[#D1D6DB] bg-[#FAFBFD] px-3.5 py-2 text-xs font-semibold text-[#191F28] hover:border-[#1B56E8] hover:bg-[#EEF4FF]"
                >
                  민영 일반공급으로 비교하기
                </button>
              )}

              {input.supplyType === 'private-general' &&
                input.livingWithParents &&
                input.parentsOwnHouse && (
                  <button
                    type="button"
                    onClick={() =>
                      onSimulatePatch(
                        { supplyType: 'public-rental-national' },
                        '공급유형 → 공공임대 국민임대주택 (60세 부모 예외 배제 · 소득/자산 심사 비교)'
                      )
                    }
                    className="rounded-xl border border-[#D1D6DB] bg-[#FAFBFD] px-3.5 py-2 text-xs font-semibold text-[#191F28] hover:border-[#1B56E8] hover:bg-[#EEF4FF]"
                  >
                    국민임대(공공임대)로 비교하기
                  </button>
                )}

              {input.livingWithParents && input.parentsOwnHouse && (
                <button
                  type="button"
                  onClick={() =>
                    onSimulatePatch(
                      { parentsOwnHouse: false },
                      '부모님 전원 무주택 가정 (부양가족 가점 변화 비교)'
                    )
                  }
                  className="rounded-xl border border-[#D1D6DB] bg-[#FAFBFD] px-3.5 py-2 text-xs font-semibold text-[#191F28] hover:border-[#1B56E8] hover:bg-[#EEF4FF]"
                >
                  부모님이 무주택이라면? (+가점 비교)
                </button>
              )}

              {input.isHouseholder && input.livingWithParents && (
                <button
                  type="button"
                  onClick={() =>
                    onSimulatePatch(
                      { isHouseholder: false },
                      '신청자가 세대원인 경우 (직계존속 부양가족 제외 비교)'
                    )
                  }
                  className="rounded-xl border border-[#D1D6DB] bg-[#FAFBFD] px-3.5 py-2 text-xs font-semibold text-[#191F28] hover:border-[#1B56E8] hover:bg-[#EEF4FF]"
                >
                  세대원 상태라면?
                </button>
              )}

              {input.duplicateApply === 'other-member' && (
                <button
                  type="button"
                  onClick={() =>
                    onSimulatePatch(
                      { duplicateApply: 'none' },
                      '단독 청약으로 조정 (세대원 중복 부적격 해소 비교)'
                    )
                  }
                  className="rounded-xl border border-[#D1D6DB] bg-[#FAFBFD] px-3.5 py-2 text-xs font-semibold text-[#191F28] hover:border-[#1B56E8] hover:bg-[#EEF4FF]"
                >
                  세대원 중복 취소 시 판정 비교
                </button>
              )}
            </>
          )}
        </div>
      </section>

      {/* 3. Detected Traps */}
      {result.traps.length > 0 && (
        <section className="space-y-3 rounded-2xl border border-[#E5E8EB] bg-white p-5 shadow-xs sm:p-6">
          <h2 className="text-base font-bold text-[#191F28]">
            적발된 부적격 함정 · 주의 사항 ({result.traps.length}건)
          </h2>

          <div className="space-y-3">
            {result.traps.map((trap) => {
              const boxClass =
                trap.severity === 'critical'
                  ? 'border-[#FECACA] bg-[#FEF2F2]'
                  : trap.severity === 'warning'
                    ? 'border-[#FDE68A] bg-[#FFFBEB]'
                    : 'border-[#DCE6F9] bg-[#F5F8FF]';
              const tagClass =
                trap.severity === 'critical'
                  ? 'bg-[#DC2626] text-white'
                  : trap.severity === 'warning'
                    ? 'bg-[#D97706] text-white'
                    : 'bg-[#1B56E8] text-white';
              const tagLabel =
                trap.severity === 'critical'
                  ? '치명 함정'
                  : trap.severity === 'warning'
                    ? isPublicRental
                      ? '주의 사항'
                      : '과다 기재 주의'
                    : '제도 안내';

              return (
                <article key={trap.id} className={`rounded-xl border p-4 ${boxClass}`}>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${tagClass}`}>
                      {tagLabel}
                    </span>
                    <h3 className="text-sm font-bold text-[#191F28]">{trap.title}</h3>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-[#333D4B] sm:text-sm">
                    {trap.summary}
                  </p>
                  <p className="mt-1.5 text-xs font-semibold text-[#191F28]">
                    실제 영향: {trap.impactNote}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {trap.lawIds.map((id) => {
                      const law = LAW_CITATIONS[id];
                      return law ? (
                        <span
                          key={id}
                          className="rounded-md border border-black/10 bg-white/80 px-2 py-0.5 text-[11px] font-medium text-[#4E5968]"
                        >
                          {law.code}
                        </span>
                      ) : null;
                    })}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* 3-B. PDF-Extracted Schedule & Page-Cited Highlights (when notice PDF was parsed) */}
      {hasPdfReference && parsedNotice && (
        <section className="space-y-3 rounded-2xl border border-[#D4E2FA] bg-white p-5 shadow-xs sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <FileSearch className="h-4 w-4 text-[#1B56E8]" aria-hidden="true" />
              <h2 className="text-base font-bold text-[#191F28]">
                공고문 PDF 자동 추출 일정 · 페이지 근거 주의사항
              </h2>
            </div>
            {(parsedNotice.complexName || parsedNotice.housingManageNo) && (
              <span className="tabular-nums text-xs font-semibold text-[#6B7684]">
                {[parsedNotice.complexName, parsedNotice.housingManageNo]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            )}
          </div>

          {parsedNotice.schedule && (
            <div className="rounded-xl border border-[#DCE6F9] bg-[#F7FAFF] p-3.5">
              <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F3CC9]">
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                모집 일정 요약 (순위별 접수일 오접수 주의)
              </p>
              <div className="tabular-nums mt-2 grid grid-cols-1 gap-1.5 text-xs text-[#333D4B] sm:grid-cols-2">
                {parsedNotice.schedule.firstPriorityApply && (
                  <div>
                    <span className="font-semibold text-[#191F28]">1순위 접수:</span>{' '}
                    {parsedNotice.schedule.firstPriorityApply}
                  </div>
                )}
                {parsedNotice.schedule.secondPriorityApply && (
                  <div>
                    <span className="font-semibold text-[#191F28]">2·3순위 접수:</span>{' '}
                    {parsedNotice.schedule.secondPriorityApply}
                  </div>
                )}
                {parsedNotice.schedule.docTargetAnnounce && (
                  <div>
                    <span className="font-semibold text-[#191F28]">서류대상자 발표:</span>{' '}
                    {parsedNotice.schedule.docTargetAnnounce}
                  </div>
                )}
                {parsedNotice.schedule.winnerAnnounce && (
                  <div>
                    <span className="font-semibold text-[#191F28]">예비입주자 당첨발표:</span>{' '}
                    {parsedNotice.schedule.winnerAnnounce}
                  </div>
                )}
              </div>
            </div>
          )}

          {parsedNotice.highlights.length > 0 && (
            <div className="space-y-1.5">
              {parsedNotice.highlights.map((h) => (
                <div
                  key={`${h.page ?? 'x'}-${h.text}`}
                  className="flex items-start gap-2 rounded-lg border border-[#E5E8EB] bg-[#FAFBFD] px-3 py-2 text-xs text-[#333D4B]"
                >
                  <span
                    className={`mt-0.5 shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold ${getNoticeHighlightBadgeClass(
                      h.category
                    )}`}
                  >
                    {h.page ? `p.${h.page}` : '공고'}
                  </span>
                  <span className="leading-snug">{h.text}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* 4. Item-by-Item Breakdown + Statutory Citations */}
      <section className="space-y-3 rounded-2xl border border-[#E5E8EB] bg-white p-5 shadow-xs sm:p-6">
        <div>
          <h2 className="text-base font-bold text-[#191F28]">
            {isPublicRental
              ? '항목별 국민임대 자격·배점 명세 및 근거 조문'
              : '항목별 가점 명세 및 근거 조문'}
          </h2>
          <p className="mt-0.5 text-xs text-[#6B7684]">
            {isPublicRental
              ? 'LH청약플러스 신청 전 대조할 수 있도록 모든 자격·소득·자산·배점 계산에 근거 조문과 공고 페이지를 연결했습니다.'
              : '청약홈 신청 화면에 그대로 대조할 수 있도록 모든 계산에 법령 조문을 연결했습니다.'}
          </p>
        </div>

        <div className="space-y-3">
          {result.breakdowns.map((item) => {
            const isOpen = openLawSection === item.key;
            const statusPill =
              item.status === 'disqualified'
                ? 'bg-[#FEE2E2] text-[#B91C1C]'
                : item.status === 'caution'
                  ? 'bg-[#FEF3C7] text-[#B45309]'
                  : 'bg-[#D1FAE5] text-[#047857]';
            const statusText =
              item.status === 'disqualified'
                ? '부적격 위험'
                : item.status === 'caution'
                  ? '예외·주의'
                  : '인정';

            return (
              <div
                key={item.key}
                className="rounded-xl border border-[#E5E8EB] bg-[#FAFBFD] p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${statusPill}`}>
                        {statusText}
                      </span>
                      <h3 className="text-sm font-bold text-[#191F28]">{item.label}</h3>
                    </div>
                    <p className="mt-1 text-sm font-semibold text-[#1B56E8]">{item.headline}</p>
                  </div>

                  {item.score !== null && item.maxScore !== null && (
                    <div className="tabular-nums rounded-lg border border-[#E5E8EB] bg-white px-3 py-1.5 text-right">
                      <span className="text-lg font-extrabold text-[#191F28]">{item.score}</span>
                      <span className="text-xs font-medium text-[#8B95A1]">
                        {' '}
                        / {item.maxScore}점
                      </span>
                    </div>
                  )}
                </div>

                <ul className="mt-2.5 space-y-1 text-xs leading-relaxed text-[#4E5968]">
                  {item.details.map((line) => (
                    <li key={line} className="flex items-start gap-1.5">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#8B95A1]" />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-3 border-t border-[#E5E8EB] pt-2.5">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenLawSection(isOpen ? null : item.key)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#D1D6DB] bg-white px-3 py-1.5 text-xs font-semibold text-[#333D4B] hover:bg-[#F2F4F6]"
                  >
                    <BookOpen className="h-3.5 w-3.5 text-[#1B56E8]" aria-hidden="true" />
                    {isOpen ? '근거 조문 접기' : `근거 조문 확인 (${item.lawIds.length}건)`}
                  </button>

                  {isOpen && (
                    <div className="mt-2.5 space-y-2">
                      {item.lawIds.map((lawId) => {
                        const law = LAW_CITATIONS[lawId];
                        if (!law) return null;
                        return (
                          <div
                            key={law.id}
                            className="rounded-lg border border-[#DCE6F9] bg-white p-3 text-xs"
                          >
                            <p className="font-bold text-[#0F3CC9]">
                              {law.code} — {law.title}
                            </p>
                            <p className="mt-1 leading-relaxed text-[#4E5968]">{law.detail}</p>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 5. Family / Household Cross-Check Share Link (B4 Viral Loop) */}
      <section className="rounded-2xl border border-[#DCE6F9] bg-[#F5F8FF] p-5 shadow-xs sm:p-6">
        <div className="flex items-start gap-3">
          <Share2 className="mt-0.5 h-5 w-5 shrink-0 text-[#1B56E8]" aria-hidden="true" />
          <div className="flex-1 space-y-2">
            <h2 className="text-base font-bold text-[#191F28]">
              배우자·부모님과 교차 확인하기 (중복 청약·등본·자산 실수 방지)
            </h2>
            <p className="text-xs leading-relaxed text-[#4E5968] sm:text-sm">
              청약 부적격의 30.8%는 세대원 중복 청약, 가점·공공임대 오류 대부분은 부모님
              주택·등본·해외 체류 및 세대원 소득·차량가액 미확인에서 발생합니다. 개인정보 없이 확인
              항목만 담은 링크를 가족에게 보내 교차 검증하세요.
            </p>

            <ul className="space-y-1 rounded-xl border border-[#DCE6F9] bg-white p-3 text-xs text-[#333D4B]">
              {result.familyChecklist.map((check) => (
                <li key={check} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1B56E8]" />
                  <span>{check}</span>
                </li>
              ))}
            </ul>

            <div className="pt-1">
              <button
                type="button"
                onClick={handleGenerateShareLink}
                className="inline-flex items-center gap-2 rounded-xl bg-[#1B56E8] px-4 py-2.5 text-sm font-bold text-white shadow-xs hover:bg-[#1446C4]"
              >
                <Share2 className="h-4 w-4" aria-hidden="true" />
                가족 확인용 체크 링크 만들기
              </button>
            </div>

            {shareUrl && (
              <div className="mt-3 space-y-2.5 rounded-xl border border-[#B7D4FF] bg-white p-3.5">
                <p className="text-xs font-bold text-[#0F3CC9]">
                  교차 확인 링크가 생성되었습니다 (로그인·서버 저장 없이 링크만으로 바로 확인)
                </p>
                <input
                  type="text"
                  readOnly
                  value={shareUrl}
                  placeholder="생성된 가족 교차 확인 링크"
                  className="w-full rounded-lg border border-[#D1D6DB] bg-[#F9FAFB] px-3 py-2 font-mono text-xs text-[#333D4B]"
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#D1D6DB] bg-white px-3 py-2 text-xs font-semibold text-[#191F28] hover:bg-[#F2F4F6]"
                  >
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#059669]" aria-hidden="true" />
                        링크 복사 완료
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        링크 복사하기
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onPreviewFamilyView(sharePayload)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#191F28] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#333D4B]"
                  >
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    가족이 보는 확인 화면 열기
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Bottom Navigation */}
      <div className="flex flex-col gap-2.5 sm:flex-row">
        <button
          type="button"
          onClick={onEditInputs}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#D1D6DB] bg-white px-4 py-3 text-sm font-semibold text-[#333D4B] hover:bg-[#F2F4F6]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          입력 조건 수정하기
        </button>
        <button
          type="button"
          onClick={onStartOver}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#D1D6DB] bg-white px-4 py-3 text-sm font-semibold text-[#333D4B] hover:bg-[#F2F4F6]"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          처음부터 새 공고 점검하기
        </button>
      </div>
    </div>
  );
}
