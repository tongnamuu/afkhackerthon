import { AlertTriangle, ArrowLeft, ArrowRight, Building2, ShieldAlert } from 'lucide-react';
import type { CheongyakInput } from '../engine/types';
import {
  calcPublicRentalAssetLimitsManwon,
  calcPublicRentalIncomeLimitWon,
} from '../engine/evaluator';
import {
  compareSimpleDate,
  formatDurationKorean,
  fullMonthsBetween,
  parseDateString,
} from '../engine/dateUtils';
import { ChoiceGroup } from './ChoiceGroup';
import { DateInput } from './DateInput';

interface Step2TrapCheckProps {
  input: CheongyakInput;
  validationErrors: string[];
  onChange: (patch: Partial<CheongyakInput>) => void;
  onBack: () => void;
  onSubmit: () => void;
}

export function Step2TrapCheck({
  input,
  validationErrors,
  onChange,
  onBack,
  onSubmit,
}: Step2TrapCheckProps) {
  const isPublicRental = input.supplyType === 'public-rental-national';
  const parsedAnnouncement = parseDateString(input.announcementDate);
  const parsedDisposal = parseDateString(input.housingDisposalDate);

  const disposalAfterNotice = Boolean(
    parsedAnnouncement &&
      parsedDisposal &&
      compareSimpleDate(parsedDisposal, parsedAnnouncement) > 0
  );
  const disposalBadge =
    parsedAnnouncement && parsedDisposal
      ? disposalAfterNotice
        ? '공고일 이후 처분 (유주택 주의)'
        : `처분 후 ${formatDurationKorean(
            fullMonthsBetween(parsedDisposal, parsedAnnouncement)
          )} 경과`
      : null;

  const incomeSpec = isPublicRental
    ? calcPublicRentalIncomeLimitWon(
        input.householdSize,
        input.birthBonusChildrenCount,
        input.customIncomeLimits70
      )
    : null;
  const assetSpec = isPublicRental
    ? calcPublicRentalAssetLimitsManwon(
        input.birthBonusChildrenCount,
        input.customAssetLimitManwon,
        input.customCarLimitManwon
      )
    : null;

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[#B45309]" aria-hidden="true" />
          <div className="space-y-1">
            <h1 className="text-base font-bold text-[#78350F] sm:text-lg">
              2단계. 신청자가 가장 자주 놓치는 결격 변수 확인
            </h1>
            <p className="text-xs leading-relaxed text-[#92400E] sm:text-sm">
              {isPublicRental
                ? '국민임대(공공임대)는 민영 일반공급과 달리 60세 부모 주택 예외·소형주택 예외·부부 동시 청약이 모두 배제되며, 소득·총자산·개별 자동차가액과 통장 전환 시점을 엄격히 심사합니다.'
                : '청약홈이나 일반 AI 챗봇에 물어볼 때 빠져서 부적격으로 이어지는 핵심 조건만 추려서 확인합니다. 추측하지 않고 사실 그대로 판정합니다.'}
            </p>
          </div>
        </div>
      </section>

      <section className="space-y-6 rounded-2xl border border-[#E5E8EB] bg-white p-5 shadow-xs sm:p-6">
        {/* 조건 A: 동거 부모님 함정 질문 */}
        {input.livingWithParents && (
          <div className="space-y-5 rounded-xl border border-[#E5E8EB] bg-[#FAFBFD] p-4">
            <div className="border-b border-[#E5E8EB] pb-2.5">
              <span
                className={`inline-block rounded-md px-2 py-0.5 text-[11px] font-bold ${
                  isPublicRental
                    ? 'bg-[#FEF2F2] text-[#B91C1C]'
                    : 'bg-[#EEF4FF] text-[#1B56E8]'
                }`}
              >
                {isPublicRental
                  ? '공공임대 제53조 6호 예외 배제 · 공고문 p.5, p.29'
                  : '제53조 6호 · 별표 1 나목 교차 검증'}
              </span>
              <h2 className="mt-1 text-sm font-bold text-[#191F28]">
                {isPublicRental
                  ? '동거 부모님(직계존속) 주택 소유 확인 (60세 예외 미적용)'
                  : '동거 부모님(직계존속) 주택 소유 · 등본 · 해외 체류 확인'}
              </h2>
            </div>

            {!isPublicRental && (
              <ChoiceGroup
                label="같은 등본에 등재된 부모님 인원"
                value={input.cohabitingParentsCount}
                onChange={(v) => onChange({ cohabitingParentsCount: v })}
                options={[
                  { value: 1, label: '1명 (부 또는 모)' },
                  { value: 2, label: '2명 (부모님 모두)' },
                ]}
              />
            )}

            <ChoiceGroup
              label="동거 부모님 중 한 분이라도 주택(분양권 포함)을 소유하고 계신가요?"
              description={
                isPublicRental
                  ? '공공임대(국민임대)는 만 60세 이상 부모님 주택 예외(제53조 6호)가 적용되지 않아 1채라도 소유 시 유주택 부적격입니다.'
                  : '부모님 중 한 분만 소유해도 두 분 모두 부양가족 가점에서는 제외됩니다.'
              }
              value={input.parentsOwnHouse}
              onChange={(v) => onChange({ parentsOwnHouse: v })}
              options={[
                { value: false, label: '부모님 전원 무주택' },
                {
                  value: true,
                  label: '한 분 이상 주택 소유',
                  hint: isPublicRental
                    ? '국민임대에서는 60세 이상이어도 유주택 부적격'
                    : '60세 무주택 예외와 부양가족 교차 검증',
                },
              ]}
            />

            {input.parentsOwnHouse && (
              <ChoiceGroup
                label="주택을 소유한 부모님(공동명의 시 전원)이 공고일 기준 만 60세 이상인가요?"
                description={
                  isPublicRental
                    ? '국민임대에서는 만 60세 이상이어도 탈락하지만, 결과 화면에서 민영 일반공급과 비교할 때 정확한 대조를 위해 확인합니다.'
                    : '공동명의 중 한 분이라도 만 60세 미만이면 일반공급 무주택 예외(제53조 6호)가 적용되지 않습니다.'
                }
                value={input.allOwningParentsOver60}
                onChange={(v) => onChange({ allOwningParentsOver60: v })}
                options={[
                  {
                    value: true,
                    label: '소유자 전원 만 60세 이상',
                    hint: isPublicRental ? '국민임대 탈락 · 민영 비교 시 예외' : undefined,
                  },
                  {
                    value: false,
                    label: '만 60세 미만 포함',
                    hint: '유주택 판정 위험',
                  },
                ]}
              />
            )}

            {!isPublicRental && (
              <>
                <ChoiceGroup
                  label="공고일 기준 최근 3년 이상 계속 같은 주민등록등본에 등재되어 계신가요?"
                  value={input.parentsCohabited3Years}
                  onChange={(v) => onChange({ parentsCohabited3Years: v })}
                  options={[
                    { value: true, label: '3년 이상 계속 동거' },
                    { value: false, label: '3년 미만 (또는 중간 분리 이력)' },
                  ]}
                />

                <ChoiceGroup
                  label="부모님 중 최근 3년 내 계속 90일을 초과해 해외에 체류하신 분이 있나요?"
                  description="출입국사실증명 기준 연속 90일 초과 체류자는 부양가족에서 제외됩니다(별표 1 나목 4))."
                  columns={3}
                  value={input.parentsOverseasOver90Days}
                  onChange={(v) => onChange({ parentsOverseasOver90Days: v })}
                  options={[
                    { value: 'none', label: '없음 (90일 이하)' },
                    { value: 'one', label: '1명 초과 이력 있음' },
                    { value: 'both', label: '2명 모두 초과' },
                  ]}
                />
              </>
            )}
          </div>
        )}

        {/* 조건 P: 국민임대(공공임대) 전용 소득·자산·통장전환·배점 검증 카드 */}
        {isPublicRental && incomeSpec && assetSpec && (
          <div className="space-y-5 rounded-xl border border-[#C7DAFF] bg-[#F7FAFF] p-4">
            <div className="border-b border-[#DCE6F9] pb-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 rounded-md bg-[#1B56E8] px-2 py-0.5 text-[11px] font-bold text-white">
                  <Building2 className="h-3 w-3" aria-hidden="true" />
                  국민임대 전용 심사 · 공고문 p.1~11
                </span>
                {input.housingManageNo && (
                  <span className="tabular-nums text-[11px] font-semibold text-[#4E5968]">
                    주택관리번호 {input.housingManageNo}
                  </span>
                )}
              </div>
              <h2 className="mt-1.5 text-sm font-bold text-[#191F28]">
                소득 · 총자산 · 개별 자동차가액 · 통장 전환 · 국민임대 배점 확인
              </h2>
              <p className="tabular-nums mt-1 text-xs font-medium text-[#0F3CC9]">
                현재 적용 상한({incomeSpec.clampedSize}인 · {incomeSpec.effectivePercent}%): 월소득{' '}
                {incomeSpec.limitWon.toLocaleString()}원 · 총자산{' '}
                {assetSpec.totalAssetLimitManwon.toLocaleString()}만 원 · 자동차{' '}
                {assetSpec.carLimitManwon.toLocaleString()}만 원
              </p>
            </div>

            <ChoiceGroup
              label="가구원 수 (태아 포함 · 소득 기준 판정)"
              description="1인 가구는 +20%p(90%), 2인 가구는 +10%p(80%) 소득 기준이 완화됩니다."
              columns={4}
              value={Math.min(4, Math.max(1, input.householdSize))}
              onChange={(v) => onChange({ householdSize: v })}
              options={[
                { value: 1, label: '1인', hint: '90% 적용' },
                { value: 2, label: '2인', hint: '80% 적용' },
                { value: 3, label: '3인', hint: '70% 기준' },
                { value: 4, label: '4인 이상', hint: '70% 기준' },
              ]}
            />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <label
                  htmlFor="monthlyHouseholdIncomeManwon"
                  className="block text-sm font-semibold text-[#191F28]"
                >
                  월평균 세전소득 (만 원)
                </label>
                <input
                  id="monthlyHouseholdIncomeManwon"
                  type="text"
                  inputMode="numeric"
                  value={input.monthlyHouseholdIncomeManwon}
                  onChange={(e) => onChange({ monthlyHouseholdIncomeManwon: e.target.value })}
                  placeholder="월 세전소득(만 원) 예: 520"
                  className="tabular-nums w-full rounded-xl border border-[#D1D6DB] bg-white px-3.5 py-2.5 text-sm text-[#191F28] placeholder:text-[#8B95A1] focus:border-[#1B56E8] focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="totalAssetsManwon"
                  className="block text-sm font-semibold text-[#191F28]"
                >
                  총자산가액 (만 원)
                </label>
                <input
                  id="totalAssetsManwon"
                  type="text"
                  inputMode="numeric"
                  value={input.totalAssetsManwon}
                  onChange={(e) => onChange({ totalAssetsManwon: e.target.value })}
                  placeholder="총자산가액(만 원) 예: 28500"
                  className="tabular-nums w-full rounded-xl border border-[#D1D6DB] bg-white px-3.5 py-2.5 text-sm text-[#191F28] placeholder:text-[#8B95A1] focus:border-[#1B56E8] focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="carValueManwon"
                  className="block text-sm font-semibold text-[#191F28]"
                >
                  개별 자동차가액 (만 원)
                </label>
                <input
                  id="carValueManwon"
                  type="text"
                  inputMode="numeric"
                  value={input.carValueManwon}
                  onChange={(e) => onChange({ carValueManwon: e.target.value })}
                  placeholder="자동차가액(만 원, 없으면 0) 예: 4800"
                  className="tabular-nums w-full rounded-xl border border-[#D1D6DB] bg-white px-3.5 py-2.5 text-sm text-[#191F28] placeholder:text-[#8B95A1] focus:border-[#1B56E8] focus:outline-none"
                />
              </div>
            </div>

            <ChoiceGroup
              label="2023.03.28 이후 출산 자녀 가산 (태아·입양 포함)"
              description="출산 자녀가 있으면 소득·총자산·자동차 한도가 모두 완화됩니다(1명 +10% · 2명 이상 +20%)."
              columns={3}
              value={input.birthBonusChildrenCount}
              onChange={(v) => onChange({ birthBonusChildrenCount: v })}
              options={[
                { value: 0, label: '0명 (기본)', hint: '34,500 / 4,542만 원' },
                { value: 1, label: '1명 (+10%)', hint: '37,900 / 4,996만 원' },
                { value: 2, label: '2명+ (+20%)', hint: '41,300 / 5,451만 원' },
              ]}
            />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <ChoiceGroup
                label="공고일 당일·이후 청약통장 전환 여부 (p.2)"
                description="종전 청약저축·예·부금을 공고일 포함 이후 종합저축으로 전환 시 순위확인서 발급 불가로 탈락합니다."
                value={input.convertedAccountAfterNotice}
                onChange={(v) => onChange({ convertedAccountAfterNotice: v })}
                options={[
                  { value: false, label: '전환 없음 (또는 공고일 전 전환)' },
                  { value: true, label: '공고일 당일·이후 전환', hint: '순위확인서 불가 탈락' },
                ]}
              />

              <ChoiceGroup
                label="동일유형(국민임대) 예비입주자 기존 선정 여부 (p.1)"
                description="기존 국민임대 예비입주자 대기 중 새로 선정되면 종전 예비지위가 자동 탈락합니다."
                value={input.existingSameTypeWaitlist}
                onChange={(v) => onChange({ existingSameTypeWaitlist: v })}
                options={[
                  { value: false, label: '기존 예비입주자 없음' },
                  { value: true, label: '기존 선정 이력 있음', hint: '종전 지위 자동 탈락' },
                ]}
              />
            </div>

            <ChoiceGroup
              label="당해 주택건설지역 계속거주기간 (전용 50㎡ 미만 배점 · 최대 3점)"
              columns={4}
              value={input.localResidencyYears}
              onChange={(v) => onChange({ localResidencyYears: v })}
              options={[
                { value: 'under-1', label: '1년 미만', hint: '0점' },
                { value: '1-to-3', label: '1~3년', hint: '1점' },
                { value: '3-to-5', label: '3~5년', hint: '2점' },
                { value: 'over-5', label: '5년 이상', hint: '3점' },
              ]}
            />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor="recognizedPaymentCount"
                  className="block text-sm font-semibold text-[#191F28]"
                >
                  청약통장 순위확인서 인정 납입횟수 (최대 6점)
                </label>
                <input
                  id="recognizedPaymentCount"
                  type="text"
                  inputMode="numeric"
                  value={input.recognizedPaymentCount}
                  onChange={(e) => onChange({ recognizedPaymentCount: e.target.value })}
                  placeholder="인정 납입횟수(회) 예: 30"
                  className="tabular-nums w-full rounded-xl border border-[#D1D6DB] bg-white px-3.5 py-2.5 text-sm text-[#191F28] placeholder:text-[#8B95A1] focus:border-[#1B56E8] focus:outline-none"
                />
              </div>

              <ChoiceGroup
                label="과거 LH 국민임대 계약 감점 (p.11)"
                columns={3}
                value={input.lhPastContractPenalty}
                onChange={(v) => onChange({ lhPastContractPenalty: v })}
                options={[
                  { value: 'none', label: '없음' },
                  { value: 'within-1y', label: '1년 내 (-5점)' },
                  { value: 'within-3y', label: '3년 내 (-3점)' },
                ]}
              />
            </div>
          </div>
        )}

        {/* 조건 B: 과거 주택 처분일 확인 */}
        {input.ownHousingHistory === 'disposed' && (
          <div className="space-y-4 rounded-xl border border-[#E5E8EB] bg-[#FAFBFD] p-4">
            <div className="border-b border-[#E5E8EB] pb-2">
              <span className="inline-block rounded-md bg-[#EEF4FF] px-2 py-0.5 text-[11px] font-bold text-[#1B56E8]">
                별표 1 가목 · 제53조 1호
              </span>
              <h2 className="mt-1 text-sm font-bold text-[#191F28]">과거 주택 처분일 상세 확인</h2>
            </div>

            <DateInput
              id="housingDisposalDate"
              label="가장 최근 주택을 처분(매도 등기 완료)한 날짜"
              value={input.housingDisposalDate}
              onChange={(v) => onChange({ housingDisposalDate: v })}
              placeholder="최근 처분일 예: 2024-05-20 (숫자 8자리 가능)"
              helperBadge={disposalBadge}
              helperBadgeTone={disposalAfterNotice ? 'amber' : 'blue'}
            />

            <ChoiceGroup
              label="상속으로 취득한 공유지분을 부적격 통보 후 3개월 내 처분한 경우인가요?"
              value={input.disposalInheritanceExempt}
              onChange={(v) => onChange({ disposalInheritanceExempt: v })}
              options={[
                { value: false, label: '일반 매도·처분 (처분일부터 무주택 재기산)' },
                { value: true, label: '상속 공유지분 3개월 내 처분 예외 (제53조 1호)' },
              ]}
            />
          </div>
        )}

        {/* 조건 C: 소형·저가주택 기준 검증 (제53조 9호) */}
        {input.ownHousingHistory === 'small-low-price' && (
          <div className="space-y-4 rounded-xl border border-[#E5E8EB] bg-[#FAFBFD] p-4">
            <div className="border-b border-[#E5E8EB] pb-2">
              <span className="inline-block rounded-md bg-[#EEF4FF] px-2 py-0.5 text-[11px] font-bold text-[#1B56E8]">
                {isPublicRental
                  ? '공공임대 제53조 9호 예외 배제 (20㎡ 이하 1호만 예외)'
                  : '제53조 9호 개정 기준 검증'}
              </span>
              <h2 className="mt-1 text-sm font-bold text-[#191F28]">
                소형·저가주택 면적 및 공시가격 확인 (1호 보유 한정)
              </h2>
            </div>

            <ChoiceGroup
              label="보유 중인 주택 유형"
              value={input.smallHouseKind}
              onChange={(v) => onChange({ smallHouseKind: v })}
              options={[
                {
                  value: 'non-apartment',
                  label: '비아파트 (빌라·다세대·연립·단독)',
                  hint: isPublicRental
                    ? '국민임대는 전용 20㎡ 이하 1호만 예외'
                    : '85㎡ 이하 · 수도권 5억 / 비수도권 3억 이하',
                },
                {
                  value: 'apartment',
                  label: '아파트',
                  hint: isPublicRental
                    ? '국민임대는 전용 20㎡ 이하 1호만 예외'
                    : '60㎡ 이하 · 수도권 1.6억 / 비수도권 1억 이하',
                },
              ]}
            />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor="smallHouseAreaSqm"
                  className="block text-sm font-semibold text-[#191F28]"
                >
                  주거전용면적 (㎡)
                </label>
                <input
                  id="smallHouseAreaSqm"
                  type="text"
                  inputMode="decimal"
                  value={input.smallHouseAreaSqm}
                  onChange={(e) => onChange({ smallHouseAreaSqm: e.target.value })}
                  placeholder="전용면적(㎡) 예: 54"
                  className="tabular-nums w-full rounded-xl border border-[#D1D6DB] bg-white px-3.5 py-2.5 text-sm text-[#191F28] placeholder:text-[#8B95A1] focus:border-[#1B56E8] focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="smallHousePriceManwon"
                  className="block text-sm font-semibold text-[#191F28]"
                >
                  주택공시가격 (만 원 단위 · 시세 아님)
                </label>
                <input
                  id="smallHousePriceManwon"
                  type="text"
                  inputMode="numeric"
                  value={input.smallHousePriceManwon}
                  onChange={(e) => onChange({ smallHousePriceManwon: e.target.value })}
                  placeholder="공시가격(만 원) 예: 38000 (3억 8천)"
                  className="tabular-nums w-full rounded-xl border border-[#D1D6DB] bg-white px-3.5 py-2.5 text-sm text-[#191F28] placeholder:text-[#8B95A1] focus:border-[#1B56E8] focus:outline-none"
                />
              </div>
            </div>
          </div>
        )}

        {/* 조건 D: 만 30세 미만 자녀 해외 체류 (민영·노부모 가점제 전용) */}
        {!isPublicRental && input.unmarriedChildrenUnder30 > 0 && (
          <ChoiceGroup
            label="미혼 자녀 중 공고일 현재 계속 90일 초과 해외 체류 중인 자녀가 있나요?"
            value={input.childrenUnder30OverseasCount}
            onChange={(v) => onChange({ childrenUnder30OverseasCount: v })}
            options={[
              { value: 0, label: '없음 (국내 거주 또는 90일 이하)' },
              { value: 1, label: '1명 이상 공고일 현재 계속 90일 초과 체류 중' },
            ]}
          />
        )}

        {/* 조건 D-2: 만 30세 이상 미혼 자녀 확인 (민영·노부모 가점제 전용) */}
        {!isPublicRental && (
          <>
            <ChoiceGroup
              label="같은 등본에 만 30세 이상 미혼 자녀가 함께 등재되어 있나요?"
              description="만 30세 이상 미혼 자녀는 최근 1년 이상 계속 동거 및 90일 초과 해외 체류 없음 요건을 충족해야 부양가족으로 인정됩니다."
              value={input.unmarriedChildrenOver30}
              onChange={(v) => onChange({ unmarriedChildrenOver30: v })}
              options={[
                { value: 0, label: '해당 없음' },
                { value: 1, label: '1명 이상 있음' },
              ]}
            />

            {input.unmarriedChildrenOver30 > 0 && (
              <ChoiceGroup
                label="만 30세 이상 미혼 자녀가 최근 1년 이상 계속 동거 중이며, 최근 1년 내 90일 초과 해외 체류 이력이 없나요?"
                value={input.childrenOver30Eligible}
                onChange={(v) => onChange({ childrenOver30Eligible: v })}
                options={[
                  { value: true, label: '네 (1년 계속 동거 · 해외 90일 초과 없음)' },
                  { value: false, label: '아니오 (1년 미만 또는 해외 90일 초과)' },
                ]}
              />
            )}
          </>
        )}

        {/* 조건 E: 세대원 중복 청약 점검 */}
        <div className="space-y-4 rounded-xl border border-[#E5E8EB] bg-[#FAFBFD] p-4">
          <div className="border-b border-[#E5E8EB] pb-2">
            <span className="inline-block rounded-md bg-[#FEF2F2] px-2 py-0.5 text-[11px] font-bold text-[#B91C1C]">
              {isPublicRental
                ? '공공임대 1세대 1주택 원칙 · 공고문 p.1, p.5, p.26'
                : '제55조 · 부적격 사유 2위(30.8%)'}
            </span>
            <h2 className="mt-1 text-sm font-bold text-[#191F28]">
              {isPublicRental
                ? '국민임대 동일 단지 세대원·배우자 중복 청약 여부'
                : '동일 당첨자 발표일 단지 세대원 중복 청약 여부'}
            </h2>
          </div>

          <ChoiceGroup
            label={
              isPublicRental
                ? '같은 세대원 또는 배우자(세대분리 포함)가 본 국민임대 단지에 함께 청약할 예정인가요?'
                : '같은 세대원 중 당첨자 발표일이 같은 단지에 함께 청약할 예정인 분이 있나요?'
            }
            description={
              isPublicRental
                ? '민영 일반공급과 달리 국민임대에서는 법적 부부(세대분리 포함) 동시 청약도 1세대 1주택 원칙 위반으로 전부 무효·부적격 처리됩니다.'
                : '법적 부부 동시 청약은 허용(선접수 1건 유효)되지만, 부모·성년 자녀 등 다른 세대원과 함께 청약하면 모두 부적격 처리됩니다.'
            }
            columns={3}
            value={input.duplicateApply}
            onChange={(v) => onChange({ duplicateApply: v })}
            options={[
              { value: 'none', label: '본인만 단독 청약' },
              {
                value: 'spouse',
                label: '배우자와 부부 동시 청약',
                hint: isPublicRental ? '국민임대 전부 무효·부적격' : '선접수 1건 유효',
              },
              {
                value: 'other-member',
                label: '부부 외 세대원도 청약',
                hint: isPublicRental ? '1세대 1주택 위반 무효' : '동시 당첨 시 부적격',
              },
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
              누락된 입력 항목을 확인해 주세요
            </div>
            <ul className="mt-1.5 list-disc space-y-1 pl-5">
              {validationErrors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex flex-col-reverse gap-2.5 pt-2 sm:flex-row">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#D1D6DB] bg-white px-4 py-3.5 text-sm font-semibold text-[#333D4B] hover:bg-[#F2F4F6] sm:w-40"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            이전 단계
          </button>

          <button
            type="button"
            onClick={onSubmit}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#1B56E8] px-5 py-3.5 text-base font-bold text-white shadow-sm transition-colors hover:bg-[#1446C4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B56E8]"
          >
            {isPublicRental
              ? '최종 국민임대 자격·배점 판정 보기'
              : '최종 가점 및 부적격 판정 보기'}
            <ArrowRight className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </section>
    </div>
  );
}
