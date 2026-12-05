import { useRef, useState, type ChangeEvent } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  FileSearch,
  FileText,
  FileUp,
  Loader2,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type { CheongyakInput, SupplyType } from '../engine/types';
import { PRESET_SCENARIOS } from '../engine/presets';
import {
  parseRecruitmentNotice,
  SAMPLE_NOTICE_TEXT,
  type ParsedNoticeHighlight,
  type ParsedNoticeInfo,
} from '../engine/noticeParser';
import {
  extractTextFromPdfArrayBuffer,
  extractTextFromPdfFile,
} from '../engine/pdfExtractor';
import { enhanceNoticeWithGemini } from '../engine/geminiNoticeClient';
import {
  compareSimpleDate,
  formatDurationKorean,
  fullMonthsBetween,
  fullYearsBetween,
  parseDateString,
} from '../engine/dateUtils';
import { ChoiceGroup } from './ChoiceGroup';
import { DateInput } from './DateInput';

export interface ParsedPdfMeta {
  fileName: string;
  pageCount: number;
  isSample: boolean;
  aiEnhanced: boolean;
  aiModel?: string;
}

interface Step1InputProps {
  input: CheongyakInput;
  activePresetId: string | null;
  parsedNotice: ParsedNoticeInfo | null;
  parsedPdfMeta: ParsedPdfMeta | null;
  validationErrors: string[];
  onChange: (patch: Partial<CheongyakInput>) => void;
  onSelectPreset: (presetId: string) => void;
  onApplyParsedNotice: (
    parsed: ParsedNoticeInfo,
    options?: { pdfMeta?: ParsedPdfMeta | null; basePresetId?: string }
  ) => void;
  onNext: () => void;
}

const SAMPLE_LH_PDF_URL = '/samples/lh-hanam-pungsan3-2026.pdf';
const SAMPLE_LH_PDF_NAME = 'lh-hanam-pungsan3-2026.pdf';

function formatSupplyTypeBadge(supplyType?: SupplyType): string {
  if (supplyType === 'public-rental-national') return '공공임대 · 국민임대주택';
  if (supplyType === 'elderly-parent-special') return '노부모부양 특별공급';
  if (supplyType === 'private-general') return '민영주택 일반공급';
  return '유형 미감지';
}

function getHighlightStyle(category: ParsedNoticeHighlight['category']): {
  box: string;
  badge: string;
  label: string;
} {
  switch (category) {
    case 'trap':
      return {
        box: 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]',
        badge: 'bg-[#DC2626] text-white',
        label: '부적격 주의',
      };
    case 'qualification':
      return {
        box: 'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]',
        badge: 'bg-[#D97706] text-white',
        label: '무주택 함정',
      };
    case 'asset':
      return {
        box: 'border-[#C7DAFF] bg-[#F0F5FF] text-[#0F3CC9]',
        badge: 'bg-[#1B56E8] text-white',
        label: '자산 기준',
      };
    case 'schedule':
      return {
        box: 'border-[#E5E8EB] bg-[#F9FAFB] text-[#333D4B]',
        badge: 'bg-[#4E5968] text-white',
        label: '주요 일정',
      };
  }
}

