export type SupplyType =
  | 'private-general'
  | 'elderly-parent-special'
  | 'public-rental-national';
export type RegionType = 'metro' | 'non-metro' | 'shrinking';
export type MaritalStatus = 'single' | 'married';
export type OwnHousingHistory =
  | 'never'
  | 'disposed'
  | 'small-low-price'
  | 'rural-old-exempt'
  | 'regular-owned';
export type SmallHouseKind = 'apartment' | 'non-apartment';
export type DuplicateApplyStatus = 'none' | 'spouse' | 'other-member';
export type ParentsOverseasStatus = 'none' | 'one' | 'both';
export type BirthBonusChildrenCount = 0 | 1 | 2;
export type LhPastContractPenalty = 'none' | 'within-1y' | 'within-3y';
export type LocalResidencyYears = 'under-1' | '1-to-3' | '3-to-5' | 'over-5';
export type EvaluationMode = 'private-points' | 'public-rental';

export interface CheongyakInput {
  /** 입주자모집공고일 (YYYY-MM-DD) */
  announcementDate: string;
  /** 공급 유형 */
  supplyType: SupplyType;
  /** 공급 지역 (소형·저가주택 공시가격 기준 및 부적격 제한 기간 판정용) */
  region: RegionType;
  /** 공고명 (선택, 공고문 파싱 시 자동 추출) */
  noticeTitle: string;
  /** 주택관리번호 (선택, 예: '2026-000631') */
  housingManageNo: string;

  /** 신청자 생년월일 (YYYY-MM-DD) */
  birthDate: string;
  /** 혼인 여부 */
  maritalStatus: MaritalStatus;
  /** 혼인신고일 (기혼 시, YYYY-MM-DD) */
  marriageDate: string;
  /** 신청자 세대주 여부 */
  isHouseholder: boolean;

  /** 본인 청약통장 최초 가입일 (YYYY-MM-DD) */
  subscriptionDate: string;
  /** 배우자 청약통장 최초 가입일 (기혼 시 선택, YYYY-MM-DD) */
  spouseSubscriptionDate: string;

  /** 본인·배우자 주택(분양권 포함) 보유 이력 */
  ownHousingHistory: OwnHousingHistory;
  /** 과거 주택 처분일 (ownHousingHistory === 'disposed') */
  housingDisposalDate: string;
  /** 상속 공유지분 부적격 통보 후 3개월 내 처분 예외 (제53조 제1호) */
  disposalInheritanceExempt: boolean;

  /** 소형·저가주택 유형 (제53조 제9호) */
  smallHouseKind: SmallHouseKind;
  /** 소형·저가주택 전용면적 (㎡) */
  smallHouseAreaSqm: string;
  /** 소형·저가주택 공시가격 (만 원 단위) */
  smallHousePriceManwon: string;

  /** 직계존속(부모님) 동일 주민등록등본 동거 여부 */
  livingWithParents: boolean;
  /** 동일 등본에 함께 등재된 부모님 인원 수 (1 또는 2) */
  cohabitingParentsCount: 1 | 2;
  /** 동거 부모님 중 한 분 이상 주택(분양권 포함) 소유 여부 */
  parentsOwnHouse: boolean;
  /** 주택 소유 부모님(공동명의 시 전원) 공고일 기준 만 60세 이상 여부 */
  allOwningParentsOver60: boolean;
  /** 공고일 기준 최근 3년 이상 계속 동일 등본 등재 여부 */
  parentsCohabited3Years: boolean;
  /** 부모님 최근 3년 이내 계속 90일 초과 해외 체류 인원 */
  parentsOverseasOver90Days: ParentsOverseasStatus;

  /** 동일 등본 미혼 자녀 수 (만 30세 미만) */
  unmarriedChildrenUnder30: number;
  /** 만 30세 미만 자녀 중 공고일 현재 계속 90일 초과 해외 체류 인원 */
  childrenUnder30OverseasCount: number;
  /** 동일 등본 만 30세 이상 미혼 자녀 수 */
  unmarriedChildrenOver30: number;
  /** 만 30세 이상 미혼 자녀가 최근 1년 이상 계속 동거 & 최근 1년 내 90일 초과 해외 체류 없음 충족 여부 */
  childrenOver30Eligible: boolean;

  /** 동일 발표일 단지 세대원 중복 청약 예정 여부 */
  duplicateApply: DuplicateApplyStatus;

