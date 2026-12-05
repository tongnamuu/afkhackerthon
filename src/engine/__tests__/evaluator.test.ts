import { describe, expect, it } from 'vitest';
import {
  calcDependentsScore,
  calcHomelessScore,
  calcPublicRentalAssetLimitsManwon,
  calcPublicRentalIncomeLimitWon,
  calcPublicRentalPastContractPenalty,
  calcPublicRentalPaymentScore,
  calcPublicRentalResidencyScore,
  calcSelfSubscriptionScore,
  calcSpouseSubscriptionBonus,
  evaluateCheongyak,
} from '../evaluator';
import { LAW_CITATIONS } from '../laws';
import { DEFAULT_INPUT, PRESET_SCENARIOS } from '../presets';

describe('가점제 경계값 점수표 (별표 1)', () => {
  it('무주택기간 점수: 1년 미만 2점, 1년마다 +2점, 15년 이상 32점', () => {
    expect(calcHomelessScore(0)).toBe(2);
    expect(calcHomelessScore(11)).toBe(2);
    expect(calcHomelessScore(12)).toBe(4);
    expect(calcHomelessScore(24)).toBe(6);
    expect(calcHomelessScore(168)).toBe(30); // 14년
    expect(calcHomelessScore(179)).toBe(30); // 14년 11개월
    expect(calcHomelessScore(180)).toBe(32); // 15년 이상
    expect(calcHomelessScore(240)).toBe(32);
  });

  it('부양가족 수 점수: 0명 5점, 1명마다 +5점, 6명 이상 35점', () => {
    expect(calcDependentsScore(0)).toBe(5);
    expect(calcDependentsScore(1)).toBe(10);
    expect(calcDependentsScore(2)).toBe(15);
    expect(calcDependentsScore(6)).toBe(35);
    expect(calcDependentsScore(8)).toBe(35);
  });

  it('청약통장 가입기간 점수: 6개월 미만 1점, 6~12개월 2점, 1년 이상부터 매년 +1점, 15년 이상 17점', () => {
    expect(calcSelfSubscriptionScore(0)).toBe(1);
    expect(calcSelfSubscriptionScore(5)).toBe(1);
    expect(calcSelfSubscriptionScore(6)).toBe(2);
    expect(calcSelfSubscriptionScore(11)).toBe(2);
    expect(calcSelfSubscriptionScore(12)).toBe(3);
    expect(calcSelfSubscriptionScore(96)).toBe(10); // 8년
    expect(calcSelfSubscriptionScore(180)).toBe(17); // 15년 이상
  });

  it('배우자 통장 50% 합산 점수: 1년 미만 1점, 1~2년 미만 2점, 2년 이상 3점', () => {
    expect(calcSpouseSubscriptionBonus(1)).toBe(1);
    expect(calcSpouseSubscriptionBonus(11)).toBe(1);
    expect(calcSpouseSubscriptionBonus(12)).toBe(2);
    expect(calcSpouseSubscriptionBonus(23)).toBe(2);
    expect(calcSpouseSubscriptionBonus(24)).toBe(3);
    expect(calcSpouseSubscriptionBonus(120)).toBe(3);
  });
});

