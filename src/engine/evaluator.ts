import type {
  BirthBonusChildrenCount,
  CategoryBreakdown,
  CheongyakInput,
  EvaluationResult,
  LhPastContractPenalty,
  LocalResidencyYears,
  TrapAlert,
} from './types';
import {
  addYears,
  compareSimpleDate,
  formatDurationKorean,
  formatSimpleDate,
  fullMonthsBetween,
  fullYearsBetween,
  maxSimpleDate,
  minSimpleDate,
  parseDateString,
  type SimpleDate,
} from './dateUtils';

/** 2025년 도시근로자 가구당 월평균소득 70% 기본 기준표 (원 단위, 공고문 p.6) */
export const DEFAULT_PUBLIC_RENTAL_INCOME_70: Record<number, number> = {
  1: 2669354,
  2: 4106389,
  3: 5717900,
  4: 6161541,
  5: 6528890,
  6: 6934384,
  7: 7339879,
  8: 7745373,
};

/** 국민임대 기본 자산보유 기준표 (만 원 단위, 출산자녀 0/1/2+명, 공고문 p.6~7) */
export const DEFAULT_PUBLIC_RENTAL_ASSET_LIMIT_MANWON = 34500;
export const DEFAULT_PUBLIC_RENTAL_CAR_LIMIT_MANWON = 4542;

const DEFAULT_ASSET_LIMITS_BY_BIRTH: Record<BirthBonusChildrenCount, number> = {
  0: 34500,
  1: 37900,
  2: 41300,
};

const DEFAULT_CAR_LIMITS_BY_BIRTH: Record<BirthBonusChildrenCount, number> = {
  0: 4542,
  1: 4996,
  2: 5451,
};

function getBanDurationText(
  region: CheongyakInput['region'],
  supplyType: CheongyakInput['supplyType']
): string {
  if (supplyType === 'public-rental-national') {
    return '국민임대(공공임대) 부적격·중복신청 시 당첨(예비입주자 선정) 즉시 취소 및 무효 처리';
  }
  switch (region) {
    case 'metro':
      return '수도권(또는 규제지역) 기준 당첨 취소 및 1년간 다른 분양주택 당첨 제한';
    case 'non-metro':
      return '비수도권 비규제지역 기준 당첨 취소 및 6개월간 다른 분양주택 당첨 제한';
    case 'shrinking':
      return '위축지역 기준 당첨 취소 및 3개월간 다른 분양주택 당첨 제한';
  }
}

/** 별표 1 제1호 가목: 무주택기간 점수 (최대 32점) */
export function calcHomelessScore(months: number): number {
  const years = Math.floor(months / 12);
  if (years >= 15) return 32;
  return (years + 1) * 2;
}

/** 별표 1 제1호 나목: 부양가족 수 점수 (최대 35점) */
export function calcDependentsScore(count: number): number {
  const safeCount = Math.max(0, count);
  return 5 + Math.min(safeCount, 6) * 5;
}

/** 별표 1 제1호 다목: 본인 청약통장 가입기간 점수 (최대 17점) */
export function calcSelfSubscriptionScore(months: number): number {
  if (months < 6) return 1;
  if (months < 12) return 2;
  const years = Math.floor(months / 12);
  if (years >= 15) return 17;
  return years + 2;
}

/** 별표 1 비고 2: 배우자 청약통장 가입기간 50% 합산 점수 (최대 3점) */
export function calcSpouseSubscriptionBonus(months: number): number {
  // 50% 환산: 원 1년 미만 -> 6개월 미만(1점), 원 1년~2년 미만 -> 6개월~1년 미만(2점), 원 2년 이상 -> 1년 이상(3점)
  if (months < 12) return 1;
  if (months < 24) return 2;
  return 3;
}

/** 국민임대 가구원수 + 출산자녀 가산 반영 월평균소득 상한 (원 단위, 공고문 p.6~7) */
export function calcPublicRentalIncomeLimitWon(
  householdSize: number,
  birthBonusChildrenCount: BirthBonusChildrenCount,
  customIncomeLimits70?: Record<number, number>
): { limitWon: number; effectivePercent: number; base70Won: number; clampedSize: number } {
  const clampedSize = Math.min(8, Math.max(1, Math.round(householdSize || 1)));
  const customVal = customIncomeLimits70?.[clampedSize];
  const base70Won =
    typeof customVal === 'number' && Number.isFinite(customVal) && customVal > 0
      ? Math.round(customVal)
      : DEFAULT_PUBLIC_RENTAL_INCOME_70[clampedSize];

  const householdBonusPct = clampedSize === 1 ? 20 : clampedSize === 2 ? 10 : 0;
  const birthBonusPct =
    birthBonusChildrenCount === 2 ? 20 : birthBonusChildrenCount === 1 ? 10 : 0;
  const effectivePercent = 70 + householdBonusPct + birthBonusPct;

  const limitWon =
    effectivePercent === 70 ? base70Won : Math.round((base70Won * effectivePercent) / 70);

  return { limitWon, effectivePercent, base70Won, clampedSize };
}

/** 국민임대 총자산 및 자동차가액 상한 (만 원 단위, 출산자녀 가산 반영, 공고문 p.6~7) */
export function calcPublicRentalAssetLimitsManwon(
  birthBonusChildrenCount: BirthBonusChildrenCount,
  customAssetLimitManwon?: number,
  customCarLimitManwon?: number
): { totalAssetLimitManwon: number; carLimitManwon: number; bonusPercent: number } {
  const bonusPercent =
    birthBonusChildrenCount === 2 ? 20 : birthBonusChildrenCount === 1 ? 10 : 0;

  const hasCustomAsset =
    typeof customAssetLimitManwon === 'number' &&
    Number.isFinite(customAssetLimitManwon) &&
    customAssetLimitManwon > 0 &&
    customAssetLimitManwon !== DEFAULT_PUBLIC_RENTAL_ASSET_LIMIT_MANWON;

  const hasCustomCar =
    typeof customCarLimitManwon === 'number' &&
    Number.isFinite(customCarLimitManwon) &&
    customCarLimitManwon > 0 &&
    customCarLimitManwon !== DEFAULT_PUBLIC_RENTAL_CAR_LIMIT_MANWON;

  const totalAssetLimitManwon = hasCustomAsset
    ? Math.round(customAssetLimitManwon * (1 + bonusPercent / 100))
    : DEFAULT_ASSET_LIMITS_BY_BIRTH[birthBonusChildrenCount];

  const carLimitManwon = hasCustomCar
    ? Math.round(customCarLimitManwon * (1 + bonusPercent / 100))
    : DEFAULT_CAR_LIMITS_BY_BIRTH[birthBonusChildrenCount];

  return { totalAssetLimitManwon, carLimitManwon, bonusPercent };
}

/** 국민임대 전용 50㎡ 미만 당해 주택건설지역 계속거주기간 배점 (최대 3점, 공고문 p.10) */
export function calcPublicRentalResidencyScore(years: LocalResidencyYears): number {
  switch (years) {
    case 'under-1':
      return 0;
    case '1-to-3':
      return 1;
    case '3-to-5':
      return 2;
    case 'over-5':
      return 3;
  }
}

/** 국민임대 청약통장 순위확인서 인정 납입횟수 배점 (최대 6점, 공고문 p.10) */
export function calcPublicRentalPaymentScore(recognizedCount: number): number {
  if (recognizedCount < 6) return 0;
  if (recognizedCount <= 12) return 1;
  if (recognizedCount <= 24) return 2;
  if (recognizedCount <= 36) return 3;
  if (recognizedCount <= 48) return 4;
  if (recognizedCount <= 60) return 5;
  return 6;
}

/** 국민임대 과거 공사 계약 감점 (0 / -3 / -5점, 공고문 p.11) */
export function calcPublicRentalPastContractPenalty(penalty: LhPastContractPenalty): number {
  switch (penalty) {
    case 'none':
      return 0;
    case 'within-3y':
      return -3;
    case 'within-1y':
      return -5;
  }
}

function parseOptionalNonNegativeNumber(raw: string): { valid: boolean; value: number } {
  const cleaned = raw.replace(/,/g, '').trim();
  if (cleaned === '') {
    return { valid: true, value: 0 };
  }
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num < 0) {
    return { valid: false, value: 0 };
  }
  return { valid: true, value: num };
}

