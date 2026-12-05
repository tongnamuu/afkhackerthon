"use client";

import React, { useState, useRef, useEffect } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileText,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Upload,
} from "lucide-react";
import { extractTextFromPdf } from "@/lib/pdf/pdfExtractor";
import { TRAP_PRESETS } from "@/lib/regulations/housingRules";
import { RecommendedSubscription } from "@/lib/recommendation/applyhomeParser";
import type { AnnouncementRegion } from "@/lib/evaluator/cheongyakEvaluator";

interface ParentFormRow {
  relation: "FATHER" | "MOTHER";
  label: string;
  since: string; // 같은 등본에 오른 날 (부모님마다 기간이 다를 때만 사용)
  age: string;
  hasHouse: boolean;
  abroadOver90Days: boolean;
}

// 기획안 ver3 예시 사례: 아버지(63세) 명의 아파트 1채, 어머니 61세
const EXAMPLE_PARENTS: ParentFormRow[] = [
  { relation: "FATHER", label: "아버지", age: "63", hasHouse: true, abroadOver90Days: false, since: "" },
  { relation: "MOTHER", label: "어머니", age: "61", hasHouse: false, abroadOver90Days: false, since: "" },
];

const toggleClass = (active: boolean) =>
  `py-2.5 px-3 rounded-xl border text-[14px] font-medium transition-colors ${
    active
      ? "border-[#0050d9] bg-[#e8f2ff] text-[#0050d9] font-bold"
      : "border-[var(--line)] bg-[var(--surface)] text-[var(--fg)] hover:bg-[var(--chip)]"
  }`;

const REGION_OPTIONS: { value: AnnouncementRegion; label: string }[] = [
  { value: "METROPOLITAN", label: "수도권" },
  { value: "NON_METROPOLITAN", label: "수도권 밖" },
  { value: "NON_METRO_OVERHEATED", label: "수도권 밖 투기과열·청약과열" },
  { value: "DEPRESSED_AREA", label: "위축지역" },
];

const monthsSince = (from: string, to: string): number => {
  const [fy, fm] = from.split("-").map(Number);
  const [ty, tm] = to.split("-").map(Number);
  if (!fy || !ty) return 0;
  return (ty - fy) * 12 + (tm - fm);
};