  // ---------------------------------------------------------------------------
  // 국민임대주택(공공임대) 전용 검증 및 배점 필드
  // ---------------------------------------------------------------------------
  /** 가구원 수 (1~8, 기본 1) */
  householdSize: number;
  /** 세대원 전원 세전 월평균소득 (만 원 단위, 예: '310') */
  monthlyHouseholdIncomeManwon: string;
  /** 총자산가액 (만 원 단위, 예: '21000') */
  totalAssetsManwon: string;
  /** 개별 자동차가액 (만 원 단위, 미보유 시 '0') */
  carValueManwon: string;
  /** 2023.03.28 이후 출산 자녀 가산 (0명 기준 / 1명 +10% / 2명 이상 +20%) */
  birthBonusChildrenCount: BirthBonusChildrenCount;
  /** 공고일 당일 또는 이후 종전 통장에서 주택청약종합저축 전환 여부 (p.2 함정) */
  convertedAccountAfterNotice: boolean;
  /** 동일유형(국민임대) 예비입주자 기존 선정 여부 (p.1 함정) */
  existingSameTypeWaitlist: boolean;
  /** 공사(LH) 국민임대 과거 계약 감점 (최근 1년 -5점 / 3년 -3점, p.11) */
  lhPastContractPenalty: LhPastContractPenalty;
  /** 당해 주택건설지역 계속거주기간 (0/1/2/3점, p.10) */
  localResidencyYears: LocalResidencyYears;
  /** 청약통장 순위확인서 인정 납입횟수 (예: '30', p.2, p.10) */
  recognizedPaymentCount: string;
  /** PDF 파싱에서 덮어쓸 총자산 한도 (만 원, 기본 34500) */
  customAssetLimitManwon?: number;
  /** PDF 파싱에서 덮어쓸 자동차 한도 (만 원, 기본 4542) */
  customCarLimitManwon?: number;
  /** PDF 파싱에서 덮어쓸 가구원수별 월평균소득 70% 기준표 (원 단위) */
  customIncomeLimits70?: Record<number, number>;
}

export interface LawCitation {
  id: string;
  code: string;
  title: string;
  summary: string;
  detail: string;
}

export type RiskSeverity = 'critical' | 'warning' | 'info';

export interface TrapAlert {
  id: string;
  severity: RiskSeverity;
  title: string;
  summary: string;
  impactNote: string;
  lawIds: string[];
}

export interface CategoryBreakdown {
  key: 'homeless' | 'dependents' | 'subscription' | 'duplicate' | 'income-asset';
  label: string;
  score: number | null;
  maxScore: number | null;
  status: 'ok' | 'caution' | 'disqualified';
  headline: string;
  explanation: string;
  details: string[];
  lawIds: string[];
}

export type OverallVerdict = 'eligible' | 'caution-overclaim' | 'disqualified';

export interface EvaluationResult {
  valid: boolean;
  validationErrors: string[];
  verdict: OverallVerdict;
  verdictTitle: string;
  verdictSubtitle: string;
  /** 무주택 자격 인정 여부 */
  isHomelessEligible: boolean;
  /** 실제 법령 기준 인정 점수 (민영 84점 만점 / 국민임대 배점 15점 만점) */
  verifiedScore: number;
  /** 흔히 청약홈에 잘못 입력하거나 감점을 누락하는 예상 점수 */
  naiveScore: number;
  /** 과다 기재 위험 점수 차이 (naiveScore - verifiedScore) */
  overclaimGap: number;
  /** 점수 체계 만점 (민영·노부모 84 / 국민임대 15) */
  scoreScaleMax: number;
  /** 평가 모드 (민영 가점제 vs 공공임대 국민임대) */
  evaluationMode: EvaluationMode;
  /** 부적격 당첨 시 재당첨(청약) 제한 기간 또는 취소 안내 문구 */
  banDurationText: string;
  /** 공고일 기준 신청자 만 나이 */
  applicantAge: number;
  /** 적발된 부적격·과다기재 함정 목록 */
  traps: TrapAlert[];
  /** 항목별 상세 명세 (무주택, 부양가족/배점, 소득·자산, 청약통장, 중복청약) */
  breakdowns: CategoryBreakdown[];
  /** 가족·세대원 교차 확인이 필요한 항목 목록 */
  familyChecklist: string[];
}

export interface PresetScenario {
  id: string;
  badge: string;
  title: string;
  shortDesc: string;
  trapHighlight: string;
  input: CheongyakInput;
}