function evaluatePublicRentalNational(
  input: CheongyakInput,
  dates: {
    announcementDate: SimpleDate;
    birthDate: SimpleDate;
    marriageDate: SimpleDate | null;
    disposalDate: SimpleDate | null;
  },
  numeric: {
    smallArea: number;
    monthlyIncomeManwon: number;
    totalAssetsManwon: number;
    carValueManwon: number;
    recognizedPayments: number;
  },
  banDurationText: string
): EvaluationResult {
  const { announcementDate, birthDate, marriageDate, disposalDate } = dates;
  const applicantAge = fullYearsBetween(birthDate, announcementDate);
  const traps: TrapAlert[] = [];
  const familyChecklist: string[] = [];
  const disqualifyReasons: string[] = [];

  // =========================================================================
  // 1. 무주택세대구성원 자격 판정 (공고문 p.4, p.5, [붙임1] p.29)
  // =========================================================================
  let isHomelessEligible = true;
  const homelessDetails: string[] = [];
  const homelessLawIds: string[] = ['PUB_ART53_STRICT'];
  let homelessStatus: CategoryBreakdown['status'] = 'ok';
  let homelessHeadline = '무주택세대구성원 자격 인정';

  if (applicantAge < 19) {
    homelessStatus = 'caution';
    homelessDetails.push(
      `공고일 기준 만 ${applicantAge}세(미성년자)입니다. 국민임대는 원칙적으로 성년자(만 19세 이상)만 신청 가능합니다(자녀 양육 세대주 등 예외 사유 제외, 공고문 p.4).`
    );
    traps.push({
      id: 'public-rental-minor-applicant',
      severity: 'warning',
      title: '미성년자(만 19세 미만)는 원칙적으로 국민임대주택 신청이 불가합니다',
      summary: `공고일 기준 만 ${applicantAge}세는 민법상 미성년자로 국민임대 신청 자격이 제한됩니다(단, 자녀를 양육하거나 직계존속 사망·실종 등으로 형제자매를 부양하는 세대주 등 공고문 p.4 예외 제외).`,
      impactNote: '미성년자 예외 사유에 해당하지 않으면 서류 심사에서 부적격 탈락합니다.',
      lawIds: ['PUB_ART53_STRICT'],
    });
  }

  // 1-A. 본인·배우자 주택 이력 판정 (제53조 9호 소형·저가주택 예외 미적용!)
  if (input.ownHousingHistory === 'regular-owned') {
    isHomelessEligible = false;
    homelessStatus = 'disqualified';
    homelessHeadline = '유주택자 (무주택세대구성원 미충족)';
    disqualifyReasons.push('본인·배우자 일반 주택(분양권) 소유');
    homelessDetails.push(
      '본인 또는 배우자가 일반 주택·분양권을 소유하고 있어 국민임대 무주택세대구성원 요건을 충족하지 못합니다.'
    );
    traps.push({
      id: 'own-regular-house',
      severity: 'critical',
      title: '본인·배우자 주택(분양권) 소유로 국민임대 신청 불가',
      summary:
        '국민임대주택은 입주자모집공고일부터 입주 시까지 무주택세대구성원 요건을 유지해야 합니다.',
      impactNote: '유주택 상태로 신청하면 주택소유 전산 조회에서 즉시 부적격 탈락합니다.',
      lawIds: ['PUB_ART53_STRICT'],
    });
  } else if (input.ownHousingHistory === 'small-low-price') {
    homelessLawIds.push('ART53_9');
    if (numeric.smallArea > 0 && numeric.smallArea <= 20) {
      homelessStatus = 'caution';
      homelessHeadline = '전용 20㎡ 이하 1호 예외 인정 (소형·저가 예외는 미적용)';
      homelessDetails.push(
        `전용면적 ${numeric.smallArea}㎡(20㎡ 이하 1호)에 해당해 예외적으로 무주택으로 볼 수 있습니다(제53조 제3호). 단, 2호 이상 보유 시 부적격입니다.`
      );
      traps.push({
        id: 'public-rental-20sqm-info',
        severity: 'info',
        title: '공공임대에서는 전용 20㎡ 이하 주택 1호 예외만 인정됩니다',
        summary:
          '민영주택의 소형·저가주택 예외(제53조 제9호)는 국민임대에 적용되지 않으나, 전용면적 20㎡ 이하 주택(분양권 포함) 1호만 보유한 경우 예외적으로 무주택으로 인정합니다(제53조 제3호).',
        impactNote: '20㎡ 이하라도 2호 이상 보유하면 유주택 부적격 처리됩니다.',
        lawIds: ['PUB_ART53_STRICT', 'ART53_9'],
      });
    } else {
      isHomelessEligible = false;
      homelessStatus = 'disqualified';
      homelessHeadline = '공공임대: 소형·저가주택 예외 미적용 (유주택 부적격)';
      disqualifyReasons.push('공공임대 소형·저가주택(제53조 9호) 예외 미적용');
      homelessDetails.push(
        `입력하신 소형·저가주택(전용 ${numeric.smallArea}㎡)은 민영주택 일반공급 예외(제53조 제9호) 대상일 수 있으나, 국민임대(공공임대)에서는 제53조 제9호가 적용되지 않아 유주택 부적격입니다(전용 20㎡ 이하 1호만 예외, 공고문 [붙임1] p.29).`
      );
      traps.push({
        id: 'public-rental-no-art53-9',
        severity: 'critical',
        title: '국민임대에서는 소형·저가주택 무주택 예외(제53조 9호)가 적용되지 않습니다',
        summary: `전용 ${numeric.smallArea}㎡ 소형·저가주택은 민영 일반공급에서는 무주택 간주 특례가 가능하지만, 공공임대(국민임대)에서는 제53조 제9호가 배제되어 전용 20㎡ 이하 1호 예외 외에는 모두 유주택으로 판정됩니다(공고문 [붙임1] p.29).`,
        impactNote: '소형 빌라·아파트를 보유한 채 국민임대를 신청하면 주택소유 조회에서 부적격 탈락합니다.',
        lawIds: ['PUB_ART53_STRICT', 'ART53_9'],
      });
    }
  } else if (input.ownHousingHistory === 'rural-old-exempt') {
    homelessLawIds.push('ART53_2');
    homelessStatus = 'caution';
    homelessHeadline = '비도시 면 지역 노후·상속 단독주택 예외 인정';
    homelessDetails.push(
      '수도권 외 비도시·면 지역 노후/상속 단독주택 예외(제53조 제2호)는 공공임대에서도 무주택으로 인정됩니다.'
    );
  } else if (input.ownHousingHistory === 'disposed' && disposalDate) {
    if (compareSimpleDate(disposalDate, announcementDate) > 0) {
      isHomelessEligible = false;
      homelessStatus = 'disqualified';
      homelessHeadline = '공고일 기준 주택 미처분 (유주택)';
      disqualifyReasons.push('공고일 기준 주택 미처분');
      homelessDetails.push(
        `주택 처분일(${formatSimpleDate(disposalDate)})이 입주자모집공고일(${formatSimpleDate(announcementDate)}) 이후이므로 공고일 기준 유주택자입니다.`
      );
      traps.push({
        id: 'public-rental-disposal-after-notice',
        severity: 'critical',
        title: '입주자모집공고일 이후 주택 처분은 공고일 기준 유주택 부적격입니다',
        summary: `처분일(${formatSimpleDate(disposalDate)})이 공고일(${formatSimpleDate(announcementDate)})보다 늦어 무주택세대구성원 자격을 충족하지 못합니다.`,
        impactNote: '공고일 이전 등기상 처분이 완료된 경우에만 무주택으로 인정됩니다.',
        lawIds: ['PUB_ART53_STRICT'],
      });
    } else if (input.disposalInheritanceExempt) {
      homelessLawIds.push('ART53_1');
      homelessDetails.push(
        '상속 공유지분 부적격 통보 후 3개월 내 처분 예외(제53조 제1호)가 적용되어 무주택으로 인정됩니다.'
      );
    } else {
      homelessDetails.push(
        `공고일(${formatSimpleDate(announcementDate)}) 이전 주택 처분(${formatSimpleDate(disposalDate)}) 완료로 본인·배우자 무주택 요건을 충족합니다.`
      );
    }
  } else {
    homelessDetails.push('본인·배우자 주택 보유 이력 없음 (무주택).');
  }

  // 1-B. 동거 부모님 주택 소유 판정 (공공임대는 제53조 제6호 만 60세 예외 미적용!)
  if (input.livingWithParents && input.parentsOwnHouse) {
    homelessLawIds.push('ART53_6');
    isHomelessEligible = false;
    homelessStatus = 'disqualified';
    homelessHeadline = input.allOwningParentsOver60
      ? '공공임대: 60세 이상 부모 주택 예외 미적용 (유주택 부적격)'
      : '공공임대: 동거 부모 주택 소유 (유주택 부적격)';
    disqualifyReasons.push(
      input.allOwningParentsOver60
        ? '공공임대 60세 이상 부모 주택 예외(제53조 6호) 미적용'
        : '동거 부모 주택 소유'
    );
    homelessDetails.push(
      input.allOwningParentsOver60
        ? '민영 일반공급에서는 만 60세 이상 부모님 주택이 무주택 예외(제53조 제6호)로 인정되지만, 국민임대(공공임대)에서는 이 예외가 배제되어 유주택 부적격 판정됩니다(공고문 p.5, [붙임1] p.29).'
        : '동일 등본의 부모님이 주택을 소유하고 있어 무주택세대구성원 요건을 충족하지 못합니다.'
    );
    traps.push({
      id: 'public-rental-no-art53-6',
      severity: 'critical',
      title: '국민임대(공공임대)에서는 60세 이상 부모 주택 예외(제53조 6호)가 적용되지 않습니다',
      summary:
        '민영주택 일반공급과 달리 국민임대주택 등 공공임대에서는 만 60세 이상 직계존속이 주택·분양권을 소유한 경우에도 무주택 예외(제53조 제6호)가 적용되지 않아 세대원 전원 무주택 요건을 탈락합니다(공고문 p.5, [붙임1] p.29).',
      impactNote:
        '만 60세 이상 유주택 부모님과 같은 주민등록등본에 등재된 채 국민임대를 신청하면 주택소유 전산 조회에서 즉시 유주택 부적격 처리됩니다.',
      lawIds: ['PUB_ART53_STRICT', 'ART53_6'],
    });
    familyChecklist.push(
      '세대원 전원(만 60세 이상 동거 부모·분리 배우자 포함) 주택 및 분양권 미소유 확인 (공공임대는 60세 예외 미적용)'
    );
  }

  // =========================================================================
  // 2. 소득 및 자산보유 기준 점검 (공고문 p.6~7)
  // =========================================================================
  const incomeSpec = calcPublicRentalIncomeLimitWon(
    input.householdSize,
    input.birthBonusChildrenCount,
    input.customIncomeLimits70
  );
  const assetSpec = calcPublicRentalAssetLimitsManwon(
    input.birthBonusChildrenCount,
    input.customAssetLimitManwon,
    input.customCarLimitManwon
  );

  const monthlyIncomeWon = Math.round(numeric.monthlyIncomeManwon * 10000);
  const incomeExceeded = monthlyIncomeWon > incomeSpec.limitWon;
  const assetExceeded = numeric.totalAssetsManwon > assetSpec.totalAssetLimitManwon;
  const carExceeded = numeric.carValueManwon > assetSpec.carLimitManwon;

  const incomeAssetDetails: string[] = [];
  let incomeAssetStatus: CategoryBreakdown['status'] = 'ok';
  const incomeAssetIssues: string[] = [];

  if (input.birthBonusChildrenCount > 0) {
    incomeAssetDetails.push(
      `2023.03.28 이후 출산 자녀 ${
        input.birthBonusChildrenCount === 2 ? '2명 이상' : '1명'
      } 가산(+${assetSpec.bonusPercent}%p) 적용: 소득·총자산·자동차 기준이 모두 완화되었습니다.`
    );
  }

  if (incomeExceeded) {
    const excessWon = monthlyIncomeWon - incomeSpec.limitWon;
    incomeAssetStatus = 'disqualified';
    incomeAssetIssues.push('월평균소득 초과');
    disqualifyReasons.push(`월평균소득 +${excessWon.toLocaleString()}원 초과`);
    incomeAssetDetails.push(
      `월평균소득 초과: 입력 ${monthlyIncomeWon.toLocaleString()}원(${numeric.monthlyIncomeManwon.toLocaleString()}만 원) > ${incomeSpec.clampedSize}인 가구 ${incomeSpec.effectivePercent}% 상한 ${incomeSpec.limitWon.toLocaleString()}원 (+${excessWon.toLocaleString()}원 초과)`
    );
    traps.push({
      id: 'public-rental-income-exceeded',
      severity: 'critical',
      title: `세대 월평균소득 기준 초과 (+${excessWon.toLocaleString()}원)`,
      summary: `${incomeSpec.clampedSize}인 가구 적용 기준(${incomeSpec.effectivePercent}%, 월 ${incomeSpec.limitWon.toLocaleString()}원 이하)보다 입력 소득(월 ${monthlyIncomeWon.toLocaleString()}원)이 ${excessWon.toLocaleString()}원 초과합니다(공고문 p.6).`,
      impactNote: '사회보장정보시스템 소득 조회에서 기준을 1원이라도 초과하면 국민임대 부적격 탈락합니다.',
      lawIds: ['PUB_INCOME_ASSET'],
    });
  } else {
    incomeAssetDetails.push(
      `월평균소득 충족: ${monthlyIncomeWon.toLocaleString()}원 ≤ ${incomeSpec.clampedSize}인 가구 ${incomeSpec.effectivePercent}% 상한 ${incomeSpec.limitWon.toLocaleString()}원`
    );
  }

  if (assetExceeded) {
    const excessManwon = numeric.totalAssetsManwon - assetSpec.totalAssetLimitManwon;
    incomeAssetStatus = 'disqualified';
    incomeAssetIssues.push('총자산가액 초과');
    disqualifyReasons.push(`총자산 +${excessManwon.toLocaleString()}만 원 초과`);
    incomeAssetDetails.push(
      `총자산가액 초과: 입력 ${numeric.totalAssetsManwon.toLocaleString()}만 원 > 상한 ${assetSpec.totalAssetLimitManwon.toLocaleString()}만 원 (+${excessManwon.toLocaleString()}만 원 초과)`
    );
    traps.push({
      id: 'public-rental-asset-exceeded',
      severity: 'critical',
      title: `총자산가액 기준 초과 (+${excessManwon.toLocaleString()}만 원)`,
      summary: `세대원 전원 합산 총자산가액(${numeric.totalAssetsManwon.toLocaleString()}만 원)이 국민임대 기준(${assetSpec.totalAssetLimitManwon.toLocaleString()}만 원 이하)을 ${excessManwon.toLocaleString()}만 원 초과합니다(공고문 p.6~7).`,
      impactNote: '부동산·금융자산·자동차 합계에서 부채를 차감한 총자산이 기준 초과 시 부적격 탈락합니다.',
      lawIds: ['PUB_INCOME_ASSET'],
    });
  } else {
    incomeAssetDetails.push(
      `총자산가액 충족: ${numeric.totalAssetsManwon.toLocaleString()}만 원 ≤ 상한 ${assetSpec.totalAssetLimitManwon.toLocaleString()}만 원`
    );
  }

  if (carExceeded) {
    const excessManwon = numeric.carValueManwon - assetSpec.carLimitManwon;
    incomeAssetStatus = 'disqualified';
    incomeAssetIssues.push('자동차가액 초과');
    disqualifyReasons.push(`자동차가액 +${excessManwon.toLocaleString()}만 원 초과`);
    incomeAssetDetails.push(
      `개별 자동차가액 초과: 입력 ${numeric.carValueManwon.toLocaleString()}만 원 > 상한 ${assetSpec.carLimitManwon.toLocaleString()}만 원 (+${excessManwon.toLocaleString()}만 원 초과)`
    );
    traps.push({
      id: 'public-rental-car-exceeded',
      severity: 'critical',
      title: `개별 자동차가액 기준 초과 (+${excessManwon.toLocaleString()}만 원)`,
      summary: `입력한 차량가액(${numeric.carValueManwon.toLocaleString()}만 원)이 국민임대 기준(${assetSpec.carLimitManwon.toLocaleString()}만 원 이하)을 ${excessManwon.toLocaleString()}만 원 초과합니다(공고문 p.6~7).`,
      impactNote: '총자산 기준을 충족하더라도 세대원이 보유한 개별 자동차 중 1대라도 기준을 초과하면 즉시 부적격 탈락합니다.',
      lawIds: ['PUB_INCOME_ASSET'],
    });
  } else {
    incomeAssetDetails.push(
      `개별 자동차가액 충족: ${numeric.carValueManwon.toLocaleString()}만 원 ≤ 상한 ${assetSpec.carLimitManwon.toLocaleString()}만 원`
    );
  }

  const incomeAssetHeadline =
    incomeAssetIssues.length > 0
      ? `기준 초과 부적격 (${incomeAssetIssues.join(' · ')})`
      : `소득(${incomeSpec.effectivePercent}%) · 총자산 · 자동차 기준 모두 충족`;

  familyChecklist.push(
    '세대원 전원(분리 배우자 포함)의 월평균 세전소득·총자산(부동산+금융+자동차-부채)·개별 차량가액 기준 확인'
  );

  // =========================================================================
  // 3. 청약통장 전환 함정 & 순위확인서 인정 납입횟수 배점 (공고문 p.2, p.10)
  // =========================================================================
  const paymentScore = calcPublicRentalPaymentScore(numeric.recognizedPayments);
  const subDetails: string[] = [];
  const subLawIds: string[] = ['PUB_ACCOUNT_SWITCH', 'PUB_SCORE_RULE'];
  let subStatus: CategoryBreakdown['status'] = 'ok';
  let subHeadline = `인정 납입횟수 ${numeric.recognizedPayments}회 (${paymentScore}점 / 6점)`;

  subDetails.push(
    `청약통장 순위확인서 인정 납입횟수 ${numeric.recognizedPayments}회 → 납입횟수 배점 ${paymentScore}점 / 6점 (실제 입금횟수가 아닌 순위확인서 인정 회차 기준)`
  );

  if (input.convertedAccountAfterNotice) {
    subStatus = 'disqualified';
    subHeadline = '공고일 당일·이후 청약통장 전환 (순위확인서 발급 불가 탈락)';
    disqualifyReasons.push('공고일 당일·이후 청약통장 전환');
    subDetails.push(
      `입주자모집공고일(${formatSimpleDate(announcementDate)}) 당일 또는 이후 종전 청약저축·예·부금을 주택청약종합저축으로 전환한 경우 순위확인서 발급 불가로 청약 신청 불가 또는 탈락 처리됩니다(공고문 p.2).`
    );
    traps.push({
      id: 'public-rental-account-switch-trap',
      severity: 'critical',
      title: '공고일 당일·이후 청약통장 전환 시 순위확인서 발급 불가로 탈락합니다',
      summary: `종전 통장을 공고일(${formatSimpleDate(announcementDate)}) 당일 또는 이후 주택청약종합저축으로 전환하면 청약통장 순위(가입)확인서가 발급되지 않아 신청 불가 또는 심사 탈락 처리됩니다(공고문 p.2).`,
      impactNote: '통장 전환은 반드시 공고일 전일까지 완료했어야 하며, 전환 이력이 있다면 이번 모집 신청 전 은행 확인이 필수입니다.',
      lawIds: ['PUB_ACCOUNT_SWITCH'],
    });
  } else {
    subDetails.push('공고일 당일·이후 청약통장 전환 이력 없음 (순위확인서 발급 가능).');
  }

  // =========================================================================
  // 4. 국민임대 배점 항목 (거주기간 + 미성년자녀 + 신혼부부 + 과거 계약 감점, p.10~11)
  // =========================================================================
  const residencyScore = calcPublicRentalResidencyScore(input.localResidencyYears);
  const residencyLabelMap: Record<LocalResidencyYears, string> = {
    'under-1': '1년 미만 (0점)',
    '1-to-3': '1년 이상 ~ 3년 미만 (1점)',
    '3-to-5': '3년 이상 ~ 5년 미만 (2점)',
    'over-5': '5년 이상 (3점)',
  };

  const minorChildrenCount = Math.max(
    0,
    input.unmarriedChildrenUnder30,
    input.birthBonusChildrenCount
  );
  const minorChildrenScore = minorChildrenCount >= 3 ? 3 : minorChildrenCount === 2 ? 2 : 0;

  let newlywedScore = 0;
  let newlywedDetail = '신혼부부 배점 미적용 (0점 / 혼인 7년 이내 기혼 시 3점)';
  if (input.maritalStatus === 'married' && marriageDate) {
    const within7Years = compareSimpleDate(announcementDate, addYears(marriageDate, 7)) <= 0;
    const marriageMonths = fullMonthsBetween(marriageDate, announcementDate);
    if (within7Years) {
      newlywedScore = 3;
      newlywedDetail = `신혼부부 배점 적용: 혼인신고 후 ${formatDurationKorean(marriageMonths)} (7년 이내 · +3점)`;
    } else {
      newlywedDetail = `신혼부부 배점 미적용: 혼인신고 후 ${formatDurationKorean(marriageMonths)} 경과 (7년 초과 · 0점)`;
    }
  }

  const penaltyPoints = calcPublicRentalPastContractPenalty(input.lhPastContractPenalty);
  const scoreDetails: string[] = [
    `당해 주택건설지역 계속거주기간: ${residencyLabelMap[input.localResidencyYears]}`,
    `미성년자녀수 배점(만 19세 미만·태아 포함 기준): ${minorChildrenCount}명 (${minorChildrenScore}점 / 3점)`,
    newlywedDetail,
  ];
  let scoreStatus: CategoryBreakdown['status'] = 'ok';

  if (penaltyPoints < 0) {
    scoreStatus = 'caution';
    const periodLabel = input.lhPastContractPenalty === 'within-1y' ? '최근 1년 이내' : '최근 3년 이내';
    scoreDetails.push(
      `과거 공사(LH) 국민임대 계약 감점: ${periodLabel} 계약 사실 확인 → ${penaltyPoints}점 감점 (공고문 p.11)`
    );
    traps.push({
      id: 'public-rental-past-contract-penalty',
      severity: 'warning',
      title: `과거 LH 국민임대 계약 이력 감점 적용 (${penaltyPoints}점)`,
      summary: `공고일 기준 ${periodLabel} 한국토지주택공사 국민임대주택 계약 사실이 있어 배점 합계에서 ${Math.abs(penaltyPoints)}점이 감점됩니다(공고문 p.11).`,
      impactNote: `감점을 반영하지 않으면 실제 배점보다 +${Math.abs(penaltyPoints)}점 높게 착각할 수 있습니다.`,
      lawIds: ['PUB_SCORE_RULE'],
    });
  } else {
    scoreDetails.push('과거 공사(LH) 국민임대 계약 감점 없음 (0점).');
  }

  const otherScoreSubtotal = residencyScore + minorChildrenScore + newlywedScore + penaltyPoints;
  const rawPublicScore = residencyScore + paymentScore + minorChildrenScore + newlywedScore;
  const verifiedScore = rawPublicScore + penaltyPoints;
  const naiveScore = rawPublicScore;
  const overclaimGap = Math.max(0, naiveScore - verifiedScore);

  const scoreHeadline =
    penaltyPoints < 0
      ? `거주·자녀·신혼 ${residencyScore + minorChildrenScore + newlywedScore}점 + 계약감점 ${penaltyPoints}점 = ${otherScoreSubtotal}점`
      : `거주 ${residencyScore}점 · 자녀 ${minorChildrenScore}점 · 신혼 ${newlywedScore}점 (합 ${otherScoreSubtotal}점 / 9점)`;

  // =========================================================================
  // 5. 1세대 1주택 중복 청약 & 예비입주자 중복 선정 점검 (공고문 p.1, p.5, p.26)
  // =========================================================================
  let dupStatus: CategoryBreakdown['status'] = 'ok';
  let dupHeadline = '1세대 1주택 단독 신청 확인';
  const dupDetails: string[] = [];

  if (input.duplicateApply === 'spouse') {
    dupStatus = 'disqualified';
    dupHeadline = '부부 동시 청약 불가 (국민임대 1세대 1주택 중복 무효)';
    disqualifyReasons.push('부부 동시 청약(1세대 1주택 중복 무효)');
    dupDetails.push(
      '민영주택 일반공급과 달리 국민임대주택은 1세대 1주택 원칙이 적용되어 부부(세대분리 배우자 포함) 동시 청약도 중복 신청으로 전부 무효·부적격 처리됩니다(공고문 p.1, p.5, p.26).'
    );
    traps.push({
      id: 'public-rental-spouse-duplicate',
      severity: 'critical',
      title: '국민임대에서는 부부 동시 청약도 중복 신청으로 전부 무효 처리됩니다',
      summary:
        '민영 일반공급의 부부 동시 청약 허용(선접수 1건 유효)과 정반대로, 국민임대(공공임대)에서는 배우자(세대분리 포함)와 함께 신청하면 1세대 1주택 원칙 위반으로 전부 무효·부적격 처리됩니다(공고문 p.1, p.5, p.26).',
      impactNote: '반드시 부부 중 1명만 단독으로 신청해야 합니다.',
      lawIds: ['PUB_ONE_HOUSEHOLD'],
    });
    familyChecklist.push(
      '배우자(세대분리 포함)와 동일 국민임대 단지에 중복 신청하지 않도록 1인만 접수 확인'
    );
  } else if (input.duplicateApply === 'other-member') {
    dupStatus = 'disqualified';
    dupHeadline = '동일 세대원 중복 청약 (전부 무효·부적격)';
    disqualifyReasons.push('동일 세대원 중복 청약');
    dupDetails.push(
      '동일 세대 내 부모·자녀 등 다른 세대원이 같은 단지에 중복 신청하면 1세대 1주택 원칙 위반으로 전부 무효·부적격 처리됩니다(공고문 p.1, p.5).'
    );
    traps.push({
      id: 'other-member-duplicate',
      severity: 'critical',
      title: '동일 세대원 중복 청약 시 전부 무효·부적격 처리됩니다',
      summary:
        '국민임대주택은 1세대 1주택 원칙에 따라 같은 세대 내 2인 이상이 중복 신청할 수 없으며, 중복 신청이 확인되면 전부 무효 처리됩니다(공고문 p.1, p.5).',
      impactNote: '반드시 세대 내 대표 1인만 신청해야 합니다.',
      lawIds: ['PUB_ONE_HOUSEHOLD'],
    });
    familyChecklist.push(
      '동일 주민등록등본의 부모·성년 자녀·형제가 같은 국민임대 단지에 중복 신청하지 않도록 사전 합의'
    );
  } else {
    dupDetails.push('본인 단독 신청 예정으로 1세대 1주택 중복 신청 위험이 없습니다.');
  }

  if (input.existingSameTypeWaitlist) {
    if (dupStatus === 'ok') {
      dupStatus = 'caution';
      dupHeadline = '기존 국민임대 예비입주자 지위 자동 탈락 주의';
    }
    dupDetails.push(
      '동일유형(국민임대) 예비입주자로 이미 선정된 상태에서 새로 예비입주자로 선정되면 기존 예비입주자 지위는 자동 탈락합니다(공고문 p.1).'
    );
    traps.push({
      id: 'public-rental-existing-waitlist',
      severity: 'warning',
      title: '동일유형(국민임대) 예비입주자 재선정 시 기존 예비지위가 자동 탈락합니다',
      summary:
        '이미 다른 국민임대주택 예비입주자로 대기 중인 경우, 본 모집에서 새로 예비입주자로 선정되면 종전 국민임대 예비입주자 지위가 자동 상실됩니다(공고문 p.1).',
      impactNote: '기존 대기 중인 단지의 순번과 본 단지의 입주 가능 시기를 비교한 뒤 결정하세요.',
      lawIds: ['PUB_ONE_HOUSEHOLD'],
    });
  }

  // =========================================================================
  // 6. 종합 판정 집계
  // =========================================================================
  const hasDisqualifyingFailure = disqualifyReasons.length > 0;

  let verdict: EvaluationResult['verdict'] = 'eligible';
  let verdictTitle = '국민임대 사전 점검 통과 · 신청 가능';
  let verdictSubtitle = `공고일(${formatSimpleDate(announcementDate)}) 기준 무주택·소득·자산·중복신청 요건을 충족하며, 전용 50㎡ 미만 예상 배점은 ${verifiedScore}점(15점 만점)입니다.`;

  if (hasDisqualifyingFailure) {
    verdict = 'disqualified';
    verdictTitle = '국민임대 부적격 고위험 · 지금 신청하면 탈락 위험';
    verdictSubtitle = `총 ${disqualifyReasons.length}건의 부적격 사유(${disqualifyReasons.join(' · ')})가 적발되었습니다. ${banDurationText}.`;
  } else if (overclaimGap > 0) {
    verdict = 'caution-overclaim';
    verdictTitle = `국민임대 자격 충족 · 단 과거 계약 감점(${penaltyPoints}점) 반영 필요`;
    verdictSubtitle = `무주택·소득·자산 기준은 충족하지만 과거 LH 국민임대 계약 감점을 반영한 실제 배점은 ${verifiedScore}점(감점 미반영 ${naiveScore}점)입니다.`;
  } else if (traps.some((t) => t.severity === 'warning')) {
    verdictTitle = '국민임대 자격 충족 · 신청 전 주의 사항 확인 필요';
    verdictSubtitle = `핵심 자격 기준은 충족하나(예상 배점 ${verifiedScore}점 / 15점) 예비입주자 자동 탈락 등 아래 경고 항목을 반드시 확인하세요.`;
  }

  const breakdowns: CategoryBreakdown[] = [
    {
      key: 'homeless',
      label: '무주택세대구성원 자격 (공공임대 기준)',
      score: null,
      maxScore: null,
      status: homelessStatus,
      headline: homelessHeadline,
      explanation: `공고일 기준 만 ${applicantAge}세 · 공공임대는 제53조 6호(60세 부모)·9호(소형·저가) 예외 미적용`,
      details: homelessDetails,
      lawIds: Array.from(new Set(homelessLawIds)),
    },
    {
      key: 'income-asset',
      label: '소득 · 총자산 · 자동차가액 기준',
      score: null,
      maxScore: null,
      status: incomeAssetStatus,
      headline: incomeAssetHeadline,
      explanation: `${incomeSpec.clampedSize}인 가구 월평균소득 ${incomeSpec.effectivePercent}% · 총자산 ${assetSpec.totalAssetLimitManwon.toLocaleString()}만 원 · 자동차 ${assetSpec.carLimitManwon.toLocaleString()}만 원 한도`,
      details: incomeAssetDetails,
      lawIds: ['PUB_INCOME_ASSET'],
    },
    {
      key: 'subscription',
      label: '청약통장 전환 함정 · 인정 납입횟수 배점',
      score: paymentScore,
      maxScore: 6,
      status: subStatus,
      headline: subHeadline,
      explanation: '공고일 당일·이후 통장 전환 탈락 검증 및 순위확인서 인정 납입횟수 배점(최대 6점)',
      details: subDetails,
      lawIds: Array.from(new Set(subLawIds)),
    },
    {
      key: 'dependents',
      label: '국민임대 배점 항목 (거주·자녀·신혼·감점)',
      score: otherScoreSubtotal,
      maxScore: 9,
      status: scoreStatus,
      headline: scoreHeadline,
      explanation: '전용 50㎡ 미만 기준 계속거주(3) · 미성년자녀(3) · 신혼부부(3) 및 과거 계약 감점(-3/-5)',
      details: scoreDetails,
      lawIds: ['PUB_SCORE_RULE'],
    },
    {
      key: 'duplicate',
      label: '1세대 1주택 중복청약 · 예비입주자 점검',
      score: null,
      maxScore: null,
      status: dupStatus,
      headline: dupHeadline,
      explanation: '공공임대 1세대 1주택 원칙(부부 동시 청약 포함 중복 무효) 및 동일유형 예비지위 상실 점검',
      details: dupDetails,
      lawIds: ['PUB_ONE_HOUSEHOLD'],
    },
  ];

  return {
    valid: true,
    validationErrors: [],
    verdict,
    verdictTitle,
    verdictSubtitle,
    isHomelessEligible,
    verifiedScore,
    naiveScore,
    overclaimGap,
    scoreScaleMax: 15,
    evaluationMode: 'public-rental',
    banDurationText,
    applicantAge,
    traps,
    breakdowns,
    familyChecklist,
  };
}