export function Step1Input({
  input,
  activePresetId,
  parsedNotice,
  parsedPdfMeta,
  validationErrors,
  onChange,
  onSelectPreset,
  onApplyParsedNotice,
  onNext,
}: Step1InputProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [showNoticeParser, setShowNoticeParser] = useState(false);
  const [noticeRawText, setNoticeRawText] = useState('');
  const [noticeMessage, setNoticeMessage] = useState<string | null>(null);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [pdfProgress, setPdfProgress] = useState<{
    current: number;
    total: number;
    label: string;
  } | null>(null);

  const activePreset = PRESET_SCENARIOS.find((p) => p.id === activePresetId) ?? null;
  const secondaryPresets = PRESET_SCENARIOS.slice(1, 3);

  const parsedAnnouncement = parseDateString(input.announcementDate);
  const parsedBirth = parseDateString(input.birthDate);
  const parsedSubscription = parseDateString(input.subscriptionDate);
  const parsedMarriage = parseDateString(input.marriageDate);
  const parsedSpouseSubscription = parseDateString(input.spouseSubscriptionDate);

  const announcementBadge =
    parsedNotice?.announcementDate && parsedNotice.announcementDate === input.announcementDate
      ? '공고문 자동 추출'
      : '기준일 적용';

  const birthAfterNotice = Boolean(
    parsedAnnouncement && parsedBirth && compareSimpleDate(parsedBirth, parsedAnnouncement) >= 0
  );
  const birthBadge =
    parsedAnnouncement && parsedBirth
      ? birthAfterNotice
        ? '공고일 이전이어야 함'
        : `공고일 기준 만 ${fullYearsBetween(parsedBirth, parsedAnnouncement)}세`
      : null;

  const subscriptionAfterNotice = Boolean(
    parsedAnnouncement &&
      parsedSubscription &&
      compareSimpleDate(parsedSubscription, parsedAnnouncement) > 0
  );
  const subscriptionBadge =
    parsedAnnouncement && parsedSubscription
      ? subscriptionAfterNotice
        ? '공고일 이전이어야 함'
        : `공고일 기준 가입 ${formatDurationKorean(
            fullMonthsBetween(parsedSubscription, parsedAnnouncement)
          )}`
      : null;

  const marriageAfterNotice = Boolean(
    parsedAnnouncement &&
      parsedMarriage &&
      compareSimpleDate(parsedMarriage, parsedAnnouncement) > 0
  );
  const marriageBadge =
    parsedAnnouncement && parsedMarriage
      ? marriageAfterNotice
        ? '공고일 이전이어야 함'
        : `혼인 경과 ${formatDurationKorean(
            fullMonthsBetween(parsedMarriage, parsedAnnouncement)
          )}`
      : null;

  const spouseSubscriptionBadge =
    parsedAnnouncement &&
    parsedSpouseSubscription &&
    compareSimpleDate(parsedSpouseSubscription, parsedAnnouncement) <= 0
      ? `배우자 가입 ${formatDurationKorean(
          fullMonthsBetween(parsedSpouseSubscription, parsedAnnouncement)
        )}`
      : null;

  const handleParseNoticeText = () => {
    const parsed = parseRecruitmentNotice(noticeRawText);
    if (parsed.extractedNotes.length === 0) {
      setNoticeMessage(
        '공고문에서 날짜(YYYY-MM-DD 또는 YYYY년 M월 D일)나 지역·유형 정보를 찾지 못했습니다.'
      );
      return;
    }
    setPdfError(null);
    onApplyParsedNotice(parsed, { pdfMeta: null });
    setNoticeMessage(`추출 완료: ${parsed.extractedNotes.join(' · ')}`);
  };

  const handleAnalyzeSamplePdf = async () => {
    setPdfError(null);
    setNoticeMessage(null);
    setPdfProgress({ current: 0, total: 0, label: 'LH 샘플 공고 PDF 불러오는 중...' });

    try {
      const response = await fetch(SAMPLE_LH_PDF_URL);
      if (!response.ok) {
        throw new Error(
          `샘플 공고 PDF를 불러오지 못했습니다 (HTTP ${response.status}). 잠시 후 다시 시도해 주세요.`
        );
      }
      const buffer = await response.arrayBuffer();
      const extracted = await extractTextFromPdfArrayBuffer(
        buffer,
        SAMPLE_LH_PDF_NAME,
        (currentPage, totalPages) => {
          setPdfProgress({
            current: currentPage,
            total: totalPages,
            label: `PDF 분석 중... ${currentPage}/${totalPages}페이지`,
          });
        }
      );

      const baseParsed = parseRecruitmentNotice(extracted.fullText, extracted.pages);
      setPdfProgress({
        current: extracted.pageCount,
        total: extracted.pageCount,
        label: '공고 핵심 기준 구조화 중...',
      });
      const enhanced = await enhanceNoticeWithGemini(
        extracted.fullText,
        extracted.pages,
        baseParsed
      );

      onApplyParsedNotice(enhanced.parsed, {
        pdfMeta: {
          fileName: extracted.fileName,
          pageCount: extracted.pageCount,
          isSample: true,
          aiEnhanced: enhanced.aiEnhanced,
          ...(enhanced.model ? { aiModel: enhanced.model } : {}),
        },
        basePresetId: 'lh-national-rental-trap',
      });
    } catch (err) {
      setPdfError(
        err instanceof Error
          ? err.message
          : '샘플 공고 PDF 분석 중 오류가 발생했습니다.'
      );
    } finally {
      setPdfProgress(null);
    }
  };

  const handlePdfFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Reset input value so selecting the same file again still triggers onChange
    event.target.value = '';
    if (!file) return;

    setPdfError(null);
    setNoticeMessage(null);
    setPdfProgress({ current: 0, total: 0, label: 'PDF 파일 읽는 중...' });

    try {
      const extracted = await extractTextFromPdfFile(file, (currentPage, totalPages) => {
        setPdfProgress({
          current: currentPage,
          total: totalPages,
          label: `PDF 분석 중... ${currentPage}/${totalPages}페이지`,
        });
      });

      const baseParsed = parseRecruitmentNotice(extracted.fullText, extracted.pages);
      setPdfProgress({
        current: extracted.pageCount,
        total: extracted.pageCount,
        label: '공고 핵심 기준 구조화 중...',
      });
      const enhanced = await enhanceNoticeWithGemini(
        extracted.fullText,
        extracted.pages,
        baseParsed
      );

      if (
        enhanced.parsed.extractedNotes.length === 0 &&
        enhanced.parsed.highlights.length === 0
      ) {
        setPdfError(
          'PDF 텍스트는 추출되었으나 입주자모집공고의 공고일·지역·자산 기준을 감지하지 못했습니다. 다른 공고문 PDF를 선택하거나 공고문 텍스트를 직접 붙여넣어 주세요.'
        );
        return;
      }

      onApplyParsedNotice(enhanced.parsed, {
        pdfMeta: {
          fileName: extracted.fileName,
          pageCount: extracted.pageCount,
          isSample: false,
          aiEnhanced: enhanced.aiEnhanced,
          ...(enhanced.model ? { aiModel: enhanced.model } : {}),
        },
      });
    } catch (err) {
      setPdfError(
        err instanceof Error
          ? err.message
          : 'PDF 파일을 분석하는 중 오류가 발생했습니다.'
      );
    } finally {
      setPdfProgress(null);
    }
  };

  const progressPercent =
    pdfProgress && pdfProgress.total > 0
      ? Math.min(100, Math.round((pdfProgress.current / pdfProgress.total) * 100))
      : 20;

  return (
    <div className="space-y-5">
      {/* Hero + Quick-Start Presets */}
      <section className="rounded-2xl border border-[#DCE6F9] bg-gradient-to-br from-[#FFFFFF] via-[#F7FAFF] to-[#EEF4FF] p-5 shadow-xs sm:p-6">
        <div className="space-y-2">
          <p className="inline-flex items-center gap-1.5 text-xs font-bold tracking-tight text-[#1B56E8]">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            청약홈 가점 계산기가 잡아주지 못하는 부적격 함정 사전 검증
          </p>
          <h1 className="text-xl font-bold tracking-tight text-[#191F28] sm:text-2xl">
            청약 신청 전, 가점·무주택·공공임대 오류를 1분 만에 걸러냅니다
          </h1>
          <p className="text-sm leading-relaxed text-[#4E5968]">
            LLM 추측이 아닌{' '}
            <strong className="font-semibold text-[#191F28]">
              주택공급에 관한 규칙(제53조·별표 1) · LH 국민임대 공고 기준
            </strong>{' '}
            규칙 엔진이 공고일 기준으로 항목별 인정 여부와 근거 조문을 판정합니다.
          </p>
        </div>

        {/* 1순위 대표 예시 버튼 + 보조 예시 2개 */}
        <div className="mt-4 space-y-2.5">
          <button
            type="button"
            onClick={() => onSelectPreset(PRESET_SCENARIOS[0].id)}
            className="flex w-full items-center justify-between gap-3 rounded-xl bg-[#1B56E8] px-4 py-3.5 text-left text-white shadow-sm transition-colors hover:bg-[#1446C4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B56E8]"
          >
            <span className="space-y-0.5">
              <span className="block text-sm font-bold sm:text-[15px]">
                함정 사례 예시로 체험하기 (62세 유주택 부모님과 동거)
              </span>
              <span className="block text-xs text-[#D6E4FF]">
                {PRESET_SCENARIOS[0].shortDesc}
              </span>
            </span>
            <ArrowRight className="h-5 w-5 shrink-0" aria-hidden="true" />
          </button>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {secondaryPresets.map((preset) => {
              const selected = activePresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => onSelectPreset(preset.id)}
                  className={`rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                    selected
                      ? 'border-[#1B56E8] bg-[#EEF4FF] text-[#0F3CC9]'
                      : 'border-[#DCE4F0] bg-white text-[#333D4B] hover:border-[#9EB8F5]'
                  }`}
                >
                  <span className="block text-[11px] font-bold text-[#1B56E8]">{preset.badge}</span>
                  <span className="mt-0.5 block text-xs font-semibold leading-snug text-[#191F28]">
                    {preset.title}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {activePreset && (
          <div
            role="status"
            className="mt-3.5 flex items-start gap-2 rounded-xl border border-[#B7D4FF] bg-white px-3.5 py-2.5 text-xs text-[#191F28]"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#1B56E8]" aria-hidden="true" />
            <div>
              <p className="font-semibold text-[#0F3CC9]">
                예시 불러오기 완료: {activePreset.title}
              </p>
              <p className="mt-0.5 text-[#4E5968]">
                핵심 검증 포인트: {activePreset.trapHighlight}. 아래 입력 값을 확인하고{' '}
                <strong className="font-semibold text-[#191F28]">다음 단계</strong>로 이동하세요.
              </p>
            </div>
          </div>
        )}
      </section>

      {/* Dedicated Client-Side PDF Auto-Analysis Card */}
      <section className="rounded-2xl border border-[#D4E2FA] bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#EEF4FF] text-[#1B56E8]">
              <FileSearch className="h-4 w-4" aria-hidden="true" />
            </span>
            <h2 className="text-sm font-bold text-[#191F28] sm:text-[15px]">
              입주자모집공고 PDF 자동 분석
            </h2>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full border border-[#D1FAE5] bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-semibold text-[#047857]">
            <ShieldCheck className="h-3 w-3" aria-hidden="true" />
            브라우저 내 PDF 추출 · 키 없이 즉시 동작
          </span>
        </div>

        <p className="mt-2 text-xs leading-relaxed text-[#4E5968]">
          LH 국민임대·민영 입주자모집공고 PDF를 업로드하거나 아래 실제 LH 공고 샘플 버튼 한 번으로
          공고일·주택관리번호·소득/총자산/자동차 한도·일정·핵심 부적격 함정을 자동 추출해 폼에
          세팅합니다.
        </p>

        {/* Dual Path: One-Click Real Sample PDF + Real Local PDF File Upload */}
        <div className="mt-3.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            disabled={pdfProgress !== null}
            onClick={handleAnalyzeSamplePdf}
            className="flex items-center justify-between gap-2.5 rounded-xl border border-[#0F3CC9] bg-[#0F3CC9] px-4 py-3 text-left text-white shadow-xs transition-colors hover:bg-[#0B2E9B] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B56E8]"
          >
            <span className="space-y-0.5">
              <span className="block text-xs font-bold leading-snug sm:text-[13px]">
                실제 LH 국민임대 공고 PDF(하남풍산3단지) 분석 체험하기
              </span>
              <span className="block text-[11px] text-[#CFE0FF]">
                실제 PDF 실시간 파싱 + 국민임대 3중 함정 즉시 세팅
              </span>
            </span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </button>

          <div className="relative">
            <input
              ref={fileInputRef}
              id="pdfNoticeFile"
              type="file"
              accept=".pdf,application/pdf"
              placeholder="입주자모집공고 PDF 파일 선택"
              aria-label="입주자모집공고 PDF 파일 선택"
              onChange={handlePdfFileChange}
              className="sr-only"
            />
            <button
              type="button"
              disabled={pdfProgress !== null}
              onClick={() => fileInputRef.current?.click()}
              className="flex h-full w-full items-center justify-between gap-2.5 rounded-xl border border-dashed border-[#9EB8F5] bg-[#F7FAFF] px-4 py-3 text-left text-[#191F28] transition-colors hover:border-[#1B56E8] hover:bg-[#EEF4FF] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B56E8]"
            >
              <span className="space-y-0.5">
                <span className="block text-xs font-bold leading-snug text-[#0F3CC9] sm:text-[13px]">
                  PDF 파일 선택 (최대 100페이지 · 브라우저 내 처리)
                </span>
                <span className="block text-[11px] text-[#4E5968]">
                  내 PC의 LH·SH·청약홈 공고문 .pdf 직접 분석
                </span>
              </span>
              <FileUp className="h-4 w-4 shrink-0 text-[#1B56E8]" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Live PDF Extraction Progress */}
        {pdfProgress && (
          <div
            role="status"
            className="mt-3 rounded-xl border border-[#DCE6F9] bg-[#F5F8FF] p-3"
          >
            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#0F3CC9]">
              <span className="inline-flex items-center gap-1.5">
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                {pdfProgress.label}
              </span>
              {pdfProgress.total > 0 && (
                <span className="tabular-nums">{progressPercent}%</span>
              )}
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#DCE6F9]">
              <div
                className="h-full rounded-full bg-[#1B56E8] transition-all duration-200"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        )}

        {/* Clear Korean PDF Error Display */}
        {pdfError && (
          <div
            role="alert"
            className="mt-3 flex items-start gap-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs text-[#991B1B]"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" aria-hidden="true" />
            <p className="leading-relaxed">{pdfError}</p>
          </div>
        )}

        {/* Parsed PDF / Notice Summary Card */}
        {parsedNotice && (
          <div
            role="status"
            className="mt-4 space-y-3 rounded-xl border border-[#C7DAFF] bg-[#F8FBFF] p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE6F9] pb-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 rounded-md bg-[#1B56E8] px-2 py-0.5 text-[11px] font-bold text-white">
                  <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                  PDF 자동 추출 결과 요약
                </span>
                <span className="rounded-md bg-[#E8F2FF] px-2 py-0.5 text-[11px] font-bold text-[#0F3CC9]">
                  {formatSupplyTypeBadge(parsedNotice.supplyType)}
                </span>
                {parsedPdfMeta?.aiEnhanced ? (
                  <span className="inline-flex items-center gap-1 rounded-md border border-[#C7D2FE] bg-[#EEF2FF] px-2 py-0.5 text-[11px] font-bold text-[#4338CA]">
                    <Sparkles className="h-3 w-3" aria-hidden="true" />
                    Gemini AI 보강 분석 · 최종 판정은 규칙 엔진
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-md border border-[#D1FAE5] bg-[#ECFDF5] px-2 py-0.5 text-[11px] font-semibold text-[#047857]">
                    <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                    규칙 엔진 로컬 분석 (키 없이 동작)
                  </span>
                )}
              </div>
              {parsedPdfMeta && (
                <span className="tabular-nums text-[11px] font-medium text-[#6B7684]">
                  {parsedPdfMeta.fileName} · {parsedPdfMeta.pageCount}페이지 분석 완료
                </span>
              )}
            </div>

            {/* Extracted Key Metadata Tiles */}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div className="rounded-lg border border-[#E5E8EB] bg-white p-2.5">
                <p className="text-[11px] font-medium text-[#6B7684]">단지명 · 공고명</p>
                <p className="mt-0.5 text-xs font-bold leading-snug text-[#191F28] break-keep">
                  {parsedNotice.complexName || parsedNotice.noticeTitle || '감지됨'}
                </p>
              </div>
              <div className="rounded-lg border border-[#E5E8EB] bg-white p-2.5">
                <p className="text-[11px] font-medium text-[#6B7684]">주택관리번호</p>
                <p className="tabular-nums mt-0.5 text-xs font-bold text-[#191F28]">
                  {parsedNotice.housingManageNo || '미기재'}
                </p>
              </div>
              <div className="rounded-lg border border-[#E5E8EB] bg-white p-2.5">
                <p className="text-[11px] font-medium text-[#6B7684]">공고 기준일</p>
                <p className="tabular-nums mt-0.5 text-xs font-bold text-[#1B56E8]">
                  {parsedNotice.announcementDate || '미감지'}
                </p>
              </div>
              <div className="rounded-lg border border-[#E5E8EB] bg-white p-2.5">
                <p className="text-[11px] font-medium text-[#6B7684]">
                  {parsedNotice.totalAssetLimitManwon || parsedNotice.carValueLimitManwon
                    ? '총자산 · 자동차 한도'
                    : '주거전용면적'}
                </p>
                <p className="tabular-nums mt-0.5 text-xs font-bold text-[#191F28]">
                  {parsedNotice.totalAssetLimitManwon || parsedNotice.carValueLimitManwon
                    ? `${
                        parsedNotice.totalAssetLimitManwon
                          ? `${parsedNotice.totalAssetLimitManwon.toLocaleString('ko-KR')}만 원`
                          : '-'
                      } / ${
                        parsedNotice.carValueLimitManwon
                          ? `${parsedNotice.carValueLimitManwon.toLocaleString('ko-KR')}만 원`
                          : '-'
                      }`
                    : parsedNotice.exclusiveAreaSqm
                      ? `${parsedNotice.exclusiveAreaSqm}㎡`
                      : '일반 기준 적용'}
                </p>
              </div>
            </div>

            {/* Extracted Income Table Preview (1~4인) */}
            {parsedNotice.incomeLimits && parsedNotice.incomeLimits.length > 0 && (
              <div className="rounded-lg border border-[#E5E8EB] bg-white px-3 py-2 text-[11px] text-[#333D4B]">
                <p className="font-bold text-[#191F28]">
                  추출된 월평균소득 기준 ({parsedNotice.incomeLimits.length}개 가구 구간 자동 반영)
                  {parsedNotice.exclusiveAreaSqm ? ` · 전용 ${parsedNotice.exclusiveAreaSqm}㎡` : ''}
                </p>
                <div className="tabular-nums mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[#4E5968]">
                  {parsedNotice.incomeLimits.slice(0, 4).map((row) => (
                    <span key={row.householdSize}>
                      <strong className="text-[#191F28]">{row.householdSize}인</strong>{' '}
                      {row.householdSize === 1 && row.limit90
                        ? `90% ${row.limit90.toLocaleString('ko-KR')}원`
                        : row.householdSize === 2 && row.limit80
                          ? `80% ${row.limit80.toLocaleString('ko-KR')}원`
                          : `70% ${row.limit70.toLocaleString('ko-KR')}원`}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Extracted Schedule */}
            {parsedNotice.schedule && (
              <div className="rounded-lg border border-[#E5E8EB] bg-white px-3 py-2 text-[11px] text-[#333D4B]">
                <p className="inline-flex items-center gap-1 font-bold text-[#191F28]">
                  <Calendar className="h-3.5 w-3.5 text-[#1B56E8]" aria-hidden="true" />
                  추출된 모집 일정
                </p>
                <div className="tabular-nums mt-1 grid grid-cols-1 gap-1 text-[#4E5968] sm:grid-cols-2">
                  {parsedNotice.schedule.firstPriorityApply && (
                    <span>1순위 접수: {parsedNotice.schedule.firstPriorityApply}</span>
                  )}
                  {parsedNotice.schedule.secondPriorityApply && (
                    <span>2·3순위 접수: {parsedNotice.schedule.secondPriorityApply}</span>
                  )}
                  {parsedNotice.schedule.docTargetAnnounce && (
                    <span>서류대상자 발표: {parsedNotice.schedule.docTargetAnnounce}</span>
                  )}
                  {parsedNotice.schedule.winnerAnnounce && (
                    <span>예비입주자 당첨발표: {parsedNotice.schedule.winnerAnnounce}</span>
                  )}
                </div>
              </div>
            )}

            {/* Page-Cited Critical Notice Highlights */}
            {parsedNotice.highlights.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-bold text-[#191F28]">
                  공고문 핵심 부적격 주의사항 ({parsedNotice.highlights.length}건 자동 추출)
                </p>
                <div className="space-y-1.5">
                  {parsedNotice.highlights.map((item) => {
                    const style = getHighlightStyle(item.category);
                    return (
                      <div
                        key={`${item.page ?? 'x'}-${item.text}`}
                        className={`flex items-start gap-2 rounded-lg border px-2.5 py-2 text-[11px] leading-snug ${style.box}`}
                      >
                        <span
                          className={`mt-0.5 shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold ${style.badge}`}
                        >
                          {item.page ? `p.${item.page}` : style.label}
                        </span>
                        <span className="font-medium">{item.text}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Secondary Collapsible Text Paste Fallback */}
        <div className="mt-4 border-t border-[#F2F4F6] pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs text-[#6B7684]">
              <FileText className="h-3.5 w-3.5 text-[#8B95A1]" aria-hidden="true" />
              <span>PDF가 없거나 일부만 복사한 경우: 공고문 텍스트 직접 붙여넣기</span>
            </div>
            <button
              type="button"
              aria-expanded={showNoticeParser}
              onClick={() => setShowNoticeParser((prev) => !prev)}
              className="rounded-lg border border-[#D1D6DB] bg-[#F9FAFB] px-3 py-1.5 text-xs font-semibold text-[#333D4B] hover:bg-[#F2F4F6]"
            >
              {showNoticeParser ? '공고문 입력 닫기' : '공고문 붙여넣기 열기'}
            </button>
          </div>

          {showNoticeParser && (
            <div className="mt-3 space-y-2.5">
              <textarea
                rows={4}
                value={noticeRawText}
                onChange={(e) => setNoticeRawText(e.target.value)}
                placeholder="입주자모집공고문 텍스트를 붙여넣으세요 (예: 입주자모집공고일 2026년 12월 5일, 서울 마포구 민영주택 일반공급)"
                className="w-full rounded-xl border border-[#D1D6DB] bg-[#FAFBFD] px-3.5 py-2.5 text-sm text-[#191F28] placeholder:text-[#8B95A1] focus:border-[#1B56E8] focus:bg-white focus:outline-none"
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setNoticeRawText(SAMPLE_NOTICE_TEXT)}
                  className="rounded-lg border border-[#D1D6DB] bg-white px-3 py-2 text-xs font-semibold text-[#333D4B] hover:bg-[#F2F4F6]"
                >
                  예시 공고문 채우기
                </button>
                <button
                  type="button"
                  onClick={handleParseNoticeText}
                  className="rounded-lg bg-[#191F28] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#333D4B]"
                >
                  공고일·지역·유형 자동 추출
                </button>
              </div>
              {noticeMessage && (
                <p className="rounded-lg bg-[#F0F5FF] px-3 py-2 text-xs font-medium text-[#0F3CC9]">
                  {noticeMessage}
                </p>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Main Step 1 Form Card */}
      <section className="space-y-6 rounded-2xl border border-[#E5E8EB] bg-white p-5 shadow-xs sm:p-6">
        <div className="border-b border-[#F2F4F6] pb-3">
          <h2 className="text-base font-bold text-[#191F28]">1단계. 공고 기준일 및 기본 정보</h2>
          <p className="mt-0.5 text-xs text-[#6B7684]">
            만 나이·무주택기간·통장 가입기간·자격 기준은 모두{' '}
            <strong className="text-[#333D4B]">입주자모집공고일</strong>을 기준으로 정확히
            계산됩니다.
          </p>
        </div>

        {/* 공고 정보 */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <DateInput
            id="announcementDate"
            label="입주자모집공고일"
            value={input.announcementDate}
            onChange={(v) => onChange({ announcementDate: v })}
            placeholder="공고일 예: 2026-12-05 (숫자 8자리 가능)"
            helperBadge={announcementBadge}
          />

          <DateInput
            id="birthDate"
            label="신청자 생년월일"
            value={input.birthDate}
            onChange={(v) => onChange({ birthDate: v })}
            placeholder="생년월일 예: 1994-05-10 (숫자 8자리 가능)"
            helperBadge={birthBadge}
            helperBadgeTone={birthAfterNotice ? 'amber' : 'blue'}
          />
        </div>

        <ChoiceGroup
          label="청약 공급 유형"
          columns={3}
          value={input.supplyType}
          onChange={(v) => onChange({ supplyType: v })}
          options={[
            {
              value: 'private-general',
              label: '민영주택 일반공급 (가점제)',
              hint: '60세 부모 예외 · 배우자 통장 합산',
            },
            {
              value: 'elderly-parent-special',
              label: '노부모부양 특별공급',
              hint: '60세 부모 주택 예외 미적용',
            },
            {
              value: 'public-rental-national',
              label: '공공임대 · 국민임대주택',
              hint: '소득·자산 심사 · 60세/소형 예외 배제',
            },
          ]}
        />

        <ChoiceGroup
          label="공급 지역"
          columns={3}
          value={input.region}
          onChange={(v) => onChange({ region: v })}
          options={[
            { value: 'metro', label: '수도권 · 규제지역', hint: '부적격 시 1년 제한' },
            { value: 'non-metro', label: '비수도권 (비규제)', hint: '부적격 시 6개월 제한' },
            { value: 'shrinking', label: '위축지역', hint: '부적격 시 3개월 제한' },
          ]}
        />

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <ChoiceGroup
            label="혼인 상태"
            value={input.maritalStatus}
            onChange={(v) => onChange({ maritalStatus: v })}
            options={[
              { value: 'single', label: '미혼' },
              { value: 'married', label: '기혼 (혼인신고 완료)' },
            ]}
          />

          <ChoiceGroup
            label="주민등록등본상 세대주 여부"
            value={input.isHouseholder}
            onChange={(v) => onChange({ isHouseholder: v })}
            options={[
              { value: true, label: '본인이 세대주' },
              { value: false, label: '세대원' },
            ]}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <DateInput
            id="subscriptionDate"
            label="본인 청약통장 최초 가입일"
            value={input.subscriptionDate}
            onChange={(v) => onChange({ subscriptionDate: v })}
            placeholder="가입일 예: 2011-05-07 (숫자 8자리 20110507 가능)"
            helperBadge={subscriptionBadge}
            helperBadgeTone={subscriptionAfterNotice ? 'amber' : 'blue'}
          />

          {input.maritalStatus === 'married' && (
            <DateInput
              id="marriageDate"
              label="혼인신고일"
              value={input.marriageDate}
              onChange={(v) => onChange({ marriageDate: v })}
              placeholder="혼인신고일 예: 2024-04-01 (숫자 8자리 가능)"
              helperBadge={marriageBadge}
              helperBadgeTone={marriageAfterNotice ? 'amber' : 'blue'}
            />
          )}
        </div>

        {input.maritalStatus === 'married' && (
          <DateInput
            id="spouseSubscriptionDate"
            label="배우자 청약통장 최초 가입일 (선택 · 민영 합산 시 최대 +3점)"
            value={input.spouseSubscriptionDate}
            onChange={(v) => onChange({ spouseSubscriptionDate: v })}
            placeholder="배우자 가입일 예: 2021-06-15 (없으면 비움)"
            helperBadge={spouseSubscriptionBadge}
          />
        )}

        <ChoiceGroup
          label="본인·배우자 주택(분양권·입주권 포함) 보유 이력"
          value={input.ownHousingHistory}
          onChange={(v) => onChange({ ownHousingHistory: v })}
          options={[
            { value: 'never', label: '무주택 (보유 이력 없음)' },
            { value: 'disposed', label: '과거 소유 후 처분 완료', hint: '처분일 기준 재기산 확인' },
            {
              value: 'small-low-price',
              label: '소형·저가주택 1채 보유 중',
              hint: '제53조 9호 면적·공시가격 검증',
            },
            {
              value: 'rural-old-exempt',
              label: '비도시 면 지역 노후·상속 단독주택',
              hint: '제53조 2호 예외 확인',
            },
            { value: 'regular-owned', label: '일반 주택·분양권 보유 중', hint: '유주택 판정 대상' },
          ]}
        />

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <ChoiceGroup
            label="직계존속(부모님) 동일 주민등록등본 동거 여부"
            value={input.livingWithParents}
            onChange={(v) => onChange({ livingWithParents: v })}
            options={[
              { value: true, label: '부모님과 같은 등본에 등재' },
              { value: false, label: '부모님과 세대 분리 (별도 등본)' },
            ]}
          />

          <ChoiceGroup
            label="같은 등본의 미혼 자녀 수 (만 30세 미만)"
            columns={4}
            value={input.unmarriedChildrenUnder30}
            onChange={(v) => onChange({ unmarriedChildrenUnder30: v })}
            options={[
              { value: 0, label: '0명' },
              { value: 1, label: '1명' },
              { value: 2, label: '2명' },
              { value: 3, label: '3명' },
            ]}
          />
        </div>

        {validationErrors.length > 0 && (
          <div
            role="alert"
            className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3.5 text-xs text-[#991B1B]"
          >
            <div className="flex items-center gap-1.5 font-bold">
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              입력 값을 먼저 확인해 주세요
            </div>
            <ul className="mt-1.5 list-disc space-y-1 pl-5">
              {validationErrors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="pt-2">
          <button
            type="button"
            onClick={onNext}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#1B56E8] px-5 py-3.5 text-base font-bold text-white shadow-sm transition-colors hover:bg-[#1446C4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B56E8]"
          >
            다음: 숨은 부적격 변수 확인하기
            <ArrowRight className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </section>
    </div>
  );
}