describe('대표 규칙 함정 시나리오 검증', () => {
  it('사례 1: 만 60세 이상 유주택 부모 동거 시 무주택 인정 + 부양가족 2명 제외(+10점 과다기재 적발)', () => {
    const preset = PRESET_SCENARIOS[0];
    const res = evaluateCheongyak(preset.input);

    expect(res.valid).toBe(true);
    expect(res.isHomelessEligible).toBe(true);
    expect(res.verdict).toBe('caution-overclaim');
    expect(res.evaluationMode).toBe('private-points');
    expect(res.scoreScaleMax).toBe(84);
    // 1994-05-10생, 공고 2026-12-05 -> 만 32세, 30세 기산 2년 6개월 -> 무주택 6점
    // 부양가족 0명 (부모 2명 제외) -> 5점 (오기입 시 2명 15점 -> +10점 차이)
    // 통장 2018-03-01 -> 8년 9개월 -> 10점
    // 합계: 6 + 5 + 10 = 21점 vs 오기입 31점 (+10점 과다 기재 위험)
    expect(res.verifiedScore).toBe(21);
    expect(res.naiveScore).toBe(31);
    expect(res.overclaimGap).toBe(10);
    expect(res.traps.some((t) => t.id === 'parent-house-cross-trap')).toBe(true);
  });

  it('사례 1 What-If: 노부모부양 특별공급으로 바꾸면 제53조 6호 예외 미적용 -> 유주택 부적격 전환', () => {
    const res = evaluateCheongyak({
      ...PRESET_SCENARIOS[0].input,
      supplyType: 'elderly-parent-special',
    });

    expect(res.valid).toBe(true);
    expect(res.isHomelessEligible).toBe(false);
    expect(res.verdict).toBe('disqualified');
    expect(res.traps.some((t) => t.id === 'elderly-special-no-art53-6')).toBe(true);
  });

  it('사례 2: 수도권 비아파트 소형·저가주택(54㎡, 3.8억) 무주택 인정 + 30세 미만 0점 + 미성년 통장 5년 상한', () => {
    const preset = PRESET_SCENARIOS[1];
    const res = evaluateCheongyak(preset.input);

    expect(res.valid).toBe(true);
    expect(res.isHomelessEligible).toBe(true);
    expect(res.verdict).toBe('caution-overclaim');
    // 1999-08-15생 -> 성년일 2018-08-15. 통장 2012-01-10 가입 -> 미성년 6년 7개월 -> 5년(60개월) 상한!
    // 성년 이후 2018-08-15 ~ 2026-12-05 -> 8년 3개월(99개월) -> 총 인정 159개월(13년 3개월) -> 15점
    // 단순 계산: 2012-01-10 ~ 2026-12-05 -> 14년 10개월 -> 16점 (1점 초과)
    // 무주택기간: 만 27세 미혼 -> 0점 (부양가족 0명 5점) -> 합계 20점
    expect(res.verifiedScore).toBe(20);
    expect(res.traps.some((t) => t.id === 'under-30-single-zero')).toBe(true);
    expect(res.traps.some((t) => t.id === 'minor-subscription-cap')).toBe(true);
  });

  it('소형·저가 아파트가 수도권 1.6억을 초과(예: 1.8억)하면 유주택 부적격 판정', () => {
    const res = evaluateCheongyak({
      ...DEFAULT_INPUT,
      ownHousingHistory: 'small-low-price',
      smallHouseKind: 'apartment',
      smallHouseAreaSqm: '59',
      smallHousePriceManwon: '18000',
    });

    expect(res.valid).toBe(true);
    expect(res.isHomelessEligible).toBe(false);
    expect(res.verdict).toBe('disqualified');
    expect(res.traps.some((t) => t.id === 'small-house-exceeded')).toBe(true);
  });

  it('사례 3: 배우자 통장 +3점 합산 + 부모 1명 해외 90일 초과 제외 + 부부 외 세대원 중복청약 부적격', () => {
    const preset = PRESET_SCENARIOS[2];
    const res = evaluateCheongyak(preset.input);

    expect(res.valid).toBe(true);
    expect(res.isHomelessEligible).toBe(true);
    expect(res.verdict).toBe('disqualified'); // 부부 외 세대원 중복 청약 때문
    // 배우자 1 + 무주택 3년동거 부모 2 중 1명 해외체류 제외(1) + 자녀 1 = 부양가족 3명 (20점)
    // 무주택기간: 1993-02-20생 -> 만 30세 2023-02-20 (< 혼인 2024-04-01) -> 3년 9개월 -> 8점
    // 통장: 2019-05-01 -> 7년 7개월(9점) + 배우자 2021-06-15(5년 5개월 -> +3점) = 12점
    // 합계: 8 + 20 + 12 = 40점 vs 오기입 45점(+5점)
    expect(res.verifiedScore).toBe(40);
    expect(res.overclaimGap).toBe(5);
    expect(res.traps.some((t) => t.id === 'parent-overseas-90')).toBe(true);
    expect(res.traps.some((t) => t.id === 'other-member-duplicate')).toBe(true);
  });

  it('만 30세 이전 혼인한 경우 혼인신고일부터 무주택기간 기산', () => {
    const res = evaluateCheongyak({
      ...DEFAULT_INPUT,
      announcementDate: '2026-12-05',
      birthDate: '1999-01-10', // 만 27세
      maritalStatus: 'married',
      marriageDate: '2023-10-01', // 3년 2개월 경과 -> 8점
      subscriptionDate: '2020-01-01', // 6년 11개월 -> 8점
      spouseSubscriptionDate: '',
    });

    expect(res.valid).toBe(true);
    expect(res.verdict).toBe('eligible');
    // 무주택 8 + 부양가족(배우자 1명) 10 + 통장 8 = 26점
    expect(res.verifiedScore).toBe(26);
  });

  it('과거 주택 처분 이력이 만 30세 이후면 처분일부터 무주택기간 재기산', () => {
    const res = evaluateCheongyak({
      ...DEFAULT_INPUT,
      announcementDate: '2026-12-05',
      birthDate: '1990-01-01', // 만 30세 = 2020-01-01
      ownHousingHistory: 'disposed',
      housingDisposalDate: '2025-06-01', // 1년 6개월 경과 -> 4점 (30세 기산 시 6년 11개월 14점)
      disposalInheritanceExempt: false,
    });

    expect(res.valid).toBe(true);
    expect(res.overclaimGap).toBe(10); // 14 - 4
    expect(res.traps.some((t) => t.id === 'disposal-date-reset')).toBe(true);
  });

  it('본인 통장 16점 + 배우자 3점 합산 시 총합은 17점 상한 적용', () => {
    const res = evaluateCheongyak({
      ...DEFAULT_INPUT,
      announcementDate: '2026-12-05',
      birthDate: '1988-01-01',
      maritalStatus: 'married',
      marriageDate: '2018-01-01',
      subscriptionDate: '2012-06-01', // 14년 6개월 -> 16점
      spouseSubscriptionDate: '2018-01-01', // 2년 이상 -> +3점 -> 19점이 아닌 17점 상한
    });

    const sub = res.breakdowns.find((b) => b.key === 'subscription');
    expect(sub?.score).toBe(17);
  });
});

