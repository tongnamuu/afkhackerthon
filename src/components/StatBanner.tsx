"use client";

import React from "react";
import { AlertCircle, Ban, TrendingDown, Users, ShieldAlert, Sparkles, Scale } from "lucide-react";

export function StatBanner() {
  return (
    <section className="mb-10">
      {/* Hero Headline */}
      <div className="text-center max-w-3xl mx-auto mb-8 pt-4">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-bold bg-blue-50 text-blue-700 dark:bg-blue-950/80 dark:text-blue-300 border border-blue-200/80 dark:border-blue-800/80 mb-4 shadow-xs">
          <Sparkles className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          <span>AFK GDG Campus Korea 출품작 — 0% 오류 청약 수호 AI</span>
        </div>
        <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black text-[var(--fg)] tracking-tight leading-tight mb-4">
          청약 가점 오류, <br className="hidden sm:inline" />
          <span className="bg-gradient-to-r from-blue-600 via-indigo-600 to-sky-500 bg-clip-text text-transparent">
            단 1점의 실수도 당첨 취소
          </span>
          로 이어집니다
        </h2>
        <p className="text-sm sm:text-base text-[var(--muted)] leading-relaxed max-w-2xl mx-auto">
          청약홈 공식 계산기는 당신이 입력한 숫자를 무조건 더하기만 합니다. <b>부모 유주택 이중잣대, 만 30세 기산점, 해외체류 90일</b> 등 복잡한 6대 법령 함정을 2026-11-24 최신 규칙 엔진으로 사전 점검하세요.
        </p>
      </div>

      {/* 4 Stat KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* KPI 1 */}
        <div className="p-4 sm:p-5 rounded-2xl bg-[var(--surface)] border border-[var(--line)] shadow-xs hover:border-blue-300 dark:hover:border-blue-800 transition-all group">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-[var(--muted)]">당첨자 부적격 비율</span>
            <span className="p-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400">
              <TrendingDown className="w-4 h-4" />
            </span>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl sm:text-3xl font-black text-rose-600 dark:text-rose-400">
              7.7%
            </span>
            <span className="text-xs font-semibold text-[var(--fg)]">
              (13명 중 1명)
            </span>
          </div>
          <p className="text-[11px] text-[var(--muted)] mt-1.5">
            최근 5년간 <b>67,597명</b>이 부적격으로 내 집 마련 물거품
          </p>
        </div>

        {/* KPI 2 */}
        <div className="p-4 sm:p-5 rounded-2xl bg-[var(--surface)] border border-[var(--line)] shadow-xs hover:border-blue-300 dark:hover:border-blue-800 transition-all group">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-[var(--muted)]">부적격 원인 1위</span>
            <span className="p-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400">
              <AlertCircle className="w-4 h-4" />
            </span>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl sm:text-3xl font-black text-amber-600 dark:text-amber-400">
              58.4%
            </span>
            <span className="text-xs font-semibold text-[var(--fg)]">
              가점 오류
            </span>
          </div>
          <p className="text-[11px] text-[var(--muted)] mt-1.5">
            무주택기간 산정 착오 & 부양가족 부당 산입이 대부분
          </p>
        </div>

        {/* KPI 3 */}
        <div className="p-4 sm:p-5 rounded-2xl bg-[var(--surface)] border border-[var(--line)] shadow-xs hover:border-blue-300 dark:hover:border-blue-800 transition-all group">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-[var(--muted)]">적발 시 패널티</span>
            <span className="p-1.5 rounded-xl bg-red-50 dark:bg-red-950/60 text-red-600 dark:text-red-400">
              <Ban className="w-4 h-4" />
            </span>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl sm:text-3xl font-black text-red-600 dark:text-red-400">
              최장 1년
            </span>
            <span className="text-xs font-semibold text-[var(--fg)]">
              청약 금지
            </span>
          </div>
          <p className="text-[11px] text-[var(--muted)] mt-1.5">
            수도권 1년 / 비수도권 6개월간 청약통장 효력 정지
          </p>
        </div>

        {/* KPI 4 */}
        <div className="p-4 sm:p-5 rounded-2xl bg-[var(--surface)] border border-[var(--line)] shadow-xs hover:border-blue-300 dark:hover:border-blue-800 transition-all group">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-[var(--muted)]">법령 규칙 검증</span>
            <span className="p-1.5 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400">
              <Scale className="w-4 h-4" />
            </span>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl sm:text-3xl font-black text-blue-600 dark:text-blue-400">
              0% 오류
            </span>
            <span className="text-xs font-semibold text-[var(--fg)]">
              결정론 엔진
            </span>
          </div>
          <p className="text-[11px] text-[var(--muted)] mt-1.5">
            2026-11-24 시행령 기준 순수 TypeScript TDD 엔진
          </p>
        </div>
      </div>
    </section>
  );
}
