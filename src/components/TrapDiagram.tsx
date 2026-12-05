"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  HelpCircle,
  Home,
  Info,
  ShieldAlert,
  Users,
  XCircle,
  FileCheck2,
} from "lucide-react";

export function TrapDiagram() {
  const [activeTab, setActiveTab] = useState<"DUALITY" | "TIMELINE">("DUALITY");

  return (
    <div id="trap-section" className="bg-[var(--surface)] border border-[var(--line)] rounded-3xl p-6 sm:p-8 shadow-sm my-8 transition-all">
      {/* Header with Title and Mode Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 pb-5 border-b border-[var(--line)]">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 mb-2">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
            부적격 사유 1위(58.4%)의 핵심 원인
          </div>
          <h3 className="text-xl sm:text-2xl font-black text-[var(--fg)] tracking-tight">
            가장 많이 걸려 넘어지는 <span className="text-rose-600 dark:text-rose-400">‘부모 주택 이중 함정’</span> 구조
          </h3>
          <p className="text-xs sm:text-sm text-[var(--muted)] mt-1">
            동일한 부모님의 주택 1채가 <b>무주택 판정</b>과 <b>부양가족 판정</b>에서 정반대로 취급되어 10점 허위 기재를 유발합니다.
          </p>
        </div>

        {/* Tab switch */}
        <div className="flex items-center bg-[var(--chip)] p-1 rounded-2xl border border-[var(--line)] shrink-0 self-start sm:self-center">
          <button
            type="button"
            onClick={() => setActiveTab("DUALITY")}
            className={`px-3 py-1.5 text-xs font-bold rounded-xl transition-all ${
              activeTab === "DUALITY"
                ? "bg-[var(--surface)] text-[var(--fg)] shadow-xs"
                : "text-[var(--muted)] hover:text-[var(--fg)]"
            }`}
          >
            이중 잣대 다이어그램
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("TIMELINE")}
            className={`px-3 py-1.5 text-xs font-bold rounded-xl transition-all ${
              activeTab === "TIMELINE"
                ? "bg-[var(--surface)] text-[var(--fg)] shadow-xs"
                : "text-[var(--muted)] hover:text-[var(--fg)]"
            }`}
          >
            신청자 착각 vs 정답 비교
          </button>
        </div>
      </div>

      {activeTab === "DUALITY" ? (
        /* Duality Trap Infographic */
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            {/* 1. Root Condition (4 cols) */}
            <div className="lg:col-span-4 rounded-2xl p-5 bg-gradient-to-b from-slate-50 to-slate-100 dark:from-zinc-900 dark:to-zinc-900/60 border border-[var(--line-strong)] flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <span className="text-[11px] font-bold tracking-wider text-[var(--muted)] uppercase">
                    STEP 01. 사실 관계
                  </span>
                  <span className="p-1 rounded-lg bg-blue-100 dark:bg-blue-950 text-blue-600 dark:text-blue-400">
                    <Home className="w-4 h-4" />
                  </span>
                </div>
                <h4 className="text-base font-extrabold text-[var(--fg)] mb-2">
                  아버지(만 63세) 주택 1채 소유
                </h4>
                <ul className="text-xs text-[var(--body-text)] space-y-1.5">
                  <li className="flex items-start gap-1.5">
                    <span className="text-blue-500 font-bold">•</span>
                    <span>신청자(자녀)와 3년 이상 주민등록등본 동거</span>
                  </li>
                  <li className="flex items-start gap-1.5">
                    <span className="text-blue-500 font-bold">•</span>
                    <span>어머니(만 61세)도 함께 거주 중</span>
                  </li>
                  <li className="flex items-start gap-1.5">
                    <span className="text-blue-500 font-bold">•</span>
                    <span>신청자는 본인 명의 집 없음</span>
                  </li>
                </ul>
              </div>

              <div className="mt-4 pt-3 border-t border-[var(--line)] text-[11px] text-[var(--muted)] flex items-center gap-1">
                <Info className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                <span>이 하나의 사실이 법조문에 따라 양 갈래로 갈라집니다</span>
              </div>
            </div>

            {/* 2. Legal Branches (5 cols) */}
            <div className="lg:col-span-5 flex flex-col justify-between gap-3">
              {/* Branch A: Homeless Recognition */}
              <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 transition-all hover:shadow-xs">
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span className="text-xs font-bold text-emerald-800 dark:text-emerald-300">
                      [판정 ①] 무주택 여부: <b className="underline">무주택 인정 (O)</b>
                    </span>
                  </div>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300">
                    제53조 제6호
                  </span>
                </div>
                <p className="text-[11px] text-[var(--body-text)] leading-relaxed">
                  만 60세 이상 직계존속이 소유한 주택은 신청자를 판정할 때 <b>주택을 소유하지 않은 것으로 간주</b>합니다.
                </p>
                <div className="mt-2 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                  ➔ 신청자 본인은 무주택 기간 점수 만점(최대 32점) 인정 가능!
                </div>
              </div>

              {/* Branch B: Dependents Exclusion */}
              <div className="p-4 rounded-2xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 transition-all hover:shadow-xs">
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center gap-1.5">
                    <XCircle className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                    <span className="text-xs font-bold text-rose-800 dark:text-rose-300">
                      [판정 ②] 부양가족 수: <b className="underline">부모 전원 제외 (X)</b>
                    </span>
                  </div>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-rose-100 dark:bg-rose-900/60 text-rose-800 dark:text-rose-300">
                    별표 1 제1호 라목
                  </span>
                </div>
                <p className="text-[11px] text-[var(--body-text)] leading-relaxed">
                  <b>"부양가족을 산정할 때는 제53조 제6호를 적용하지 아니한다."</b> 즉, 아버지가 집이 있으므로 어머니까지 포함하여 부모 2명 모두 부양가족에서 전격 탈락합니다!
                </p>
                <div className="mt-2 text-[11px] font-bold text-rose-600 dark:text-rose-400">
                  ➔ 부양가족 점수: 0명(기본 5점)으로 계산해야 정상!
                </div>
              </div>
            </div>

            {/* 3. The Fatal Trap (3 cols) */}
            <div className="lg:col-span-3 rounded-2xl p-5 bg-gradient-to-br from-rose-50 via-red-50 to-amber-50 dark:from-rose-950/50 dark:via-red-950/30 dark:to-zinc-900 border-2 border-rose-300 dark:border-rose-800 flex flex-col justify-between text-center relative overflow-hidden">
              <div className="absolute -top-6 -right-6 w-20 h-20 bg-rose-500/10 rounded-full blur-xl pointer-events-none" />
              <div>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-rose-600 text-white mb-2">
                  <ShieldAlert className="w-3.5 h-3.5" />
                  치명적 당첨 취소 함정
                </span>
                <div className="text-xs text-[var(--muted)] font-medium mt-1">
                  청약홈에서 부모 2명을 그냥 넣으면?
                </div>
                <div className="text-2xl font-black text-rose-600 dark:text-rose-400 my-1">
                  +10점 허위 가점
                </div>
                <p className="text-[11px] text-[var(--body-text)] leading-tight">
                  부양가족 2명(15점)으로 착각해 제출 시
                </p>
              </div>

              <div className="mt-4 p-2.5 rounded-xl bg-white/80 dark:bg-black/40 border border-rose-200 dark:border-rose-900 text-[11px] font-bold text-rose-700 dark:text-rose-300">
                🚨 당첨 즉시 취소<br />
                🚫 수도권 1년간 청약 전면 금지!
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Timeline / Score Comparison View */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-5 rounded-2xl bg-rose-50/50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold text-rose-700 dark:text-rose-400 flex items-center gap-1.5">
                <XCircle className="w-4 h-4 text-rose-600" />
                기존 청약홈 계산기 & 신청자 착각 (부적격)
              </span>
              <span className="text-xs px-2 py-0.5 rounded bg-rose-200 dark:bg-rose-900 text-rose-800 dark:text-rose-200 font-mono font-bold">
                착각 총점 43점
              </span>
            </div>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between py-1 border-b border-rose-200/60 dark:border-rose-900/60">
                <span>무주택기간 (6년 이상 7년 미만)</span>
                <span className="font-bold">14점 (인정)</span>
              </div>
              <div className="flex justify-between py-1 border-b border-rose-200/60 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 font-bold bg-rose-100/50 dark:bg-rose-900/30 px-1 rounded">
                <span>부양가족 (부모 2명 포함 착각)</span>
                <span>15점 (★10점 허위 부풀림!)</span>
              </div>
              <div className="flex justify-between py-1 border-b border-rose-200/60 dark:border-rose-900/60">
                <span>청약통장 가입기간 (12년)</span>
                <span className="font-bold">14점 (인정)</span>
              </div>
              <div className="pt-2 text-[11px] text-rose-700 dark:text-rose-300 leading-relaxed">
                결과: 당첨되더라도 서류 검증(주민등록등본, 지방세 과세증명) 단계에서 10점 오류 적발로 <b>당첨 무효 및 1년 패널티 처분</b>.
              </div>
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                본 사전 점검기 엔진 (100% 법적 안전 적격)
              </span>
              <span className="text-xs px-2 py-0.5 rounded bg-emerald-200 dark:bg-emerald-900 text-emerald-800 dark:text-emerald-200 font-mono font-bold">
                실제 합법 총점 33점
              </span>
            </div>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between py-1 border-b border-emerald-200/60 dark:border-emerald-900/60">
                <span>무주택기간 (제53조 제6호 인정)</span>
                <span className="font-bold text-emerald-600 dark:text-emerald-400">14점 (인정)</span>
              </div>
              <div className="flex justify-between py-1 border-b border-emerald-200/60 dark:border-emerald-900/60 text-emerald-700 dark:text-emerald-300 font-bold bg-emerald-100/50 dark:bg-emerald-900/30 px-1 rounded">
                <span>부양가족 (별표 1 라목 부모 제외)</span>
                <span>5점 (본인 0명 기준 안전 인정)</span>
              </div>
              <div className="flex justify-between py-1 border-b border-emerald-200/60 dark:border-emerald-900/60">
                <span>청약통장 가입기간 (별표 1 다목)</span>
                <span className="font-bold text-emerald-600 dark:text-emerald-400">14점 (인정)</span>
              </div>
              <div className="pt-2 text-[11px] text-emerald-700 dark:text-emerald-300 leading-relaxed">
                결과: 청약홈에 33점으로 정직하게 입력하여 <b>부적격 취소 위험 0% 완벽 방어</b> 및 안전 입주 성공!
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