describe('국민임대주택 (public-rental-national) 소득·자산·배점 기준표', () => {
  it('가구원수 가산(1인 +20%, 2인 +10%) 및 출산자녀 가산(+10%/+20%) 월평균소득 상한 정확성', () => {
    // 1인 70% 2,669,354 -> +20%p (90%) = 3,432,027
    expect(calcPublicRentalIncomeLimitWon(1, 0)).toMatchObject({
      limitWon: 3432027,
      effectivePercent: 90,
      base70Won: 2669354,
    });
    // 2인 70% 4,106,389 -> +10%p (80%) = 4,693,016; 출산 1명 +10%p (90%) = 5,279,643
    expect(calcPublicRentalIncomeLimitWon(2, 0)).toMatchObject({
      limitWon: 4693016,
      effectivePercent: 80,
    });
    expect(calcPublicRentalIncomeLimitWon(2, 1)).toMatchObject({
      limitWon: 5279643,
      effectivePercent: 90,
    });
    // 3인~8인 기본 70% 정확 일치
    expect(calcPublicRentalIncomeLimitWon(3, 0).limitWon).toBe(5717900);
    expect(calcPublicRentalIncomeLimitWon(4, 0).limitWon).toBe(6161541);
    expect(calcPublicRentalIncomeLimitWon(5, 0).limitWon).toBe(6528890);
    expect(calcPublicRentalIncomeLimitWon(6, 0).limitWon).toBe(6934384);
    expect(calcPublicRentalIncomeLimitWon(7, 0).limitWon).toBe(7339879);
    expect(calcPublicRentalIncomeLimitWon(8, 0).limitWon).toBe(7745373);
    // 3인 출산 1명 (+10%p -> 80%) / 2명 (+20%p -> 90%)
    expect(calcPublicRentalIncomeLimitWon(3, 1).effectivePercent).toBe(80);
    expect(calcPublicRentalIncomeLimitWon(3, 2).effectivePercent).toBe(90);
  });

  it('총자산·자동차가액 기본 및 출산자녀 가산 기준표 (공고문 p.6~7)', () => {
    expect(calcPublicRentalAssetLimitsManwon(0)).toEqual({
      totalAssetLimitManwon: 34500,
      carLimitManwon: 4542,
      bonusPercent: 0,
    });
    expect(calcPublicRentalAssetLimitsManwon(1)).toEqual({
      totalAssetLimitManwon: 37900,
      carLimitManwon: 4996,
      bonusPercent: 10,
    });
    expect(calcPublicRentalAssetLimitsManwon(2)).toEqual({
      totalAssetLimitManwon: 41300,
      carLimitManwon: 5451,
      bonusPercent: 20,
    });
  });

  it('전용 50㎡ 미만 거주기간·납입횟수·과거 계약 감점 경계값', () => {
    expect(calcPublicRentalResidencyScore('under-1')).toBe(0);
    expect(calcPublicRentalResidencyScore('1-to-3')).toBe(1);
    expect(calcPublicRentalResidencyScore('3-to-5')).toBe(2);
    expect(calcPublicRentalResidencyScore('over-5')).toBe(3);

    expect(calcPublicRentalPaymentScore(0)).toBe(0);
    expect(calcPublicRentalPaymentScore(5)).toBe(0);
    expect(calcPublicRentalPaymentScore(6)).toBe(1);
    expect(calcPublicRentalPaymentScore(12)).toBe(1);
    expect(calcPublicRentalPaymentScore(13)).toBe(2);
    expect(calcPublicRentalPaymentScore(24)).toBe(2);
    expect(calcPublicRentalPaymentScore(25)).toBe(3);
    expect(calcPublicRentalPaymentScore(36)).toBe(3);
    expect(calcPublicRentalPaymentScore(37)).toBe(4);
    expect(calcPublicRentalPaymentScore(48)).toBe(4);
    expect(calcPublicRentalPaymentScore(49)).toBe(5);
    expect(calcPublicRentalPaymentScore(60)).toBe(5);
    expect(calcPublicRentalPaymentScore(61)).toBe(6);

    expect(calcPublicRentalPastContractPenalty('none')).toBe(0);
    expect(calcPublicRentalPastContractPenalty('within-3y')).toBe(-3);
    expect(calcPublicRentalPastContractPenalty('within-1y')).toBe(-5);
  });
});