export function MainChecker() {
  // Stepper State (1: 공고 정보, 2: 내 상황, 3: 점검 결과)
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3>(1);
  const [loading, setLoading] = useState<boolean>(false);
  const [loadingMsg, setLoadingMsg] = useState<string>("");
  const [pdfLoading, setPdfLoading] = useState<boolean>(false);
  const [pdfProgressText, setPdfProgressText] = useState<string>("");

  // 공고 정보 상태
  const [announcementText, setAnnouncementText] = useState<string>("");
  const [announcementName, setAnnouncementName] = useState<string>("힐스테이트 올림픽파크");
  const [announcementDate, setAnnouncementDate] = useState<string>("2026-12-05");
  const [region, setRegion] = useState<AnnouncementRegion>("METROPOLITAN");
  const [isPublicRentalNotice, setIsPublicRentalNotice] = useState<boolean>(false);
  const [publicRentalNoticeMsg, setPublicRentalNoticeMsg] = useState<string>("");

  // 사용자 상황 상태
  const [birthDate, setBirthDate] = useState<string>("1990-04-15");
  const [isHouseholder, setIsHouseholder] = useState<boolean>(true);
  const [isMarried, setIsMarried] = useState<boolean>(false);
  const [marriageDate, setMarriageDate] = useState<string>("");
  const [hasOwnHouse, setHasOwnHouse] = useState<boolean>(false);
  const [spouseHasHouse, setSpouseHasHouse] = useState<boolean>(false);
  const [bankbookJoinDate, setBankbookJoinDate] = useState<string>("2014-03-01");
  const [spouseBankbookJoinDate, setSpouseBankbookJoinDate] = useState<string>("");

  // 부모님(직계존속) 관련 상태
  const [hasParent, setHasParent] = useState<boolean>(true);
  const [parentResidenceYears, setParentResidenceYears] = useState<string>("5");
  const [parents, setParents] = useState<ParentFormRow[]>(EXAMPLE_PARENTS);
  const [childCount, setChildCount] = useState<string>("0");
  const [perParentPeriod, setPerParentPeriod] = useState<boolean>(false);
  const [soldHouse, setSoldHouse] = useState<boolean>(false);
  const [soldDate, setSoldDate] = useState<string>("");
  // 가족이 보낸 확인 링크로 들어왔을 때 확인할 항목 (서버 저장 없이 URL 쿼리로만 받는다)
  const [sharedChecks, setSharedChecks] = useState<string[]>([]);
  const [shareMsg, setShareMsg] = useState<string>("");

  useEffect(() => {
    const raw = new URLSearchParams(window.location.search).get("check");
    if (!raw) return;
    try {
      const items = JSON.parse(raw);
      if (Array.isArray(items)) setSharedChecks(items.filter((it) => typeof it === "string").slice(0, 5));
    } catch {
      // 잘못된 링크는 무시하고 일반 화면을 보여 준다
    }
  }, []);

  const handleShareChecks = async () => {
    const items: string[] = (reportData?.result?.traps || [])
      .filter((it: any) => it.level !== "INFO")
      .map((it: any) => it.title);
    const link = `${window.location.origin}/?check=${encodeURIComponent(JSON.stringify(items))}`;
    try {
      await navigator.clipboard.writeText(link);
      setShareMsg("링크를 복사했어요. 배우자나 부모님에게 보내 주세요.");
    } catch {
      setShareMsg(link);
    }
  };

  const handleStartOwnCheck = () => {
    window.history.replaceState(null, "", window.location.pathname);
    setSharedChecks([]);
  };

  // 결과 상태
  const [reportData, setReportData] = useState<any>(null);
  const [openLawDetail, setOpenLawDetail] = useState<boolean>(false);

  // 추천 공고 상태
  const [recommendations, setRecommendations] = useState<RecommendedSubscription[]>([]);
  const [recommendNoticeText, setRecommendNoticeText] = useState<string>("청약홈 기준");
  const [recommendLoading, setRecommendLoading] = useState<boolean>(false);
  const [recommendRegion, setRecommendRegion] = useState<string>("전체");
  const [recommendError, setRecommendError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // 1. "예시로 체험하기" (기획안 예시 사례 3번 자동 채움 및 즉시 체험)
  const handleLoadExample = () => {
    // 기획안 ver3 예시 사례 (정답 33점)
    setAnnouncementName("올림픽파크 포레온 (예시)");
    setAnnouncementDate("2026-12-01");
    setRegion("METROPOLITAN");
    setIsPublicRentalNotice(false);
    setPublicRentalNoticeMsg("");
    setAnnouncementText("올림픽파크 포레온 입주자모집공고일 2026-12-01, 공급위치 서울특별시 강동구 둔촌동, 민영주택 일반공급");

    // 1990-04-15생 미혼 세대주, 주택 이력 없음 -> 무주택 6년 7개월 14점
    setBirthDate("1990-04-15");
    setIsHouseholder(true);
    setIsMarried(false);
    setMarriageDate("");
    setHasOwnHouse(false);
    setSpouseHasHouse(false);
    // 통장 최초 가입 2014-03-01 -> 12년 9개월 14점
    setBankbookJoinDate("2014-03-01");
    setSpouseBankbookJoinDate("");

    // 부모와 2021-01부터 같은 등본, 아버지 집 소유 -> 부양가족 0명 5점 (부모 2명 넣으면 43점 오류)
    setHasParent(true);
    setParentResidenceYears("5");
    setParents(EXAMPLE_PARENTS);
    setChildCount("0");
    setPerParentPeriod(false);
    setSoldHouse(false);
    setSoldDate("");

    // 2단계로 부드럽게 안내
    setCurrentStep(2);
  };

  // 2. 공고문 PDF 파일 업로드 및 클라이언트 파싱
  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setPdfLoading(true);
    setPdfProgressText("PDF를 읽고 있어요");

    try {
      const result = await extractTextFromPdf(file, (current, total) => {
        setPdfProgressText(`PDF 읽는 중 (${current}/${total}쪽)`);
      });

      setAnnouncementText(result.sampledText);

      if (result.isPublicRental) {
        setIsPublicRentalNotice(true);
        setPublicRentalNoticeMsg(
          result.publicRentalMessage ||
            "공공임대 공고는 가점제로 뽑지 않아 점검할 수 없어요. 소득·자산 기준과 순위는 공고문과 마이홈에서 확인해요."
        );
      } else {
        setIsPublicRentalNotice(false);
        setPublicRentalNoticeMsg("");
      }

      // 서버 LLM/폴백 파서 호출
      const res = await fetch("/api/parse-announcement", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: result.sampledText }),
      });
      const data = await res.json();
      if (data.success && data.data) {
        setAnnouncementDate(data.data.announcementDate || "2026-12-05");
        setRegion(data.data.region || "METROPOLITAN");
        setAnnouncementName(data.data.announcementName || file.name.replace(/\.[^/.]+$/, ""));
        if (data.data.isPublicRental) {
          setIsPublicRentalNotice(true);
          setPublicRentalNoticeMsg(data.data.publicRentalMessage);
        }
      }
    } catch (err: any) {
      alert(err.message || "PDF에서 글자를 읽지 못했어요. 공고문 내용을 복사해 붙여넣어 주세요.");
    } finally {
      setPdfLoading(false);
      setPdfProgressText("");
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  // 3. 점검하기 실행
  const handleEvaluate = async () => {
    // 공공임대 공고인 경우 가점 계산 차단 및 안내
    if (isPublicRentalNotice) {
      setCurrentStep(3);
      setReportData({
        isPublicRental: true,
        publicRentalMessage:
          publicRentalNoticeMsg ||
          "공공임대 공고는 가점제로 뽑지 않아 점검할 수 없어요. 소득·자산 기준과 순위는 공고문과 마이홈에서 확인해요.",
      });
      return;
    }

    setLoading(true);
    setLoadingMsg("점검하고 있어요");

    try {
      const residenceYears = parseInt(parentResidenceYears, 10) || 0;
      const unmarriedChildren = Math.max(0, parseInt(childCount, 10) || 0);

      const payload = {
        mode: "MANUAL",
        manualInput: {
          announcementDate,
          region,
          birthDate,
          isHouseholder,
          isMarried,
          marriageDate: isMarried ? marriageDate : undefined,
          hasOwnHouse,
          spouseHasHouse: isMarried ? spouseHasHouse : false,
          homelessSinceDate: soldHouse && soldDate ? soldDate : null,
          bankbookJoinDate,
          spouseBankbookJoinDate: isMarried && spouseBankbookJoinDate ? spouseBankbookJoinDate : undefined,
          parents: hasParent
            ? parents.map((it) => ({
                relation: it.relation,
                age: parseInt(it.age, 10) || 0,
                hasHouse: it.hasHouse,
                registeredSameAddressYears: perParentPeriod
                  ? monthsSince(it.since, announcementDate) / 12
                  : residenceYears,
                continuousAbroadStayOver90Days: it.abroadOver90Days,
              }))
            : [],
          children: Array.from({ length: unmarriedChildren }, () => ({
            age: 10,
            isMarried: false,
            registeredSameAddress: true,
            continuousAbroadStayOver90Days: false,
          })),
        },
      };

      const res = await fetch("/api/evaluate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (data.success && data.result) {
        setReportData(data);
        setCurrentStep(3);
        // 추천 공고 로드
        fetchActiveSubscriptions(data.result);
      } else {
        alert(data.error || "점검하지 못했어요. 다시 시도해 주세요.");
      }
    } catch (err) {
      alert("연결이 끊겼어요. 다시 시도해 주세요.");
    } finally {
      setLoading(false);
      setLoadingMsg("");
    }
  };

  // 4. 추천 공고 API 호출
  const fetchActiveSubscriptions = async (evalResult: any) => {
    setRecommendLoading(true);
    setRecommendError(null);
    try {
      const res = await fetch("/api/active-subscriptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          isHomeless: evalResult.isHomeless,
          isHouseholder,
          bankbookMonths: monthsSince(bankbookJoinDate, announcementDate),
          totalScore: evalResult.scores?.totalScore || 33,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setRecommendations(data.announcements || []);
        setRecommendRegion("전체");
        if (data.noticeStandardText) {
          setRecommendNoticeText(data.noticeStandardText);
        }
      } else {
        setRecommendError("공고를 불러오지 못했습니다");
      }
    } catch (e) {
      setRecommendError("공고를 불러오지 못했습니다");
    } finally {
      setRecommendLoading(false);
    }
  };

  // 초기 리셋
  const handleReset = () => {
    setCurrentStep(1);
    setReportData(null);
    setRecommendations([]);
    setIsPublicRentalNotice(false);
  };

  return (
    <div className="max-w-[880px] mx-auto px-4 py-8 space-y-8">
      {sharedChecks.length > 0 && (
        <section className="bg-[var(--surface)] border border-[var(--accent-line)] rounded-2xl p-6 sm:p-8 shadow-xs space-y-3">
          <h2 className="text-lg font-bold text-[var(--fg)]">가족이 청약 전에 확인을 부탁했어요</h2>
          <ul className="space-y-1.5 text-[15px] text-[var(--body-text)] list-disc pl-5">
            {sharedChecks.map((it) => (
              <li key={it}>{it}</li>
            ))}
          </ul>
          <p className="text-[14px] text-[var(--muted)]">
            등본과 집 소유 여부가 맞는지 확인해 주세요. 내 청약 가점도 바로 점검할 수 있어요.
          </p>
          <button
            type="button"
            onClick={handleStartOwnCheck}
            className="w-full sm:w-auto px-6 py-3 rounded-xl bg-[#0050d9] hover:bg-[#003fb0] text-white text-[15px] font-bold"
          >
            내 청약도 점검하기
          </button>
        </section>
      )}
      {/* 1. 상단 소개 및 예시로 체험하기 큰 버튼 (인터랙티브 요소 최상단) */}
      <section className="bg-[var(--surface)] border border-[var(--line)] rounded-2xl p-6 sm:p-8 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-xl sm:text-2xl font-black text-[var(--fg)] tracking-tight">
              청약 넣기 전에 부적격부터 확인해요
            </h1>
            <p className="text-[15px] text-[var(--body-text)]">
              내 가점과 무주택 인정 여부를 조문 근거와 함께 알려드려요.
            </p>
          </div>

          <button
            type="button"
            onClick={handleLoadExample}
            className="w-full sm:w-auto px-6 py-3.5 rounded-xl bg-[#0050d9] hover:bg-[#003fb0] text-white text-[16px] font-bold transition-colors shrink-0 shadow-xs flex items-center justify-center gap-2"
          >
            <span>예시로 체험하기</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {/* 1·2·3 단계 표시 (Stepper) */}
        <div className="grid grid-cols-3 gap-2 mt-6 pt-6 border-t border-[var(--line)]">
          <button
            type="button"
            onClick={() => setCurrentStep(1)}
            className={`py-2 px-3 rounded-lg text-center transition-colors ${
              currentStep === 1
                ? "bg-[#e8f2ff] text-[#0050d9] font-bold"
                : "bg-transparent text-[var(--muted)] font-medium hover:text-[var(--fg)]"
            }`}
          >
            <span className="block text-[13px]">1단계</span>
            <span className="text-[15px]">공고 정보</span>
          </button>
          <button
            type="button"
            onClick={() => setCurrentStep(2)}
            className={`py-2 px-3 rounded-lg text-center transition-colors ${
              currentStep === 2
                ? "bg-[#e8f2ff] text-[#0050d9] font-bold"
                : "bg-transparent text-[var(--muted)] font-medium hover:text-[var(--fg)]"
            }`}
          >
            <span className="block text-[13px]">2단계</span>
            <span className="text-[15px]">내 상황</span>
          </button>
          <button
            type="button"
            onClick={() => reportData && setCurrentStep(3)}
            disabled={!reportData}
            className={`py-2 px-3 rounded-lg text-center transition-colors ${
              currentStep === 3
                ? "bg-[#e8f2ff] text-[#0050d9] font-bold"
                : reportData
                ? "bg-transparent text-[var(--muted)] font-medium hover:text-[var(--fg)]"
                : "opacity-40 cursor-not-allowed text-[var(--muted)]"
            }`}
          >
            <span className="block text-[13px]">3단계</span>
            <span className="text-[15px]">점검 결과</span>
          </button>
        </div>
      </section>

      {/* 2. 1단계: 공고 정보 카드 */}
      {currentStep === 1 && (
        <section className="bg-[var(--surface)] border border-[var(--line)] rounded-2xl p-6 sm:p-8 shadow-xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-4">
            <h2 className="text-lg font-bold text-[var(--fg)]">
              공고 정보
            </h2>
            <span className="text-[13px] text-[var(--muted)]">
              공고문을 붙여넣거나 PDF로 올려요
            </span>
          </div>

          {/* 공고문 Textarea & 보조 PDF 버튼 */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-[15px] font-semibold text-[var(--fg)]">
                공고문
              </label>
              <div>
                <input
                  type="file"
                  ref={fileInputRef}
                  accept=".pdf"
                  onChange={handlePdfUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={pdfLoading}
                  className="px-3 py-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface)] hover:bg-[#e8f2ff] text-[13px] font-medium text-[var(--fg)] flex items-center gap-1.5 transition-colors"
                >
                  <Upload className="w-3.5 h-3.5 text-[#0050d9]" />
                  <span>{pdfLoading ? pdfProgressText || "PDF 읽는 중" : "PDF 올리기"}</span>
                </button>
              </div>
            </div>

            <textarea
              rows={4}
              value={announcementText}
              onChange={(e) => setAnnouncementText(e.target.value)}
              placeholder="공고문 내용을 붙여넣어 주세요"
              className="w-full p-4 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-[15px] text-[var(--fg)] placeholder:text-[var(--muted)] focus:outline-none focus:ring-2 focus:ring-[#0050d9]"
            />
          </div>

          {/* 공공임대 감지 안내 경고 */}
          {isPublicRentalNotice && (
            <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 space-y-1">
              <div className="flex items-center gap-2 font-bold text-[15px]">
                <span>공공임대 공고예요</span>
              </div>
              <p className="text-[14px] leading-relaxed">
                {publicRentalNoticeMsg ||
                  "공공임대 공고는 가점제로 뽑지 않아 점검할 수 없어요. 소득·자산 기준과 순위는 공고문과 마이홈에서 확인해요."}
              </p>
            </div>
          )}

          {/* 공고 세부 정보 확인/수정 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div className="space-y-1.5">
              <label className="text-[14px] font-medium text-[var(--body-text)]">
                단지명
              </label>
              <input
                type="text"
                value={announcementName}
                onChange={(e) => setAnnouncementName(e.target.value)}
                placeholder="단지명 예: 올림픽파크 포레온"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-[15px] text-[var(--fg)] focus:outline-none focus:ring-2 focus:ring-[#0050d9]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[14px] font-medium text-[var(--body-text)]">
                공고일
              </label>
              <input
                type="text"
                value={announcementDate}
                onChange={(e) => setAnnouncementDate(e.target.value)}
                placeholder="공고일 예: 2026-12-01"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-[15px] text-[var(--fg)] focus:outline-none focus:ring-2 focus:ring-[#0050d9]"
              />
            </div>
          </div>

          {/* 지역 구분 토글 버튼 (기본 select 금지) */}
          <div className="space-y-2">
            <label className="text-[14px] font-medium text-[var(--body-text)]">
              공급 지역
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {REGION_OPTIONS.map((it) => (
                <button
                  key={it.value}
                  type="button"
                  onClick={() => setRegion(it.value)}
                  className={toggleClass(region === it.value)}
                >
                  {it.label}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-4 flex justify-end">
            <button
              type="button"
              onClick={() => setCurrentStep(2)}
              className="px-6 py-3 rounded-xl bg-[#0050d9] hover:bg-[#003fb0] text-white text-[15px] font-bold transition-colors flex items-center gap-2"
            >
              <span>다음</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </section>
      )}

      {/* 3. 2단계: 내 상황 카드 (버튼 토글 위주) */}
      {currentStep === 2 && (
        <section className="bg-[var(--surface)] border border-[var(--line)] rounded-2xl p-6 sm:p-8 shadow-xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-4">
            <h2 className="text-lg font-bold text-[var(--fg)]">
              내 상황
            </h2>
            <button
              type="button"
              onClick={() => setCurrentStep(1)}
              className="text-[13px] text-[#0050d9] font-semibold hover:underline text-left sm:text-right"
            >
              공고 정보 고치기
            </button>
          </div>

          {/* 본인 기본 인적 사항 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-[14px] font-medium text-[var(--body-text)]">
                생년월일
              </label>
              <input
                type="text"
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
                placeholder="생년월일 예: 1990-04-15"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-[15px] text-[var(--fg)] focus:outline-none focus:ring-2 focus:ring-[#0050d9]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[14px] font-medium text-[var(--body-text)]">
                세대주인가요?
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setIsHouseholder(true)}
                  className={`py-2.5 px-3 rounded-xl border text-[14px] font-medium transition-colors ${
                    isHouseholder
                      ? "border-[#0050d9] bg-[#e8f2ff] text-[#0050d9] font-bold"
                      : "border-[var(--line)] bg-[var(--bg)] text-[var(--fg)] hover:bg-[var(--chip)]"
                  }`}
                >
                  세대주
                </button>
                <button
                  type="button"
                  onClick={() => setIsHouseholder(false)}
                  className={`py-2.5 px-3 rounded-xl border text-[14px] font-medium transition-colors ${
                    !isHouseholder
                      ? "border-[#0050d9] bg-[#e8f2ff] text-[#0050d9] font-bold"
                      : "border-[var(--line)] bg-[var(--bg)] text-[var(--fg)] hover:bg-[var(--chip)]"
                  }`}
                >
                  세대원
                </button>
              </div>
            </div>
          </div>

          {/* 혼인 여부 토글 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-[14px] font-medium text-[var(--body-text)]">
                결혼했나요?
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setIsMarried(false)}
                  className={`py-2.5 px-3 rounded-xl border text-[14px] font-medium transition-colors ${
                    !isMarried
                      ? "border-[#0050d9] bg-[#e8f2ff] text-[#0050d9] font-bold"
                      : "border-[var(--line)] bg-[var(--bg)] text-[var(--fg)] hover:bg-[var(--chip)]"
                  }`}
                >
                  미혼
                </button>
                <button
                  type="button"
                  onClick={() => setIsMarried(true)}
                  className={`py-2.5 px-3 rounded-xl border text-[14px] font-medium transition-colors ${
                    isMarried
                      ? "border-[#0050d9] bg-[#e8f2ff] text-[#0050d9] font-bold"
                      : "border-[var(--line)] bg-[var(--bg)] text-[var(--fg)] hover:bg-[var(--chip)]"
                  }`}
                >
                  기혼
                </button>
              </div>
            </div>

            {isMarried && (
              <div className="space-y-1.5">
                <label className="text-[14px] font-medium text-[var(--body-text)]">
                  혼인신고일
                </label>
                <input
                  type="text"
                  value={marriageDate}
                  onChange={(e) => setMarriageDate(e.target.value)}
                  placeholder="혼인신고일 예: 2020-05-20"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-[15px] text-[var(--fg)] focus:outline-none focus:ring-2 focus:ring-[#0050d9]"
                />
              </div>
            )}
          </div>

          {/* 본인·배우자 주택 소유 여부 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-[14px] font-medium text-[var(--body-text)]">
                집이 있나요?
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => setHasOwnHouse(false)} className={toggleClass(!hasOwnHouse)}>
                  주택 없음
                </button>
                <button type="button" onClick={() => setHasOwnHouse(true)} className={toggleClass(hasOwnHouse)}>
                  주택 있음
                </button>
              </div>
            </div>

            {isMarried && (
              <div className="space-y-1.5">
                <label className="text-[14px] font-medium text-[var(--body-text)]">
                  배우자에게 집이 있나요?
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => setSpouseHasHouse(false)} className={toggleClass(!spouseHasHouse)}>
                    주택 없음
                  </button>
                  <button type="button" onClick={() => setSpouseHasHouse(true)} className={toggleClass(spouseHasHouse)}>
                    주택 있음
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* 예전에 집을 판 적이 있을 때만 처분일 입력 */}
          <div className="space-y-1.5">
            <label className="text-[14px] font-medium text-[var(--body-text)]">
              예전에 집을 판 적 있나요? (본인·배우자)
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setSoldHouse(false)} className={toggleClass(!soldHouse)}>
                판 적 없어요
              </button>
              <button type="button" onClick={() => setSoldHouse(true)} className={toggleClass(soldHouse)}>
                판 적 있어요
              </button>
            </div>
            {soldHouse && (
              <input
                type="text"
                value={soldDate}
                onChange={(e) => setSoldDate(e.target.value)}
                placeholder="판 날(소유권 이전등기 접수일) 예: 2023-06-15"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-[15px] text-[var(--fg)] focus:outline-none focus:ring-2 focus:ring-[#0050d9]"
              />
            )}
          </div>

          {/* 청약통장 가입일 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-[14px] font-medium text-[var(--body-text)]">
                청약통장 가입일
              </label>
              <input
                type="text"
                value={bankbookJoinDate}
                onChange={(e) => setBankbookJoinDate(e.target.value)}
                placeholder="통장 가입일 예: 2014-03-01"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-[15px] text-[var(--fg)] focus:outline-none focus:ring-2 focus:ring-[#0050d9]"
              />
            </div>

            {isMarried && (
              <div className="space-y-1.5">
                <label className="text-[14px] font-medium text-[var(--body-text)]">
                  배우자 청약통장 가입일
                </label>
                <input
                  type="text"
                  value={spouseBankbookJoinDate}
                  onChange={(e) => setSpouseBankbookJoinDate(e.target.value)}
                  placeholder="배우자 통장 가입일 예: 2021-08-10"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-[15px] text-[var(--fg)] focus:outline-none focus:ring-2 focus:ring-[#0050d9]"
                />
              </div>
            )}
          </div>

          {/* 부모님(직계존속) 섹션: 같은 집이 무주택 판단과 부양가족 판단에서 다르게 다뤄지는 함정 */}
          <div className="pt-4 border-t border-[var(--line)] space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <label className="text-[15px] font-bold text-[var(--fg)]">
                부모님과 같은 등본에 올라 있나요?
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => setHasParent(true)} className={toggleClass(hasParent)}>
                  네
                </button>
                <button type="button" onClick={() => setHasParent(false)} className={toggleClass(!hasParent)}>
                  아니요
                </button>
              </div>
            </div>

            {hasParent && (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-[14px] font-medium text-[var(--body-text)]">
                    같은 등본에 함께 오른 기간
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={parentResidenceYears}
                    onChange={(e) => setParentResidenceYears(e.target.value)}
                    placeholder="기간(년) 예: 5"
                    disabled={perParentPeriod}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-[15px] text-[var(--fg)] focus:outline-none focus:ring-2 focus:ring-[#0050d9] disabled:opacity-50"
                  />
                  <button
                    type="button"
                    onClick={() => setPerParentPeriod(!perParentPeriod)}
                    className="text-[13px] font-semibold text-[#0050d9] underline"
                  >
                    {perParentPeriod ? "기간을 한 번에 입력할게요" : "부모님마다 기간이 달라요"}
                  </button>
                </div>

                {parents.map((it, idx) => {
                  const update = (patch: Partial<ParentFormRow>) =>
                    setParents(parents.map((row, i) => (i === idx ? { ...row, ...patch } : row)));
                  return (
                    <div key={it.relation} className="p-4 rounded-xl bg-[var(--bg)] border border-[var(--line)] space-y-3">
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-[15px] font-bold text-[var(--fg)]">{it.label}</span>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={it.age}
                          onChange={(e) => update({ age: e.target.value })}
                          placeholder={`${it.label} 만 나이 예: 63`}
                          className="w-40 px-3 py-2 rounded-xl border border-[var(--line)] bg-[var(--surface)] text-[15px] text-[var(--fg)] focus:outline-none focus:ring-2 focus:ring-[#0050d9]"
                        />
                      </div>
                      {perParentPeriod && (
                        <input
                          type="text"
                          value={it.since}
                          onChange={(e) => update({ since: e.target.value })}
                          placeholder={`${it.label}와 같은 등본에 오른 날 예: 2021-02-01`}
                          className="w-full px-3 py-2 rounded-xl border border-[var(--line)] bg-[var(--surface)] text-[15px] text-[var(--fg)] focus:outline-none focus:ring-2 focus:ring-[#0050d9]"
                        />
                      )}
                      <div className="grid grid-cols-2 gap-2">
                        <button type="button" onClick={() => update({ hasHouse: false })} className={toggleClass(!it.hasHouse)}>
                          {it.label} 집 없음
                        </button>
                        <button type="button" onClick={() => update({ hasHouse: true })} className={toggleClass(it.hasHouse)}>
                          {it.label} 집 있음
                        </button>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button type="button" onClick={() => update({ abroadOver90Days: false })} className={toggleClass(!it.abroadOver90Days)}>
                          국내에 있어요
                        </button>
                        <button type="button" onClick={() => update({ abroadOver90Days: true })} className={toggleClass(it.abroadOver90Days)}>
                          3년 안에 해외 90일 넘게
                        </button>
                      </div>
                    </div>
                  );
                })}
                <p className="text-[13px] text-[var(--muted)]">
                  60세 이상 부모님 집은 무주택 판단에선 빼지만, 부양가족에선 부모님 두 분 다 빠져요.
                </p>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-[14px] font-medium text-[var(--body-text)]">
                같은 등본의 미혼 자녀 수
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={childCount}
                onChange={(e) => setChildCount(e.target.value)}
                placeholder="미혼 자녀 수 예: 0"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-[15px] text-[var(--fg)] focus:outline-none focus:ring-2 focus:ring-[#0050d9]"
              />
              <p className="text-[13px] text-[var(--muted)]">
                만 30세 이상 자녀는 요건이 달라 따로 확인해야 해요.
              </p>
            </div>
          </div>

          {/* 점검하기 큰 버튼 */}
          <div className="pt-4 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setCurrentStep(1)}
              className="px-5 py-3 rounded-xl border border-[var(--line)] text-[15px] font-medium text-[var(--body-text)] hover:bg-[var(--chip)] transition-colors"
            >
              이전
            </button>
            <button
              type="button"
              onClick={handleEvaluate}
              disabled={loading}
              className="px-8 py-3.5 rounded-xl bg-[#0050d9] hover:bg-[#003fb0] text-white text-[16px] font-bold transition-colors flex items-center gap-2 shadow-xs"
            >
              <span>{loading ? loadingMsg || "점검하고 있어요" : "점검하기"}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </section>
      )}

      {/* 4. 3단계: 점검 결과 카드 */}
      {currentStep === 3 && reportData && (
        <div className="space-y-6">
          {/* 공공임대 공고인 경우의 전용 결과 카드 */}
          {reportData.isPublicRental ? (
            <section className="bg-[var(--surface)] border border-amber-300 dark:border-amber-700 rounded-2xl p-6 sm:p-8 shadow-xs space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-amber-100 dark:bg-amber-900/40 text-amber-600 flex items-center justify-center shrink-0">
                </div>
                <div>
                  <h2 className="text-xl font-bold text-[var(--fg)]">
                    공공임대 공고예요
                  </h2>
                  <p className="text-[14px] text-[var(--muted)]">
                    {announcementName}
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-[15px] text-amber-900 dark:text-amber-200 leading-relaxed font-medium">
                {reportData.publicRentalMessage ||
                  "공공임대 공고는 가점제로 뽑지 않아 점검할 수 없어요. 소득·자산 기준과 순위는 공고문과 마이홈에서 확인해요."}
              </div>

              <div className="pt-2 flex justify-start">
                <button
                  type="button"
                  onClick={handleReset}
                  className="px-5 py-2.5 rounded-xl border border-[var(--line)] bg-[var(--surface)] text-[14px] font-bold text-[var(--fg)] flex items-center gap-2 hover:bg-[var(--chip)] transition-colors"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>처음부터 다시 하기</span>
                </button>
              </div>
            </section>
          ) : (
            <>
              {/* 정상 결과 카드 */}
              <section className="bg-[var(--surface)] border border-[var(--line)] rounded-2xl p-6 sm:p-8 shadow-xs space-y-6">
                {/* 상단 총점 및 위험 배지 헤더 */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 border-b border-[var(--line)] gap-4">
                  <div>
                    <span className="text-[13px] font-bold text-[#0050d9] tracking-wider uppercase">
                      내 청약 가점
                    </span>
                    <div className="flex items-baseline gap-2 mt-1">
                      <span className="text-4xl sm:text-5xl font-black text-[var(--fg)] tracking-tight">
                        {reportData.result?.scores?.totalScore}
                      </span>
                      <span className="text-lg font-bold text-[var(--muted)]">
                        / 84점
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center px-3 py-1.5 rounded-full bg-[#e8f2ff] text-[#0050d9] text-[13px] font-bold">
                      {reportData.result?.isHomeless ? "무주택 인정" : "무주택 아님"}
                    </span>
                  </div>
                </div>

                {/* 법적 근거 면책 문구 필수 노출 */}
                <p className="text-[13px] text-[var(--muted)] italic">
                  최종 자격은 사업주체와 청약홈이 판단해요.
                </p>

                {/* 점수 바로 아래: 지금 신청 대상 공고 요약 (전체 목록은 아래 섹션) */}
                {recommendations.length > 0 && (
                  <div className="p-4 rounded-xl border border-[var(--accent-line)] bg-[var(--accent-soft)] space-y-2">
                    <p className="text-[15px] font-bold text-[var(--fg)]">
                      지금 넣을 수 있는 청약 {recommendations.length}건
                    </p>
                    <ul className="space-y-1 text-[14px] text-[var(--body-text)] list-none pl-0">
                      {recommendations.slice(0, 3).map((it) => (
                        <li key={it.pblancNo} className="flex flex-wrap gap-x-2">
                          <span className="font-semibold text-[var(--fg)]">{it.houseName}</span>
                          <span>{it.regionName} · {it.statusBadge} {it.rceptPeriod}</span>
                        </li>
                      ))}
                    </ul>
                    <a href="#recommend" className="inline-block text-[14px] font-semibold text-[#0050d9] underline">
                      전체 보기
                    </a>
                  </div>
                )}

                {/* 핵심 함정 경고 박스 (기획안 사례 3번: 부모 2명 43점 오류 등) */}
                {reportData.result?.traps && reportData.result.traps.length > 0 && (
                  <div className="space-y-3">
                    {reportData.result.traps.map((trap: any, idx: number) => (
                      <div
                        key={idx}
                        className={`p-4 rounded-xl border space-y-1.5 ${
                          trap.level === "DANGER"
                            ? "bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200"
                            : trap.level === "WARNING"
                            ? "bg-[var(--bg)] border-[var(--line-strong)] text-[var(--fg)]"
                            : "bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800 text-blue-900 dark:text-blue-200"
                        }`}
                      >
                        <div className="flex items-center gap-2 font-bold text-[15px]">
                          {trap.level === "DANGER" ? (
                            <ShieldAlert className="w-4 h-4 text-[#a35a00] shrink-0" />
                          ) : (
                            <ShieldCheck className="w-4 h-4 text-[#0050d9] shrink-0" />
                          )}
                          <span>{trap.title}</span>
                        </div>
                        <p className="text-[14px] leading-relaxed">
                          {trap.description}
                        </p>
                      </div>
                    ))}

                    {/* 부적격 시 불이익 기간 카드 */}
                    <div className="p-3.5 rounded-xl bg-[var(--bg)] border border-[var(--line)] flex items-center justify-between text-[14px]">
                      <span className="font-medium text-[var(--body-text)]">
                        잘못 신청해 당첨되면
                      </span>
                      <span className="font-bold text-[#a35a00]">
                        {reportData.result?.penaltyDescription}
                      </span>
                    </div>
                  </div>
                )}

                {/* 항목별 점수 및 근거 조문 칩 행 */}
                <div className="space-y-3 pt-2">
                  <h3 className="text-[16px] font-bold text-[var(--fg)]">
                    항목별 점수와 근거
                  </h3>

                  <div className="divide-y divide-[var(--line)] border border-[var(--line)] rounded-xl overflow-hidden">
                    {/* 무주택기간 행 */}
                    <div className="p-4 bg-[var(--surface)] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-[15px] text-[var(--fg)]">
                            무주택기간
                          </span>
                          <span className="text-[13px] px-2 py-0.5 rounded-md bg-[#e8f2ff] text-[#0050d9] font-medium">
                            {reportData.result?.scores?.homelessRegulation || "별표 1 제1호 가목 3)"}
                          </span>
                        </div>
                        <p className="text-[13px] text-[var(--muted)]">
                          {reportData.result?.homelessPeriodText}
                        </p>
                      </div>
                      <span className="text-[16px] font-bold text-[var(--fg)]">
                        {reportData.result?.scores?.homelessScore}점
                      </span>
                    </div>

                    {/* 부양가족 행 */}
                    <div className="p-4 bg-[var(--surface)] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-[15px] text-[var(--fg)]">
                            부양가족
                          </span>
                          <span className="text-[13px] px-2 py-0.5 rounded-md bg-[#e8f2ff] text-[#0050d9] font-medium">
                            {reportData.result?.scores?.dependentsRegulation || "별표 1 제1호 라목"}
                          </span>
                        </div>
                        <p className="text-[13px] text-[var(--muted)]">
                          {reportData.result?.recognizedDependentsCount}명 인정
                          {reportData.result?.excludedDependentsCount > 0 && ` · ${reportData.result?.excludedDependentsCount}명 제외`}
                        </p>
                      </div>
                      <span className="text-[16px] font-bold text-[var(--fg)]">
                        {reportData.result?.scores?.dependentsScore}점
                      </span>
                    </div>

                    {/* 청약통장 행 */}
                    <div className="p-4 bg-[var(--surface)] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-[15px] text-[var(--fg)]">
                            청약통장 가입기간
                          </span>
                          <span className="text-[13px] px-2 py-0.5 rounded-md bg-[#e8f2ff] text-[#0050d9] font-medium">
                            {reportData.result?.scores?.bankbookRegulation || "별표 1 제1호 다목"}
                          </span>
                        </div>
                        <p className="text-[13px] text-[var(--muted)]">
                          {reportData.result?.scores?.bankbookPeriodText}
                          {reportData.result?.scores?.bankbookSpouseScore > 0 && ` · 배우자 통장 +${reportData.result?.scores?.bankbookSpouseScore}점`}
                        </p>
                      </div>
                      <span className="text-[16px] font-bold text-[var(--fg)]">
                        {reportData.result?.scores?.bankbookScore}점
                      </span>
                    </div>
                  </div>
                </div>

                {/* 법령 상세 조문 토글 */}
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => setOpenLawDetail(!openLawDetail)}
                    className="w-full py-2.5 px-4 rounded-xl border border-[var(--line)] bg-[var(--bg)] hover:bg-[var(--chip)] text-[14px] font-medium text-[var(--body-text)] flex items-center justify-between transition-colors"
                  >
                    <span>조문 요약 보기</span>
                    {openLawDetail ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </button>

                  {openLawDetail && (
                    <div className="mt-3 p-4 rounded-xl bg-[var(--bg)] border border-[var(--line)] text-[14px] text-[var(--body-text)] leading-relaxed space-y-3">
                      <div>
                        <strong className="block text-[var(--fg)] font-bold">
                          「주택공급에 관한 규칙」 제53조 제6호
                        </strong>
                        <p>
                          60세 이상 직계존속(배우자의 직계존속 포함)이 주택을 소유한 경우는 무주택으로 봐요. 단, 제46조 등에 따른 특별공급과 공공임대주택 공급에는 이 예외(제6호)를 적용하지 않아요.
                        </p>
                      </div>
                      <div>
                        <strong className="block text-[var(--fg)] font-bold">
                          「주택공급에 관한 규칙」 별표 1 제1호 라목 (부양가족의 인정기준)
                        </strong>
                        <p>
                          직계존속과 그 배우자 중 한 명이라도 주택을 소유하면 두 사람 모두 부양가족으로 보지 않아요.
                        </p>
                      </div>
                      <p className="text-[13px] text-[var(--muted)]">
                        요약이에요. 원문은{" "}
                        <a href="https://www.law.go.kr/법령/주택공급에관한규칙" className="underline text-[#0050d9]">
                          국가법령정보센터 주택공급에 관한 규칙(2026-11-24 시행)
                        </a>
                        에서 확인해요.
                      </p>
                    </div>
                  )}
                </div>

                {/* 확인이 필요한 항목을 가족에게 링크로 보내기 */}
                {reportData.result?.traps?.some((it: any) => it.level !== "INFO") && (
                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={handleShareChecks}
                      className="w-full py-3 rounded-xl border border-[var(--accent-line)] bg-[var(--accent-soft)] text-[15px] font-bold text-[#0050d9]"
                    >
                      배우자, 부모님에게 확인 링크 보내기
                    </button>
                    {shareMsg && <p className="text-[13px] text-[var(--muted)] break-all">{shareMsg}</p>}
                  </div>
                )}

                {/* 다시 점검 버튼 */}
                <div className="pt-4 flex justify-between items-center border-t border-[var(--line)]">
                  <button
                    type="button"
                    onClick={() => setCurrentStep(2)}
                    className="px-4 py-2 rounded-lg border border-[var(--line)] text-[14px] font-medium text-[var(--body-text)] hover:bg-[var(--chip)]"
                  >
                    내 상황 고치기
                  </button>
                  <button
                    type="button"
                    onClick={handleReset}
                    className="px-4 py-2 rounded-lg bg-[var(--chip)] hover:bg-[var(--line)] text-[14px] font-bold text-[var(--fg)] flex items-center gap-1.5"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>처음부터 다시 하기</span>
                  </button>
                </div>
              </section>

              {/* 5. 추천 섹션: 지금 접수 중인 청약 중 신청 가능한 공고 (실시간 크롤링 공고가 있을 때만 렌더링) */}
              {recommendations && recommendations.length > 0 && (
                <section id="recommend" className="scroll-mt-24 bg-[var(--surface)] border border-[var(--line)] rounded-2xl p-6 sm:p-8 shadow-xs space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 pb-4 border-b border-[var(--line)]">
                    <div>
                      <h3 className="text-lg font-bold text-[var(--fg)]">
                        지금 넣을 수 있는 청약
                      </h3>
                      <p className="text-[13px] text-[var(--muted)]">
                        곧 접수하는 민영 분양 공고 중 내 통장 기간으로 가점제에 넣을 수 있는 곳이에요. 예치금과 세대주 요건은 공고문에서 확인해요.
                      </p>
                    </div>
                    <span className="text-[13px] font-medium text-[#0050d9] bg-[#e8f2ff] px-2.5 py-1 rounded-md shrink-0">
                      {recommendNoticeText}
                    </span>
                  </div>

                  {/* 지역 칩: 전체 + 공고가 있는 지역 (공고 수 많은 순) */}
                  <div className="flex flex-wrap gap-2">
                    {[
                      ["전체", recommendations.length] as const,
                      ...Object.entries(
                        recommendations.reduce<Record<string, number>>((acc, it) => {
                          acc[it.regionName] = (acc[it.regionName] || 0) + 1;
                          return acc;
                        }, {})
                      ).sort((a, b) => b[1] - a[1]),
                    ].map(([name, count]) => (
                      <button
                        key={name}
                        type="button"
                        onClick={() => setRecommendRegion(name)}
                        aria-pressed={recommendRegion === name}
                        className={`px-3.5 py-1.5 rounded-full border text-[14px] font-medium transition-colors ${
                          recommendRegion === name
                            ? "border-[#0050d9] bg-[#0050d9] text-white"
                            : "border-[var(--line)] bg-[var(--surface)] text-[var(--fg)] hover:bg-[var(--chip)]"
                        }`}
                      >
                        {name} {count}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 gap-4 pt-2">
                    {recommendations
                      .filter((it) => recommendRegion === "전체" || it.regionName === recommendRegion)
                      .sort((a, b) => a.regionName.localeCompare(b.regionName, "ko") || a.rceptBgnde.localeCompare(b.rceptBgnde))
                      .map((notice, idx) => (
                      <div
                        key={idx}
                        className="p-5 rounded-xl border border-[var(--line)] bg-[var(--bg)] space-y-3"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-bold text-[16px] text-[var(--fg)]">
                                {notice.houseName}
                              </span>
                              <span
                                className={`text-[12px] px-2 py-0.5 rounded-full font-bold ${
                                  notice.statusBadge === "접수 중"
                                    ? "bg-emerald-100 text-[#0a7d4c] dark:bg-emerald-950"
                                    : "bg-[#e8f2ff] text-[#0050d9]"
                                }`}
                              >
                                {notice.statusBadge}
                              </span>
                              <span className="text-[12px] px-2 py-0.5 rounded-md bg-[var(--chip)] text-[var(--body-text)] font-medium">
                                {notice.regionName} ({notice.regionCategory})
                              </span>
                            </div>
                            <p className="text-[13px] text-[var(--body-text)]">
                              접수 <strong className="text-[var(--fg)]">{notice.rceptPeriod}</strong> · 발표 <strong className="text-[var(--fg)]">{notice.przwnerPresnatnDe}</strong>
                            </p>
                          </div>

                          <div className="text-left sm:text-right shrink-0">
                            <span className="text-[13px] font-bold text-[#0a7d4c] bg-emerald-50 dark:bg-emerald-950 px-2.5 py-1 rounded-md">
                              통장 기간 충족
                            </span>
                          </div>
                        </div>

                        {/* 부적격 불이익 및 안내 */}
                        <div className="pt-2 border-t border-[var(--line)] flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[13px]">
                          <div>
                            <span className="text-[var(--muted)]">부적격 당첨 시 </span>
                            <span className="font-semibold text-[#a35a00]">{notice.penaltyDescription}</span>
                          </div>
                          <div className="text-[12px] text-[var(--muted)]">
                            공고일 {notice.rcritPblancDe}
                          </div>
                        </div>

                        {/* 청약홈 상세 링크 (새 탭 금지 규칙 준수: 텍스트 및 기본 링크) */}
                        <div className="pt-1 text-[13px] text-[var(--muted)] break-all">
                          <a href={notice.detailUrl} className="underline text-[#0050d9] hover:text-[#003fb0]">
                            청약홈에서 공고 보기
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
