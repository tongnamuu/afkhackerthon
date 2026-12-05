import type { CheongyakInput, PresetScenario } from './types';

export const DEFAULT_INPUT: CheongyakInput = {
  announcementDate: '2026-12-05',
  supplyType: 'private-general',
  region: 'metro',
  noticeTitle: '',
  housingManageNo: '',

  birthDate: '1994-05-10',
  maritalStatus: 'single',
  marriageDate: '',
  isHouseholder: true,

  subscriptionDate: '2018-03-01',
  spouseSubscriptionDate: '',

  ownHousingHistory: 'never',
  housingDisposalDate: '',
  disposalInheritanceExempt: false,

  smallHouseKind: 'non-apartment',
  smallHouseAreaSqm: '',
  smallHousePriceManwon: '',

  livingWithParents: false,
  cohabitingParentsCount: 2,
  parentsOwnHouse: false,
  allOwningParentsOver60: true,
  parentsCohabited3Years: true,
  parentsOverseasOver90Days: 'none',

  unmarriedChildrenUnder30: 0,
  childrenUnder30OverseasCount: 0,
  unmarriedChildrenOver30: 0,
  childrenOver30Eligible: true,

  duplicateApply: 'none',

  householdSize: 1,
  monthlyHouseholdIncomeManwon: '280',
  totalAssetsManwon: '21000',
  carValueManwon: '0',
  birthBonusChildrenCount: 0,
  convertedAccountAfterNotice: false,
  existingSameTypeWaitlist: false,
  lhPastContractPenalty: 'none',
  localResidencyYears: 'over-5',
  recognizedPaymentCount: '24',
};