describe('국민임대주택 실전 함정 및 배점 검증 (하남풍산3단지 LH PDF)', () => {
  it('사례 4 (LH 하남풍산3단지): 62세 유주택 부모 + 자동차 4,800만 원 초과 + 부부 동시청약 3중 함정 적발', () => {
    const preset = PRESET_SCENARIOS.find((p) => p.id === 'lh-national-rental-trap');
    expect(preset).toBeDefined();

    const res = evaluateCheongyak(preset!.input);
    expect(res.valid).toBe(true);
    expect(res.evaluationMode).toBe('public-rental');
    expect(res.scoreScaleMax).toBe(15);
    expect(res.isHomelessEligible).toBe(false);
    expect(res.verdict).toBe('disqualified');

    // 3중 치명 함정 모두 적발 확인
    expect(res.traps.some((t) => t.id === 'public-rental-no-art53-6')).toBe(true);
    expect(res.traps.some((t) => t.id === 'public-rental-car-exceeded')).toBe(true);
    expect(res.traps.some((t) => t.id === 'public-rental-spouse-duplicate')).toBe(true);

    // 배점: 5년 이상 거주(3) + 30회 납입(3) + 신혼 7년 이내(3) + 자녀0(0) = 9점
    expect(res.verifiedScore).toBe(9);
    expect(res.breakdowns.some((b) => b.key === 'income-asset')).toBe(true);

    // 모든 인용 lawId가 LAW_CITATIONS에 존재하는지 검증
    for (const trap of res.traps) {
      for (const id of trap.lawIds) {
        expect(LAW_CITATIONS[id]).toBeDefined();
      }
    }
    for (const bd of res.breakdowns) {
      for (const id of bd.lawIds) {
        expect(LAW_CITATIONS[id]).toBeDefined();
      }
    }
  });

  it('사례 4 What-If: 민영 일반공급으로 전환하면 60세 부모 무주택 인정 + 부부 동시청약 허용으로 반전', () => {
    const preset = PRESET_SCENARIOS.find((p) => p.id === 'lh-national-rental-trap')!;
    const res = evaluateCheongyak({
      ...preset.input,
      supplyType: 'private-general',
    });

    expect(res.valid).toBe(true);
    expect(res.evaluationMode).toBe('private-points');
    expect(res.isHomelessEligible).toBe(true);
    expect(res.verdict).toBe('caution-overclaim');
    expect(res.traps.some((t) => t.id === 'spouse-duplicate-info')).toBe(true);
    expect(res.traps.some((t) => t.id === 'parent-house-cross-trap')).toBe(true);
  });

  it('사례 4 What-If: 출산자녀 1명 가산(+10%) 적용 시 자동차 한도 4,996만 원으로 상향되어 4,800만 원 충족', () => {
    const preset = PRESET_SCENARIOS.find((p) => p.id === 'lh-national-rental-trap')!;
    const res = evaluateCheongyak({
      ...preset.input,
      birthBonusChildrenCount: 1,
    });

    expect(res.valid).toBe(true);
    expect(res.traps.some((t) => t.id === 'public-rental-car-exceeded')).toBe(false);
    // 출산자녀 1명 적용해도 60세 부모 주택 + 부부 중복청약 함정은 유지
    expect(res.verdict).toBe('disqualified');
  });

  it('국민임대 소형·저가주택 예외(제53조 9호) 미적용: 54㎡ 빌라는 유주택 부적격, 18㎡(20㎡ 이하 1호)는 예외 인정', () => {
    const ineligible = evaluateCheongyak({
      ...DEFAULT_INPUT,
      supplyType: 'public-rental-national',
      ownHousingHistory: 'small-low-price',
      smallHouseKind: 'non-apartment',
      smallHouseAreaSqm: '54',
      smallHousePriceManwon: '38000',
    });
    expect(ineligible.valid).toBe(true);
    expect(ineligible.isHomelessEligible).toBe(false);
    expect(ineligible.verdict).toBe('disqualified');
    expect(ineligible.traps.some((t) => t.id === 'public-rental-no-art53-9')).toBe(true);

    const exempt20 = evaluateCheongyak({
      ...DEFAULT_INPUT,
      supplyType: 'public-rental-national',
      ownHousingHistory: 'small-low-price',
      smallHouseKind: 'non-apartment',
      smallHouseAreaSqm: '18',
      smallHousePriceManwon: '12000',
    });
    expect(exempt20.valid).toBe(true);
    expect(exempt20.isHomelessEligible).toBe(true);
    expect(exempt20.verdict).toBe('eligible');
    expect(exempt20.traps.some((t) => t.id === 'public-rental-20sqm-info')).toBe(true);
  });

  it('국민임대 소득·총자산 초과 부적격 판정 및 출산자녀 2명 가산(+20%) 시 적격 전환', () => {
    // 3인 가구 기준 70%: 5,717,900원 / 총자산 34,500만 원
    const exceeded = evaluateCheongyak({
      ...DEFAULT_INPUT,
      supplyType: 'public-rental-national',
      householdSize: 3,
      monthlyHouseholdIncomeManwon: '650', // 6,500,000원 > 5,717,900원
      totalAssetsManwon: '39000', // 3.9억 > 3.45억
      carValueManwon: '5000', // 5,000만 원 > 4,542만 원
      birthBonusChildrenCount: 0,
    });
    expect(exceeded.verdict).toBe('disqualified');
    expect(exceeded.traps.some((t) => t.id === 'public-rental-income-exceeded')).toBe(true);
    expect(exceeded.traps.some((t) => t.id === 'public-rental-asset-exceeded')).toBe(true);
    expect(exceeded.traps.some((t) => t.id === 'public-rental-car-exceeded')).toBe(true);

    // 2023.03.28 이후 출산자녀 2명 가산(+20%): 3인 90%(7,351,586원), 총자산 41,300만 원, 자동차 5,451만 원
    const rescued = evaluateCheongyak({
      ...DEFAULT_INPUT,
      supplyType: 'public-rental-national',
      householdSize: 3,
      monthlyHouseholdIncomeManwon: '650',
      totalAssetsManwon: '39000',
      carValueManwon: '5000',
      birthBonusChildrenCount: 2,
    });
    expect(rescued.verdict).toBe('eligible');
    expect(rescued.traps.some((t) => t.id === 'public-rental-income-exceeded')).toBe(false);
    expect(rescued.traps.some((t) => t.id === 'public-rental-asset-exceeded')).toBe(false);
    expect(rescued.traps.some((t) => t.id === 'public-rental-car-exceeded')).toBe(false);
  });

  it('국민임대 공고일 당일·이후 통장 전환 함정 및 동일유형 예비입주자 자동탈락 경고', () => {
    const converted = evaluateCheongyak({
      ...DEFAULT_INPUT,
      supplyType: 'public-rental-national',
      convertedAccountAfterNotice: true,
      existingSameTypeWaitlist: true,
    });
    expect(converted.verdict).toBe('disqualified');
    expect(converted.traps.some((t) => t.id === 'public-rental-account-switch-trap')).toBe(true);
    expect(converted.traps.some((t) => t.id === 'public-rental-existing-waitlist')).toBe(true);
  });

  it('국민임대 만점 배점(15점) 및 과거 공사 계약 감점(-5점 / -3점) 검증', () => {
    const fullScore = evaluateCheongyak({
      ...DEFAULT_INPUT,
      announcementDate: '2026-12-04',
      supplyType: 'public-rental-national',
      maritalStatus: 'married',
      marriageDate: '2022-05-01', // 혼인 4년 7개월 -> 신혼부부 +3점
      unmarriedChildrenUnder30: 3, // 3자녀 이상 -> +3점
      localResidencyYears: 'over-5', // 5년 이상 -> +3점
      recognizedPaymentCount: '65', // 61회 이상 -> +6점
      lhPastContractPenalty: 'none',
    });
    expect(fullScore.valid).toBe(true);
    expect(fullScore.verdict).toBe('eligible');
    expect(fullScore.verifiedScore).toBe(15);
    expect(fullScore.naiveScore).toBe(15);
    expect(fullScore.overclaimGap).toBe(0);

    const penalized1y = evaluateCheongyak({
      ...DEFAULT_INPUT,
      announcementDate: '2026-12-04',
      supplyType: 'public-rental-national',
      maritalStatus: 'married',
      marriageDate: '2022-05-01',
      unmarriedChildrenUnder30: 3,
      localResidencyYears: 'over-5',
      recognizedPaymentCount: '65',
      lhPastContractPenalty: 'within-1y',
    });
    expect(penalized1y.verdict).toBe('caution-overclaim');
    expect(penalized1y.verifiedScore).toBe(10); // 15 - 5
    expect(penalized1y.naiveScore).toBe(15);
    expect(penalized1y.overclaimGap).toBe(5);
    expect(penalized1y.traps.some((t) => t.id === 'public-rental-past-contract-penalty')).toBe(true);

    const penalized3y = evaluateCheongyak({
      ...DEFAULT_INPUT,
      announcementDate: '2026-12-04',
      supplyType: 'public-rental-national',
      localResidencyYears: 'over-5', // 3점
      recognizedPaymentCount: '25', // 3점
      lhPastContractPenalty: 'within-3y', // -3점
    });
    expect(penalized3y.verdict).toBe('caution-overclaim');
    expect(penalized3y.verifiedScore).toBe(3); // 6 - 3
    expect(penalized3y.overclaimGap).toBe(3);
  });

  it('국민임대 PDF 파싱 커스텀 한도(customAssetLimitManwon/customCarLimitManwon/customIncomeLimits70) 반영 및 미성년자 경고', () => {
    const customRes = evaluateCheongyak({
      ...DEFAULT_INPUT,
      announcementDate: '2026-12-04',
      birthDate: '2009-01-10', // 만 17세 미성년자
      subscriptionDate: '2025-01-01',
      supplyType: 'public-rental-national',
      householdSize: 3,
      monthlyHouseholdIncomeManwon: '510', // 510만원 > custom 5,000,000원
      totalAssetsManwon: '31000', // > custom 30,000만 원
      carValueManwon: '4100', // > custom 4,000만 원
      customIncomeLimits70: { 3: 5000000 },
      customAssetLimitManwon: 30000,
      customCarLimitManwon: 4000,
    });
    expect(customRes.valid).toBe(true);
    expect(customRes.verdict).toBe('disqualified');
    expect(customRes.traps.some((t) => t.id === 'public-rental-minor-applicant')).toBe(true);
    expect(customRes.traps.some((t) => t.id === 'public-rental-income-exceeded')).toBe(true);
    expect(customRes.traps.some((t) => t.id === 'public-rental-asset-exceeded')).toBe(true);
    expect(customRes.traps.some((t) => t.id === 'public-rental-car-exceeded')).toBe(true);
  });
});
