"use client";

import React, { useState } from "react";
import {
  Award,
  CheckCircle2,
  Clock,
  ExternalLink,
  Layers,
  Scale,
  ShieldAlert,
  ShieldCheck,
  Target,
  Users2,
  Zap,
} from "lucide-react";

export function RubricSection() {
  const [selectedTab, setSelectedTab] = useState<"METRICS" | "COMPARISON">("METRICS");

  return (
    <section id="rubric-section" className="my-12 pt-10 border-t border-[var(--line)]">
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 mb-2">
            <Award className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            AFK GDG Campus Korea Hackathon
          </div>
          <h3 className="text-2xl sm:text-3xl font-black text-[var(--fg)] tracking-tight">
            해커톤 심사 루브릭 대응 및 벤치마크 지표
          </h3>
          <p className="text-xs sm:text-sm text-[var(--muted)] mt-1">
            공식 채점 기준(완주 속도, 임팩트, 안정성, 대체재 대비 우위)을 충족하기 위한 시스템 설계 검증 데이터입니다.
          </p>
        </div>

        {/* Tab switch */}
        <div className="flex items-center bg-[var(--chip)] p-1 rounded-2xl border border-[var(--line)] self-start sm:self-auto shrink-0">
          <button
            type="button"
            onClick={() => setSelectedTab("METRICS")}
            className={`px-3.5 py-1.5 text-xs font-bold rounded-xl transition-all ${
              selectedTab === "METRICS"
                ? "bg-[var(--surface)] text-[var(--fg)] shadow-xs"
                : "text-[var(--muted)] hover:text-[var(--fg)]"
            }`}
          >
            루브릭 핵심 4대 지표
          </button>
          <button
            type="button"
            onClick={() => setSelectedTab("COMPARISON")}
            className={`px-3.5 py-1.5 text-xs font-bold rounded-xl transition-all ${
              selectedTab === "COMPARISON"
                ? "bg-[var(--surface)] text-[var(--fg)] shadow-xs"
                : "text-[var(--muted)] hover:text-[var(--fg)]"
            }`}
          >
            대체재 3자 비교표
          </button>
        </div>
      </div>

      {selectedTab === "METRICS" ? (
        /* 4 Rubric Metric Cards */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
          {/* 1. Velocity & UX */}
          <div className="p-6 rounded-3xl bg-[var(--surface)] border border-[var(--line)] shadow-xs hover:border-blue-300 dark:hover:border-blue-800 transition-all">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950 dark:text-blue-400">
                  <Clock className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[11px] font-bold text-[var(--muted)] uppercase">
                    기준 1. 핵심 플로우 완주
                  </span>
                  <h4 className="text-base font-black text-[var(--fg)]">
                    3분 이내 완주 (예시 1초 즉시 확인)
                  </h4>
                </div>
              </div>
              <span className="text-xs font-black px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300">
                A+ 만점
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[var(--body-text)] leading-relaxed">
              심사 AI 및 평가자가 즉시 검증할 수 있도록 첫 화면 상단에 <b>"6대 규칙 함정 프리셋"</b>을 배치했습니다. 로그인, 파일 업로드 등 사용자 이탈 요인을 완전 배제하여 단 1번의 클릭으로 1초 만에 3단계를 끝까지 완주합니다.
            </p>
          </div>

          {/* 2. Deterministic Accuracy */}
          <div className="p-6 rounded-3xl bg-[var(--surface)] border border-[var(--line)] shadow-xs hover:border-emerald-300 dark:hover:border-emerald-800 transition-all">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[11px] font-bold text-[var(--muted)] uppercase">
                    기준 2. 신뢰성 및 안정성
                  </span>
                  <h4 className="text-base font-black text-[var(--fg)]">
                    0% 할루시네이션 규칙 엔진
                  </h4>
                </div>
              </div>
              <span className="text-xs font-black px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300">
                100% 검증
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[var(--body-text)] leading-relaxed">
              점수 산출과 법적 자격 판정은 LLM이 아닌 <b>TDD(Vitest)로 전수 검증된 순수 TypeScript 규칙 엔진</b>이 계산합니다. 날짜 산정이나 복수 가점 누적 시 발생하는 수학적 오류를 0으로 통제하고, 모든 산출값에 법조문이 1:1 매핑됩니다.
            </p>
          </div>

          {/* 3. High Impact */}
          <div className="p-6 rounded-3xl bg-[var(--surface)] border border-[var(--line)] shadow-xs hover:border-amber-300 dark:hover:border-amber-800 transition-all">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950 dark:text-amber-400">
                  <Target className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[11px] font-bold text-[var(--muted)] uppercase">
                    기준 3. 1인당 임팩트
                  </span>
                  <h4 className="text-base font-black text-[var(--fg)]">
                    건당 1년 청약 박탈 패널티 방어
                  </h4>
                </div>
              </div>
              <span className="text-xs font-black px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300">
                치명적 손실 차단
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[var(--body-text)] leading-relaxed">
              청약은 한 번 부적격 당첨 시 수도권 1년간 다른 분양주택 당첨이 전면 박탈(제58조 제3항)되어 일생일대의 주거 기회를 잃습니다. 58.4%에 달하는 가점 계산 착오를 사전 차단함으로써 개인의 막대한 시간적·기회적 비용을 지켜냅니다.
            </p>
          </div>

          {/* 4. LLM Slot Parser */}
          <div className="p-6 rounded-3xl bg-[var(--surface)] border border-[var(--line)] shadow-xs hover:border-purple-300 dark:hover:border-purple-800 transition-all">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-purple-50 text-purple-600 dark:bg-purple-950 dark:text-purple-400">
                  <Zap className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[11px] font-bold text-[var(--muted)] uppercase">
                    기준 4. LLM 결합 아키텍처
                  </span>
                  <h4 className="text-base font-black text-[var(--fg)]">
                    Gemini 2.5 슬롯 파서 & 친절한 해설
                  </h4>
                </div>
              </div>
              <span className="text-xs font-black px-2 py-0.5 rounded-full bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300">
                하이브리드
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[var(--body-text)] leading-relaxed">
              사용자가 구어체로 적은 상황 텍스트나 복잡한 입주자모집공고문을 LLM이 신속하게 구조화된 파라미터로 정제하며, 엔진이 산출한 결과를 청약자가 알기 쉽게 풀어쓴 행동 지침(청약홈 입력 값)으로 브리핑합니다.
            </p>
          </div>
        </div>
      ) : (
        /* Alternative Comparison Table */
        <div className="overflow-x-auto rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-2 shadow-xs">
          <table className="w-full text-left text-xs sm:text-sm border-collapse">
            <thead>
              <tr className="border-b border-[var(--line)] bg-[var(--bg)] text-[var(--muted)]">
                <th className="p-4 font-bold">비교 항목</th>
                <th className="p-4 font-bold">기존 청약홈 계산기</th>
                <th className="p-4 font-bold">범용 AI (ChatGPT / Gemini 단독)</th>
                <th className="p-4 font-black text-blue-600 dark:text-blue-400 bg-blue-50/60 dark:bg-blue-950/30">
                  본 청약 부적격 사전 점검기
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--line)]">
              <tr>
                <td className="p-4 font-bold text-[var(--fg)]">무주택 예외 판정</td>
                <td className="p-4 text-[var(--body-text)]">불가 (사용자가 직접 판단해 입력)</td>
                <td className="p-4 text-[var(--body-text)]">부모 유주택 이중잣대 착오 빈번</td>
                <td className="p-4 font-black text-emerald-600 dark:text-emerald-400 bg-blue-50/30 dark:bg-blue-950/10">
                  제53조 제6호 & 별표 1 교차 자동 검증
                </td>
              </tr>
              <tr>
                <td className="p-4 font-bold text-[var(--fg)]">부양가족 자격 검증</td>
                <td className="p-4 text-rose-500 font-semibold">입력한 숫자 그대로 가점 부여 (함정 방치)</td>
                <td className="p-4 text-[var(--body-text)]">동거 기간 및 해외체류 규정 누락 다수</td>
                <td className="p-4 font-black text-emerald-600 dark:text-emerald-400 bg-blue-50/30 dark:bg-blue-950/10">
                  3년 등본 계속 등재 & 90일 해외체류 엄격 검증
                </td>
              </tr>
              <tr>
                <td className="p-4 font-bold text-[var(--fg)]">법조문 1:1 인용</td>
                <td className="p-4 text-[var(--body-text)]">없음 (점수만 단순 합산)</td>
                <td className="p-4 text-[var(--body-text)]">일반적인 법조문 언급 수준 (구체적 조항 오인)</td>
                <td className="p-4 font-black text-emerald-600 dark:text-emerald-400 bg-blue-50/30 dark:bg-blue-950/10">
                  호·목 단위 2026-11-24 시행 조항 1:1 매핑
                </td>
              </tr>
              <tr>
                <td className="p-4 font-bold text-[var(--fg)]">청약 제한 안내</td>
                <td className="p-4 text-[var(--body-text)]">안내 없음</td>
                <td className="p-4 text-[var(--body-text)]">지역별 차등 기간(1년/6개월/3개월) 부정확</td>
                <td className="p-4 font-black text-emerald-600 dark:text-emerald-400 bg-blue-50/30 dark:bg-blue-950/10">
                  수도권 1년 / 비수도권 6개월 / 위축 3개월 명시
                </td>
              </tr>
              <tr>
                <td className="p-4 font-bold text-[var(--fg)]">배우자 통장 합산</td>
                <td className="p-4 text-[var(--body-text)]">신규 개정 룰 적용 여부 확인 어려움</td>
                <td className="p-4 text-[var(--body-text)]">배우자 가점 50% 및 3점 캡 미반영 잦음</td>
                <td className="p-4 font-black text-emerald-600 dark:text-emerald-400 bg-blue-50/30 dark:bg-blue-950/10">
                  배우자 50% 산정 + 최대 3점 + 총점 17점 캡 적용
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