export const PRESET_SCENARIOS: PresetScenario[] = [
  {
    id: 'parent-house-trap',
    badge: '대표 함정 · 1순위 추천',
    title: '62세 유주택 부모님과 4년 동거 중인 32세 세대주',
    shortDesc: '무주택은 인정되지만, 부양가족 2명(+10점)을 적으면 부적격 당첨되는 대표 교차 함정',
    trapHighlight: '제53조 6호(무주택 인정) × 별표 1 나목(부모 2명 모두 부양가족 제외)',
    input: {
      announcementDate: '2026-12-05',
      supplyType: 'private-general',
      region: 'metro',
      noticeTitle: '래미안 마포 더 퍼스트 (민영 일반공급)',
      housingManageNo: '',

      birthDate: '1994-05-10',
      maritalStatus: 'single',
      marriageDate: '',
      isHouseholder: true,

      subscriptionDate: '2018-03-01',
      spouseSubscriptionDate: '',

      ownHousingHistory: 'never',
      housingDisposalDate: '',
      disposalInheritanceExempt: false,

      smallHouseKind: 'non-apartment',
      smallHouseAreaSqm: '',
      smallHousePriceManwon: '',

      livingWithParents: true,
      cohabitingParentsCount: 2,
      parentsOwnHouse: true,
      allOwningParentsOver60: true,
      parentsCohabited3Years: true,
      parentsOverseasOver90Days: 'none',

      unmarriedChildrenUnder30: 0,
      childrenUnder30OverseasCount: 0,
      unmarriedChildrenOver30: 0,
      childrenOver30Eligible: true,

      duplicateApply: 'none',

      householdSize: 3,
      monthlyHouseholdIncomeManwon: '480',
      totalAssetsManwon: '24000',
      carValueManwon: '0',
      birthBonusChildrenCount: 0,
      convertedAccountAfterNotice: false,
      existingSameTypeWaitlist: false,
      lhPastContractPenalty: 'none',
      localResidencyYears: '3-to-5',
      recognizedPaymentCount: '36',
    },
  },
  {
    id: 'small-villa-minor-cap',
    badge: '개정 규칙 · 청년 함정',
    title: '서울 소형 빌라 1채 보유 · 27세 미혼 (어릴 때 통장 가입)',
    shortDesc: '비아파트 85㎡·5억 특례로 무주택 인정, 단 30세 미만 0점 + 미성년 통장 5년 상한 적용',
    trapHighlight: '제53조 9호(비아파트 무주택 특례) × 별표 1(30세 미만 0점 · 미성년 5년 상한)',
    input: {
      announcementDate: '2026-12-05',
      supplyType: 'private-general',
      region: 'metro',
      noticeTitle: '서울 동대문 센트럴뷰 (민영 일반공급)',
      housingManageNo: '',

      birthDate: '1999-08-15',
      maritalStatus: 'single',
      marriageDate: '',
      isHouseholder: true,

      subscriptionDate: '2012-01-10',
      spouseSubscriptionDate: '',

      ownHousingHistory: 'small-low-price',
      housingDisposalDate: '',
      disposalInheritanceExempt: false,

      smallHouseKind: 'non-apartment',
      smallHouseAreaSqm: '54',
      smallHousePriceManwon: '38000',

      livingWithParents: false,
      cohabitingParentsCount: 2,
      parentsOwnHouse: false,
      allOwningParentsOver60: true,
      parentsCohabited3Years: true,
      parentsOverseasOver90Days: 'none',

      unmarriedChildrenUnder30: 0,
      childrenUnder30OverseasCount: 0,
      unmarriedChildrenOver30: 0,
      childrenOver30Eligible: true,

      duplicateApply: 'none',

      householdSize: 1,
      monthlyHouseholdIncomeManwon: '290',
      totalAssetsManwon: '28000',
      carValueManwon: '0',
      birthBonusChildrenCount: 0,
      convertedAccountAfterNotice: false,
      existingSameTypeWaitlist: false,
      lhPastContractPenalty: 'none',
      localResidencyYears: '3-to-5',
      recognizedPaymentCount: '48',
    },
  },
  {
    id: 'overseas-duplicate-trap',
    badge: '해외체류 · 중복청약 함정',
    title: '신혼부부 + 배우자 통장 합산 + 부모 해외 105일 + 세대원 동시청약',
    shortDesc: '배우자 통장 +3점 합산 가능하지만, 부모 해외 체류 제외 & 세대원 중복 청약 부적격',
    trapHighlight: '별표 1 비고 2(배우자 +3점) × 나목 4)(해외 90일 초과) × 제55조(세대원 중복)',
    input: {
      announcementDate: '2026-12-05',
      supplyType: 'private-general',
      region: 'metro',
      noticeTitle: '수원 광교 레이크파크 (민영 일반공급)',
      housingManageNo: '',

      birthDate: '1993-02-20',
      maritalStatus: 'married',
      marriageDate: '2024-04-01',
      isHouseholder: true,

      subscriptionDate: '2019-05-01',
      spouseSubscriptionDate: '2021-06-15',

      ownHousingHistory: 'never',
      housingDisposalDate: '',
      disposalInheritanceExempt: false,

      smallHouseKind: 'apartment',
      smallHouseAreaSqm: '',
      smallHousePriceManwon: '',

      livingWithParents: true,
      cohabitingParentsCount: 2,
      parentsOwnHouse: false,
      allOwningParentsOver60: true,
      parentsCohabited3Years: true,
      parentsOverseasOver90Days: 'one',

      unmarriedChildrenUnder30: 1,
      childrenUnder30OverseasCount: 0,
      unmarriedChildrenOver30: 0,
      childrenOver30Eligible: true,

      duplicateApply: 'other-member',

      householdSize: 5,
      monthlyHouseholdIncomeManwon: '560',
      totalAssetsManwon: '26000',
      carValueManwon: '2200',
      birthBonusChildrenCount: 1,
      convertedAccountAfterNotice: false,
      existingSameTypeWaitlist: false,
      lhPastContractPenalty: 'none',
      localResidencyYears: '3-to-5',
      recognizedPaymentCount: '42',
    },
  },
  {
    id: 'lh-national-rental-trap',
    badge: 'LH 공고 PDF 실사례 · 국민임대 3중 함정',
    title: 'LH 국민임대 하남풍산3단지 (공고 PDF 실사례 · 62세 부모 주택 + 자동차 기준 초과)',
    shortDesc:
      '공공임대 60세 부모 예외 미적용 + 자동차 4,800만 원 초과(기준 4,542만 원) + 부부 동시 청약 무효 3중 함정 적발',
    trapHighlight: '공공임대 제53조 6호 배제 × 자동차가액 4,542만 원 초과 × 1세대 1주택 부부 중복 무효',
    input: {
      announcementDate: '2026-12-04',
      supplyType: 'public-rental-national',
      region: 'metro',
      noticeTitle: '1)하남시 지역 풍산3단지 국민임대주택 예비입주자 모집',
      housingManageNo: '2026-000631',

      birthDate: '1994-05-10',
      maritalStatus: 'married',
      marriageDate: '2023-05-15',
      isHouseholder: true,

      subscriptionDate: '2021-06-01',
      spouseSubscriptionDate: '',

      ownHousingHistory: 'never',
      housingDisposalDate: '',
      disposalInheritanceExempt: false,

      smallHouseKind: 'non-apartment',
      smallHouseAreaSqm: '',
      smallHousePriceManwon: '',

      livingWithParents: true,
      cohabitingParentsCount: 2,
      parentsOwnHouse: true,
      allOwningParentsOver60: true,
      parentsCohabited3Years: true,
      parentsOverseasOver90Days: 'none',

      unmarriedChildrenUnder30: 0,
      childrenUnder30OverseasCount: 0,
      unmarriedChildrenOver30: 0,
      childrenOver30Eligible: true,

      duplicateApply: 'spouse',

      householdSize: 4,
      monthlyHouseholdIncomeManwon: '520',
      totalAssetsManwon: '28500',
      carValueManwon: '4800',
      birthBonusChildrenCount: 0,
      convertedAccountAfterNotice: false,
      existingSameTypeWaitlist: false,
      lhPastContractPenalty: 'none',
      localResidencyYears: 'over-5',
      recognizedPaymentCount: '30',
    },
  },
];