export function evaluateCheongyak(input: CheongyakInput): EvaluationResult {
  const isPublicRental = input.supplyType === 'public-rental-national';
  const validationErrors: string[] = [];

  const announcementDate = parseDateString(input.announcementDate);
  const birthDate = parseDateString(input.birthDate);
  const subscriptionDate = parseDateString(input.subscriptionDate);

  if (!announcementDate) {
    validationErrors.push('입주자모집공고일을 YYYY-MM-DD 형식으로 입력해 주세요. (예: 2026-12-05)');
  }
  if (!birthDate) {
    validationErrors.push('신청자 생년월일을 YYYY-MM-DD 형식으로 입력해 주세요. (예: 1994-05-10)');
  }
  if (!subscriptionDate) {
    validationErrors.push('본인 청약통장 가입일을 YYYY-MM-DD 형식으로 입력해 주세요. (예: 2018-03-01)');
  }

  const marriageDate =
    input.maritalStatus === 'married' ? parseDateString(input.marriageDate) : null;
  if (input.maritalStatus === 'married' && !marriageDate) {
    validationErrors.push('기혼인 경우 혼인신고일을 YYYY-MM-DD 형식으로 입력해 주세요.');
  }

  const disposalDate =
    input.ownHousingHistory === 'disposed' ? parseDateString(input.housingDisposalDate) : null;
  if (input.ownHousingHistory === 'disposed' && !disposalDate) {
    validationErrors.push('과거 주택 처분 이력이 있는 경우 최근 주택 처분일을 입력해 주세요.');
  }

  const spouseSubDate =
    input.maritalStatus === 'married' && input.spouseSubscriptionDate.trim() !== ''
      ? parseDateString(input.spouseSubscriptionDate)
      : null;
  if (
    input.maritalStatus === 'married' &&
    input.spouseSubscriptionDate.trim() !== '' &&
    !spouseSubDate
  ) {
    validationErrors.push('배우자 청약통장 가입일은 YYYY-MM-DD 형식으로 입력하거나 비워 두세요.');
  }

  if (announcementDate && birthDate && compareSimpleDate(birthDate, announcementDate) >= 0) {
    validationErrors.push('신청자 생년월일은 입주자모집공고일보다 이전이어야 합니다.');
  }
  if (
    announcementDate &&
    subscriptionDate &&
    compareSimpleDate(subscriptionDate, announcementDate) > 0
  ) {
    validationErrors.push('청약통장 가입일은 입주자모집공고일 이전이어야 합니다.');
  }
  if (announcementDate && marriageDate && compareSimpleDate(marriageDate, announcementDate) > 0) {
    validationErrors.push('혼인신고일은 입주자모집공고일 이전이어야 합니다.');
  }

  let smallArea = 0;
  let smallPrice = 0;
  if (input.ownHousingHistory === 'small-low-price') {
    smallArea = Number(input.smallHouseAreaSqm);
    smallPrice = Number(input.smallHousePriceManwon);
    if (!Number.isFinite(smallArea) || smallArea <= 0) {
      validationErrors.push('소형·저가주택의 전용면적(㎡)을 숫자로 입력해 주세요.');
    }
    if (!isPublicRental && (!Number.isFinite(smallPrice) || smallPrice <= 0)) {
      validationErrors.push('소형·저가주택의 공시가격(만 원)을 숫자로 입력해 주세요.');
    }
  }

  let monthlyIncomeManwon = 0;
  let totalAssetsManwon = 0;
  let carValueManwon = 0;
  let recognizedPayments = 0;

  if (isPublicRental) {
    const incomeParsed = parseOptionalNonNegativeNumber(input.monthlyHouseholdIncomeManwon ?? '');
    if (!incomeParsed.valid) {
      validationErrors.push('세대 월평균소득(만 원)을 0 이상의 숫자로 입력해 주세요.');
    }
    monthlyIncomeManwon = incomeParsed.value;

    const assetParsed = parseOptionalNonNegativeNumber(input.totalAssetsManwon ?? '');
    if (!assetParsed.valid) {
      validationErrors.push('총자산가액(만 원)을 0 이상의 숫자로 입력해 주세요.');
    }
    totalAssetsManwon = assetParsed.value;

    const carParsed = parseOptionalNonNegativeNumber(input.carValueManwon ?? '');
    if (!carParsed.valid) {
      validationErrors.push('개별 자동차가액(만 원)을 0 이상의 숫자로 입력해 주세요.');
    }
    carValueManwon = carParsed.value;

    const paymentParsed = parseOptionalNonNegativeNumber(input.recognizedPaymentCount ?? '');
    if (!paymentParsed.valid) {
      validationErrors.push('청약통장 순위확인서 인정 납입횟수를 0 이상의 숫자로 입력해 주세요.');
    }
    recognizedPayments = Math.floor(paymentParsed.value);
  }

  const banDurationText = getBanDurationText(input.region, input.supplyType);

  if (validationErrors.length > 0 || !announcementDate || !birthDate || !subscriptionDate) {
    return {
      valid: false,
      validationErrors,
      verdict: 'disqualified',
      verdictTitle: '입력 값을 확인해 주세요',
      verdictSubtitle: validationErrors[0] ?? '필수 날짜 또는 숫자 항목이 비어 있습니다.',
      isHomelessEligible: false,
      verifiedScore: 0,
      naiveScore: 0,
      overclaimGap: 0,
      scoreScaleMax: isPublicRental ? 15 : 84,
      evaluationMode: isPublicRental ? 'public-rental' : 'private-points',
      banDurationText,
      applicantAge: 0,
      traps: [],
      breakdowns: [],
      familyChecklist: [],
    };
  }

  if (isPublicRental) {
    return evaluatePublicRentalNational(
      input,
      { announcementDate, birthDate, marriageDate, disposalDate },
      {
        smallArea,
        monthlyIncomeManwon,
        totalAssetsManwon,
        carValueManwon,
        recognizedPayments,
      },
      banDurationText
    );
  }

  const applicantAge = fullYearsBetween(birthDate, announcementDate);
  const traps: TrapAlert[] = [];
  const familyChecklist: string[] = [];

  // =========================================================================
  // 1. 무주택 여부 및 무주택기간 점수 (최대 32점)
  // =========================================================================
  let isHomelessEligible = true;
  const homelessDetails: string[] = [];
  const homelessLawIds: string[] = ['ANN1_1A'];
  let homelessStatus: CategoryBreakdown['status'] = 'ok';
  let homelessHeadline = '무주택 인정';

  // 1-A. 본인·배우자 주택 이력 판정
  if (input.ownHousingHistory === 'regular-owned') {
    isHomelessEligible = false;
    homelessStatus = 'disqualified';
    homelessHeadline = '유주택자 (무주택 요건 미충족)';
    homelessDetails.push('본인 또는 배우자가 일반 주택·분양권을 소유하고 있어 유주택자로 판정됩니다.');
    traps.push({
      id: 'own-regular-house',
      severity: 'critical',
      title: '본인·배우자 주택(분양권) 소유로 무주택 자격 미충족',
      summary:
        '일반 주택이나 입주권·분양권을 보유 중이면 무주택 세대구성원 요건이 필요한 가점제·특별공급에 신청할 수 없습니다.',
      impactNote: '무주택으로 오기입 신청 시 부적격 당첨 처리됩니다.',
      lawIds: ['ANN1_1A', 'ART58_BAN'],
    });
  } else if (input.ownHousingHistory === 'small-low-price') {
    homelessLawIds.push('ART53_9');
    const isMetro = input.region === 'metro';
    const maxArea = input.smallHouseKind === 'apartment' ? 60 : 85;
    const maxPrice =
      input.smallHouseKind === 'apartment'
        ? isMetro
          ? 16000
          : 10000
        : isMetro
          ? 50000
          : 30000;
    const kindLabel = input.smallHouseKind === 'apartment' ? '아파트' : '비아파트(빌라·다세대 등)';
    const regionLabel = isMetro ? '수도권' : '비수도권';

    if (smallArea <= maxArea && smallPrice <= maxPrice) {
      homelessHeadline = `소형·저가 ${kindLabel} 무주택 예외 인정`;
      homelessStatus = 'caution';
      homelessDetails.push(
        `${kindLabel} 전용 ${smallArea}㎡ · 공시가격 ${smallPrice.toLocaleString()}만 원으로 ${regionLabel} 기준(${maxArea}㎡ 이하 · ${maxPrice.toLocaleString()}만 원 이하)을 충족해 무주택 1호 예외가 적용됩니다.`
      );
      traps.push({
        id: 'small-house-exempt-info',
        severity: 'info',
        title: `제53조 제9호 소형·저가 ${kindLabel} 무주택 예외 적용`,
        summary: `개정된 기준(${kindLabel} ${maxArea}㎡ 이하, ${regionLabel} 공시가격 ${maxPrice.toLocaleString()}만 원 이하)을 충족하여 무주택자로 인정됩니다.`,
        impactNote:
          '반드시 시세가 아니라 입주자모집공고일 기준 주택공시가격이며, 세대원 전체 기준 1호만 보유해야 합니다.',
        lawIds: ['ART53_9'],
      });
    } else {
      isHomelessEligible = false;
      homelessStatus = 'disqualified';
      homelessHeadline = '소형·저가주택 기준 초과 (유주택 판정)';
      homelessDetails.push(
        `입력하신 ${kindLabel}(${smallArea}㎡ / 공시가격 ${smallPrice.toLocaleString()}만 원)이 ${regionLabel} 무주택 인정 상한(${maxArea}㎡ / ${maxPrice.toLocaleString()}만 원)을 초과합니다.`
      );
      traps.push({
        id: 'small-house-exceeded',
        severity: 'critical',
        title: '소형·저가주택 무주택 인정 기준 초과 (부적격 위험)',
        summary: `${kindLabel} ${regionLabel} 기준(${maxArea}㎡ 이하 · 공시가격 ${maxPrice.toLocaleString()}만 원 이하)을 초과하여 무주택으로 인정되지 않습니다.`,
        impactNote: '무주택으로 신청하면 전산 조회에서 유주택 부적격으로 취소됩니다.',
        lawIds: ['ART53_9', 'ART58_BAN'],
      });
    }
  } else if (input.ownHousingHistory === 'rural-old-exempt') {
    homelessLawIds.push('ART53_2');
    homelessHeadline = '비도시 면 지역 노후·상속 주택 예외 인정';
    homelessStatus = 'caution';
    homelessDetails.push(
      '수도권 외 비도시·면 지역 노후/상속 단독주택 예외(제53조 제2호)를 적용해 무주택으로 판정했습니다.'
    );
  } else if (input.ownHousingHistory === 'disposed' && disposalDate) {
    if (compareSimpleDate(disposalDate, announcementDate) > 0) {
      isHomelessEligible = false;
      homelessStatus = 'disqualified';
      homelessHeadline = '공고일 기준 주택 미처분 (유주택)';
      homelessDetails.push(
        `입력한 처분일(${formatSimpleDate(disposalDate)})이 입주자모집공고일(${formatSimpleDate(announcementDate)}) 이후이므로 공고일 기준 유주택자입니다.`
      );
    } else if (input.disposalInheritanceExempt) {
      homelessLawIds.push('ART53_1');
      homelessDetails.push(
        '상속 공유지분을 부적격 통보 후 3개월 내 처분한 예외(제53조 제1호)로 보아 처분일 초기화 없이 무주택기간을 산정합니다.'
      );
    } else {
      homelessDetails.push(
        `주택 처분일(${formatSimpleDate(disposalDate)})과 기산 기준일 중 더 늦은 날부터 무주택기간을 다시 기산합니다.`
      );
    }
  }

  // 1-B. 동거 부모님 주택 소유에 따른 무주택 여부 판정 (제53조 제6호)
  if (input.livingWithParents && input.parentsOwnHouse) {
    homelessLawIds.push('ART53_6');
    if (input.supplyType === 'elderly-parent-special') {
      isHomelessEligible = false;
      homelessStatus = 'disqualified';
      homelessHeadline = '노부모부양 특공: 60세 예외 미적용 (유주택 부적격)';
      homelessDetails.push(
        '노부모부양 특별공급에서는 만 60세 이상 직계존속 주택 소유 무주택 예외(제53조 제6호)가 적용되지 않아 유주택자로 판정됩니다.'
      );
      traps.push({
        id: 'elderly-special-no-art53-6',
        severity: 'critical',
        title: '노부모부양 특별공급에서는 60세 이상 부모 주택 예외가 적용되지 않습니다',
        summary:
          '일반공급에서는 만 60세 이상 부모님 집이 무주택으로 인정되지만, 노부모부양 특별공급(및 공공임대)에서는 유주택으로 처리됩니다.',
        impactNote: '노부모부양 특공에 신청하면 유주택 부적격으로 당첨이 취소됩니다.',
        lawIds: ['ART53_6', 'ART58_BAN'],
      });
    } else if (!input.allOwningParentsOver60) {
      isHomelessEligible = false;
      homelessStatus = 'disqualified';
      homelessHeadline = '만 60세 미만 동거 부모 주택 소유 (유주택)';
      homelessDetails.push(
        '동일 등본에 등재된 주택 소유 부모(공동명의 시 전원) 중 만 60세 미만이 포함되어 제53조 제6호 무주택 예외를 적용받을 수 없습니다.'
      );
      traps.push({
        id: 'parent-under-60-house',
        severity: 'critical',
        title: '만 60세 미만 동거 부모 주택 소유로 유주택 판정',
        summary:
          '제53조 제6호 예외는 주택을 소유한 직계존속(공동명의 시 전원)이 공고일 기준 만 60세 이상일 때만 적용됩니다.',
        impactNote: '공고일 전 세대 분리 또는 소유자 전원 만 60세 도달 여부를 반드시 확인해야 합니다.',
        lawIds: ['ART53_6', 'ART58_BAN'],
      });
    } else {
      homelessDetails.push(
        '만 60세 이상 동거 직계존속 소유 주택이므로 민영주택 일반공급 무주택 판정에서는 무주택으로 인정됩니다(제53조 제6호).'
      );
      familyChecklist.push('주택 소유 부모님(공동명의 시 전원)이 공고일 기준 만 60세 이상인지 확인');
    }
  }

  // 1-C. 무주택기간 점수 계산
  let homelessScore = 0;
  let naiveHomelessScore = 0;
  const age30Date = addYears(birthDate, 30);

  if (!isHomelessEligible) {
    homelessScore = 0;
    naiveHomelessScore = 0;
  } else if (applicantAge < 30 && input.maritalStatus === 'single') {
    homelessScore = 0;
    // 흔한 실수: 30세 미만 미혼자가 성년(만 19세) 이후 기간이나 최근 처분 후 기간을 무주택기간으로 오입력
    const naiveMonths = fullMonthsBetween(addYears(birthDate, 19), announcementDate);
    naiveHomelessScore = calcHomelessScore(naiveMonths);
    homelessStatus = homelessStatus === 'disqualified' ? 'disqualified' : 'caution';
    homelessHeadline = `무주택 인정 · 단 만 30세 미만 미혼(0점)`;
    homelessDetails.push(
      `공고일 기준 만 ${applicantAge}세 미혼이므로 무주택 자격은 인정되지만, 가점제 무주택기간 점수는 0점입니다.`
    );
    traps.push({
      id: 'under-30-single-zero',
      severity: 'warning',
      title: '만 30세 미만 미혼자는 무주택기간 점수가 0점입니다',
      summary: `만 ${applicantAge}세 미혼 상태에서는 무주택기간 기산일(만 30세 또는 혼인신고일)이 도래하지 않아 0점으로 입력해야 합니다.`,
      impactNote: `성년 이후 무주택 기간을 그대로 입력하면 최대 +${naiveHomelessScore}점 과다 기재 부적격 위험이 발생합니다.`,
      lawIds: ['ANN1_1A', 'ART58_BAN'],
    });
  } else {
    let baseStartDate = age30Date;
    let baseStartLabel = `만 30세 도달일(${formatSimpleDate(age30Date)})`;

    if (input.maritalStatus === 'married' && marriageDate) {
      if (compareSimpleDate(marriageDate, age30Date) < 0) {
        baseStartDate = marriageDate;
        baseStartLabel = `30세 이전 혼인신고일(${formatSimpleDate(marriageDate)})`;
      }
    }

    let effectiveStartDate = baseStartDate;
    if (
      input.ownHousingHistory === 'disposed' &&
      disposalDate &&
      !input.disposalInheritanceExempt
    ) {
      effectiveStartDate = maxSimpleDate(baseStartDate, disposalDate);
      if (compareSimpleDate(disposalDate, baseStartDate) > 0) {
        baseStartLabel = `최근 주택 처분일(${formatSimpleDate(disposalDate)})`;
      }
    }

    const homelessMonths = fullMonthsBetween(effectiveStartDate, announcementDate);
    homelessScore = calcHomelessScore(homelessMonths);
    naiveHomelessScore = homelessScore;

    // 과거 처분 이력이 있는데 기산일을 만 30세로 잘못 넣는 함정 비교
    if (
      input.ownHousingHistory === 'disposed' &&
      disposalDate &&
      !input.disposalInheritanceExempt &&
      compareSimpleDate(disposalDate, baseStartDate) > 0
    ) {
      const wrongMonths = fullMonthsBetween(baseStartDate, announcementDate);
      naiveHomelessScore = calcHomelessScore(wrongMonths);
      if (naiveHomelessScore > homelessScore) {
        traps.push({
          id: 'disposal-date-reset',
          severity: 'warning',
          title: '과거 주택 처분일 기준으로 무주택기간이 다시 시작됩니다',
          summary: `만 30세 도달일(${formatSimpleDate(baseStartDate)})이 아니라 최근 처분일(${formatSimpleDate(disposalDate)})부터 계산해야 합니다.`,
          impactNote: `처분 이력을 빼먹고 입력하면 +${naiveHomelessScore - homelessScore}점 과다 기재 부적격 위험이 있습니다.`,
          lawIds: ['ANN1_1A'],
        });
      }
    }

    homelessDetails.push(
      `기산일: ${baseStartLabel} → 공고일까지 ${formatDurationKorean(homelessMonths)} 경과 (${homelessScore}점 / 32점)`
    );
  }

  // =========================================================================
  // 2. 부양가족 수 점수 (최대 35점)
  // =========================================================================
  let recognizedDependents = 0;
  let naiveDependents = 0;
  const depDetails: string[] = [];
  const depLawIds: string[] = ['ANN1_1B_PARENTS'];
  let depStatus: CategoryBreakdown['status'] = 'ok';

  // 2-A. 배우자
  if (input.maritalStatus === 'married') {
    recognizedDependents += 1;
    naiveDependents += 1;
    depDetails.push('배우자 1명 인정 (법률혼 기준 · 세대 분리 및 해외 체류 무관)');
  }

  // 2-B. 동거 직계존속(부모님)
  if (input.livingWithParents) {
    const parentCount = input.cohabitingParentsCount;
    naiveDependents += parentCount;

    const parentExcludeReasons: string[] = [];

    if (!input.isHouseholder) {
      parentExcludeReasons.push('신청자가 세대주가 아닌 세대원임');
      traps.push({
        id: 'not-householder-parents',
        severity: 'critical',
        title: `신청자가 세대원이면 동거 부모님 ${parentCount}명 모두 부양가족 제외`,
        summary:
          '직계존속을 부양가족으로 인정받으려면 입주자모집공고일 현재 청약 신청자 본인이 세대주여야 합니다.',
        impactNote: `세대원 상태에서 부모님을 포함하면 +${parentCount * 5}점 과다 기재로 부적격 처리됩니다.`,
        lawIds: ['ANN1_1B_PARENTS', 'ART58_BAN'],
      });
    }

    if (input.parentsOwnHouse) {
      parentExcludeReasons.push(
        '부모님 중 한 분 이상 주택 소유 (만 60세 이상 무주택 예외는 부양가족 산정에 미적용)'
      );
      traps.push({
        id: 'parent-house-cross-trap',
        severity: 'critical',
        title: `핵심 교차 함정 적발: 유주택 부모님 ${parentCount}명 모두 부양가족 제외 (-${parentCount * 5}점)`,
        summary:
          '만 60세 이상 부모님 주택은 신청자 무주택 판단(제53조 6호)에서는 제외되지만, 부양가족 가점(별표 1)에서는 한 분만 집이 있어도 부모 두 분 모두 제외됩니다.',
        impactNote: `청약홈에 동거 부모님 ${parentCount}명을 그대로 넣으면 +${parentCount * 5}점 과다 기재 → 가점 오류 부적격 당첨 위험!`,
        lawIds: ['ART53_6', 'ANN1_1B_PARENTS', 'ART58_BAN'],
      });
    }

    if (!input.parentsCohabited3Years) {
      parentExcludeReasons.push('공고일 기준 최근 3년 이상 계속 동일 등본 등재 요건 미충족');
      traps.push({
        id: 'parent-cohabit-under-3y',
        severity: 'warning',
        title: `부모님 동일 등본 3년 미만 동거 → 부양가족 ${parentCount}명 제외`,
        summary:
          '공고일 기준 최근 3년 이상 하루도 끊기지 않고 계속 같은 주민등록등본에 올라 있어야 직계존속 부양가족으로 인정됩니다.',
        impactNote: `3년 미만인데 포함하면 +${parentCount * 5}점 과다 기재 부적격이 됩니다.`,
        lawIds: ['ANN1_1B_PARENTS'],
      });
    }

    familyChecklist.push('부모님 주민등록등본상 신청자와 최근 3년 이상 계속 동일 세대 여부 확인');
    familyChecklist.push('부모님 출입국사실증명 기준 최근 3년 내 계속 90일 초과 해외 체류 여부 확인');

    if (parentExcludeReasons.length > 0) {
      depStatus = 'caution';
      depDetails.push(
        `동거 부모님 ${parentCount}명 전원 제외: ${parentExcludeReasons.join(' / ')}`
      );
    } else {
      // 해외 체류 90일 초과 검사 (별표 1 제1호 나목 4))
      let overseasExcluded = 0;
      if (input.parentsOverseasOver90Days === 'one') {
        overseasExcluded = 1;
      } else if (input.parentsOverseasOver90Days === 'both') {
        overseasExcluded = parentCount;
      }
      overseasExcluded = Math.min(overseasExcluded, parentCount);

      const eligibleParents = parentCount - overseasExcluded;
      recognizedDependents += eligibleParents;

      if (overseasExcluded > 0) {
        depStatus = 'caution';
        depLawIds.push('ANN1_1B_OVERSEAS');
        depDetails.push(
          `동거 부모님 ${parentCount}명 중 ${overseasExcluded}명 제외 (최근 3년 내 계속 90일 초과 해외 체류) → ${eligibleParents}명 인정`
        );
        traps.push({
          id: 'parent-overseas-90',
          severity: 'critical',
          title: `부모님 최근 3년 내 계속 90일 초과 해외 체류 → ${overseasExcluded}명 제외 (-${overseasExcluded * 5}점)`,
          summary:
            '직계존속이 공고일 기준 최근 3년 이내에 계속하여 90일을 초과해 해외에 체류했다면 출입국사실증명 조회에서 부양가족으로 인정되지 않습니다.',
          impactNote: `해외 체류 부모님을 포함해 신청하면 +${overseasExcluded * 5}점 과다 기재 부적격 처리됩니다.`,
          lawIds: ['ANN1_1B_OVERSEAS', 'ART58_BAN'],
        });
      } else {
        depDetails.push(
          `동거 부모님 ${eligibleParents}명 인정 (세대주 · 전원 무주택 · 3년 계속 동거 · 해외 체류 기준 충족)`
        );
      }
    }
  }

  // 2-C. 미혼 자녀 (30세 미만 / 30세 이상)
  if (input.unmarriedChildrenUnder30 > 0) {
    const overseasUnder30 = Math.min(
      Math.max(0, input.childrenUnder30OverseasCount),
      input.unmarriedChildrenUnder30
    );
    const eligibleUnder30 = input.unmarriedChildrenUnder30 - overseasUnder30;
    recognizedDependents += eligibleUnder30;
    naiveDependents += input.unmarriedChildrenUnder30;

    if (overseasUnder30 > 0) {
      depStatus = 'caution';
      depLawIds.push('ANN1_1B_OVERSEAS');
      depDetails.push(
        `만 30세 미만 미혼 자녀 ${input.unmarriedChildrenUnder30}명 중 ${overseasUnder30}명 제외 (공고일 현재 계속 90일 초과 해외 체류) → ${eligibleUnder30}명 인정`
      );
      traps.push({
        id: 'child-under30-overseas',
        severity: 'warning',
        title: `만 30세 미만 미혼 자녀 중 공고일 현재 계속 90일 초과 해외 체류 ${overseasUnder30}명 제외`,
        summary: '공고일 현재 계속해서 90일을 초과해 해외에 체류 중인 자녀는 부양가족에서 제외됩니다.',
        impactNote: `+${overseasUnder30 * 5}점 과다 기재에 주의하세요.`,
        lawIds: ['ANN1_1B_OVERSEAS'],
      });
    } else {
      depDetails.push(`만 30세 미만 미혼 자녀 ${eligibleUnder30}명 인정 (동일 등본 기준)`);
    }
  }

  if (input.unmarriedChildrenOver30 > 0) {
    naiveDependents += input.unmarriedChildrenOver30;
    if (input.childrenOver30Eligible) {
      recognizedDependents += input.unmarriedChildrenOver30;
      depDetails.push(
        `만 30세 이상 미혼 자녀 ${input.unmarriedChildrenOver30}명 인정 (최근 1년 계속 동거 · 90일 초과 해외 체류 없음)`
      );
    } else {
      depStatus = 'caution';
      depLawIds.push('ANN1_1B_OVERSEAS');
      depDetails.push(
        `만 30세 이상 미혼 자녀 ${input.unmarriedChildrenOver30}명 제외 (최근 1년 계속 동거 또는 최근 1년 내 90일 초과 해외 체류 기준 미충족)`
      );
      traps.push({
        id: 'child-over30-ineligible',
        severity: 'warning',
        title: `만 30세 이상 미혼 자녀 ${input.unmarriedChildrenOver30}명 부양가족 제외`,
        summary:
          '만 30세 이상 미혼 자녀는 최근 1년 이상 계속 같은 등본에 등재되어야 하며, 최근 1년 이내 계속 90일 초과 해외 체류 이력이 없어야 합니다.',
        impactNote: `요건 미충족 시 +${input.unmarriedChildrenOver30 * 5}점 과다 기재 위험이 있습니다.`,
        lawIds: ['ANN1_1B_OVERSEAS'],
      });
    }
    familyChecklist.push('만 30세 이상 미혼 자녀의 최근 1년 계속 등본 및 해외 체류(90일 초과) 여부 확인');
  }

  if (depDetails.length === 0) {
    depDetails.push('본인 외 부양가족 0명 (기본 5점 부여)');
  }

  const dependentsScore = calcDependentsScore(recognizedDependents);
  const naiveDependentsScore = calcDependentsScore(naiveDependents);
  const depHeadline =
    naiveDependents > recognizedDependents
      ? `인정 ${recognizedDependents}명 (${dependentsScore}점) · 오기입 위험 ${naiveDependents}명(${naiveDependentsScore}점)`
      : `인정 ${recognizedDependents}명 (${dependentsScore}점 / 35점)`;

  // =========================================================================
  // 3. 청약통장 가입기간 점수 (최대 17점)
  // =========================================================================
  const subDetails: string[] = [];
  const subLawIds: string[] = ['ANN1_1C'];
  let subStatus: CategoryBreakdown['status'] = 'ok';

  const adultDate = addYears(birthDate, 19);
  const rawSelfMonths = fullMonthsBetween(subscriptionDate, announcementDate);
  let recognizedSelfMonths = rawSelfMonths;
  let minorCapApplied = false;

  if (compareSimpleDate(subscriptionDate, adultDate) < 0) {
    const minorEnd = minSimpleDate(adultDate, announcementDate);
    const rawMinorMonths = fullMonthsBetween(subscriptionDate, minorEnd);
    const cappedMinorMonths = Math.min(rawMinorMonths, 60); // 만 19세 이전 최대 5년(60개월) 인정
    const adultMonths =
      compareSimpleDate(announcementDate, adultDate) > 0
        ? fullMonthsBetween(adultDate, announcementDate)
        : 0;
    recognizedSelfMonths = cappedMinorMonths + adultMonths;

    if (rawMinorMonths > 60) {
      minorCapApplied = true;
      subStatus = 'caution';
      subDetails.push(
        `미성년자 시절 가입기간 ${formatDurationKorean(rawMinorMonths)} 중 법정 상한 5년(60개월)만 인정됩니다.`
      );
    }
  }

  const selfSubScore = calcSelfSubscriptionScore(recognizedSelfMonths);
  const naiveSelfSubScore = calcSelfSubscriptionScore(rawSelfMonths);

  if (minorCapApplied && naiveSelfSubScore > selfSubScore) {
    traps.push({
      id: 'minor-subscription-cap',
      severity: 'warning',
      title: `미성년자 청약통장 가입기간 5년 상한 적용 (-${naiveSelfSubScore - selfSubScore}점)`,
      summary: `만 19세 이전 가입기간은 최대 5년(60개월)까지만 인정됩니다. 실제 인정 가입기간은 ${formatDurationKorean(recognizedSelfMonths)}(${selfSubScore}점)입니다.`,
      impactNote: `단순 최초 가입일 기준(${naiveSelfSubScore}점)으로 계산하면 +${naiveSelfSubScore - selfSubScore}점 과다 기재 위험이 있습니다.`,
      lawIds: ['ANN1_1C'],
    });
  }

  subDetails.push(
    `본인 통장 인정 기간: ${formatDurationKorean(recognizedSelfMonths)} (${selfSubScore}점)`
  );

  // 배우자 통장 가입기간 합산 (민영 일반공급만 해당, 최대 3점, 합계 17점 상한)
  let spouseBonus = 0;
  let naiveSpouseBonus = 0;
  if (input.maritalStatus === 'married' && spouseSubDate) {
    if (compareSimpleDate(spouseSubDate, announcementDate) <= 0) {
      const spouseMonths = fullMonthsBetween(spouseSubDate, announcementDate);
      const rawBonus = calcSpouseSubscriptionBonus(spouseMonths);

      if (input.supplyType === 'private-general') {
        spouseBonus = rawBonus;
        naiveSpouseBonus = rawBonus;
        const cappedTotal = Math.min(17, selfSubScore + spouseBonus);
        const appliedBonus = cappedTotal - selfSubScore;
        subDetails.push(
          `배우자 통장(${formatDurationKorean(spouseMonths)}) 50% 합산: +${appliedBonus}점 (최대 3점 · 합계 17점 한도)`
        );
        familyChecklist.push('배우자 청약통장 가입확인서(최초 가입일) 및 계약 전 통장 유지 여부 확인');
      } else {
        // 노부모부양 특별공급 등에서는 배우자 합산 미적용
        naiveSpouseBonus = rawBonus;
        subStatus = 'caution';
        subDetails.push(
          `배우자 통장 합산(최대 3점)은 민영주택 일반공급 가점제에만 적용됩니다 (현재 공급유형 미적용).`
        );
      }
    }
  }

  const subscriptionScore = Math.min(17, selfSubScore + spouseBonus);
  const naiveSubscriptionScore = Math.min(17, naiveSelfSubScore + naiveSpouseBonus);

  // =========================================================================
  // 4. 세대원 중복 청약 점검 (제55조)
  // =========================================================================
  let dupStatus: CategoryBreakdown['status'] = 'ok';
  let dupHeadline = '중복 청약 위험 없음';
  const dupDetails: string[] = [];

  if (input.duplicateApply === 'none') {
    dupDetails.push('본인 단독 신청 예정으로 세대원 중복 청약 부적격 위험이 없습니다.');
  } else if (input.duplicateApply === 'spouse') {
    dupStatus = 'caution';
    dupHeadline = '부부 동시 청약 허용 (선접수 1건만 유효)';
    dupDetails.push(
      '법적 부부 간 당첨자 발표일이 같은 주택 동시 청약은 허용됩니다. 둘 다 당첨되면 접수 시각이 빠른 1건만 유효하며 후접수 건은 불이익 없이 자동 취소됩니다.'
    );
    traps.push({
      id: 'spouse-duplicate-info',
      severity: 'info',
      title: '부부 동시 청약은 허용되지만 접수 시각이 빠른 1건만 유효합니다',
      summary:
        '개정 규칙에 따라 배우자와 동일 단지에 각각 청약해도 부적격 페널티는 없습니다. 단, 가점이 높은 배우자가 먼저 접수하는 전략이 유리합니다.',
      impactNote: '부모·성년 자녀 등 부부 외 세대원은 절대 함께 신청하면 안 됩니다.',
      lawIds: ['ART55_DUP'],
    });
    familyChecklist.push('배우자와 동일 단지 동시 청약 시 가점이 높은 사람이 먼저 접수하도록 일정 조율');
  } else {
    dupStatus = 'disqualified';
    dupHeadline = '부부 외 세대원 중복 청약 (전원 부적격 위험)';
    dupDetails.push(
      '동일 세대 내 부부 외 세대원(동거 부모·성년 자녀 등)이 당첨자 발표일이 같은 주택에 중복 청약하여 동시 당첨되면 모두 부적격 처리됩니다.'
    );
    traps.push({
      id: 'other-member-duplicate',
      severity: 'critical',
      title: '부부 외 세대원 중복 청약 시 모두 부적격 처리됩니다',
      summary:
        '부적격 사유 2위(30.8%)가 무주택 세대원 중복 청약입니다. 동시 청약 예외는 법적 부부에게만 허용되며, 부모·자녀·형제 등 다른 세대원과 함께 청약하면 안 됩니다.',
      impactNote: '동일 발표일 단지에는 반드시 세대 내 1인(또는 부부)만 신청해야 합니다.',
      lawIds: ['ART55_DUP', 'ART58_BAN'],
    });
    familyChecklist.push('동일 주민등록등본의 부모·성년 자녀·형제가 같은 발표일 단지에 청약하지 않도록 사전 합의');
  }

  // 기본 가족 확인 체크리스트 보강
  if (familyChecklist.length === 0) {
    familyChecklist.push('세대원 전원 주택·분양권·상속 공유지분 보유 이력 없음 확인');
    familyChecklist.push('동일 당첨자 발표일 단지에 다른 세대원 중복 신청 예정 없음 확인');
  }

  // =========================================================================
  // 5. 종합 판정 집계
  // =========================================================================
  const verifiedScore = isHomelessEligible
    ? homelessScore + dependentsScore + subscriptionScore
    : dependentsScore + subscriptionScore;

  const naiveScore = isHomelessEligible
    ? naiveHomelessScore + naiveDependentsScore + naiveSubscriptionScore
    : naiveDependentsScore + naiveSubscriptionScore;

  const overclaimGap = Math.max(0, naiveScore - verifiedScore);

  const hasDisqualifyingFailure = !isHomelessEligible || input.duplicateApply === 'other-member';
  const hasOverclaimRisk = overclaimGap > 0;

  let verdict: EvaluationResult['verdict'] = 'eligible';
  let verdictTitle = '사전 점검 통과 · 신청 가능';
  let verdictSubtitle = `공고일(${formatSimpleDate(announcementDate)}) 기준 법령상 확인된 가점은 ${verifiedScore}점(84점 만점)이며 치명적 부적격 함정이 발견되지 않았습니다.`;

  if (hasDisqualifyingFailure) {
    verdict = 'disqualified';
    verdictTitle = '부적격 고위험 · 지금 신청하면 당첨 취소 위험';
    verdictSubtitle = !isHomelessEligible
      ? `무주택 요건을 충족하지 못합니다(${homelessHeadline}). 이대로 무주택 공급에 신청하면 ${banDurationText} 불이익을 받습니다.`
      : `부부 외 세대원 중복 청약 위험이 감지되었습니다. 동시 당첨 시 ${banDurationText} 불이익을 받습니다.`;
  } else if (hasOverclaimRisk) {
    verdict = 'caution-overclaim';
    verdictTitle = `무주택 인정 · 단 가점 +${overclaimGap}점 과다 기재 함정 적발!`;
    verdictSubtitle = `흔한 계산(${naiveScore}점)대로 청약홈에 입력하면 실제 인정 가점(${verifiedScore}점)보다 ${overclaimGap}점 높아 부적격 당첨 처리됩니다.`;
  }

  const breakdowns: CategoryBreakdown[] = [
    {
      key: 'homeless',
      label: '무주택 자격 및 무주택기간',
      score: homelessScore,
      maxScore: 32,
      status: homelessStatus,
      headline: homelessHeadline,
      explanation: `공고일 기준 만 ${applicantAge}세 · ${
        isHomelessEligible ? '무주택 자격 인정' : '유주택 판정'
      }`,
      details: homelessDetails,
      lawIds: Array.from(new Set(homelessLawIds)),
    },
    {
      key: 'dependents',
      label: '부양가족 수',
      score: dependentsScore,
      maxScore: 35,
      status: depStatus,
      headline: depHeadline,
      explanation: '본인 제외 · 배우자/직계존속(3년 동거·세대주·전원 무주택)/미혼 자녀 기준 적용',
      details: depDetails,
      lawIds: Array.from(new Set(depLawIds)),
    },
    {
      key: 'subscription',
      label: '청약통장 가입기간',
      score: subscriptionScore,
      maxScore: 17,
      status: subStatus,
      headline: `${subscriptionScore}점 / 17점${spouseBonus > 0 ? ` (배우자 +${Math.min(17, selfSubScore + spouseBonus) - selfSubScore}점 포함)` : ''}`,
      explanation: '최초 가입일 기준 · 만 19세 이전 최대 5년 상한 및 배우자 50%(최대 3점) 합산 반영',
      details: subDetails,
      lawIds: Array.from(new Set(subLawIds)),
    },
    {
      key: 'duplicate',
      label: '세대원 중복 청약 점검',
      score: null,
      maxScore: null,
      status: dupStatus,
      headline: dupHeadline,
      explanation: '부적격 사유 2위(30.8%) · 부부 동시 청약 허용 vs 기타 세대원 중복 불가',
      details: dupDetails,
      lawIds: ['ART55_DUP', 'ART58_BAN'],
    },
  ];

  return {
    valid: true,
    validationErrors: [],
    verdict,
    verdictTitle,
    verdictSubtitle,
    isHomelessEligible,
    verifiedScore,
    naiveScore,
    overclaimGap,
    scoreScaleMax: 84,
    evaluationMode: 'private-points',
    banDurationText,
    applicantAge,
    traps,
    breakdowns,
    familyChecklist,
  };
}
