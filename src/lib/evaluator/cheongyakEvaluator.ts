import { differenceInYears, differenceInMonths, parseISO } from "date-fns";
import { LEGAL_CLAUSES, LegalClause, SCORING_STANDARDS } from "../regulations/housingRules";

export interface ParentInput {
    relation: "FATHER" | "MOTHER" | "SPOUSE_FATHER" | "SPOUSE_MOTHER";
    age: number;
    hasHouse: boolean;
    registeredSameAddressYears: number; // 등본 동거 기간(년)
    continuousAbroadStayOver90Days: boolean; // 최근 3년 내 90일 초과 계속 체류 여부
}

export interface ChildInput {
    name?: string;
    age: number;
    isMarried: boolean;
    registeredSameAddress: boolean;
    continuousAbroadStayOver90Days: boolean;
}

export type AnnouncementRegion = "METROPOLITAN" | "NON_METROPOLITAN" | "NON_METRO_OVERHEATED" | "DEPRESSED_AREA";

// 2027-11-25 시행 개정 규칙은 아직 반영하지 않았다 (기획안 ver3 위험 항목)
const NEXT_AMENDMENT_DATE = "2027-11-25";

export interface EvaluationInput {
    announcementDate: string; // "YYYY-MM-DD"
    region?: AnnouncementRegion; // 기본값 METROPOLITAN
    birthDate: string;        // "YYYY-MM-DD"
    isMarried: boolean;
    marriageDate?: string | null; // "YYYY-MM-DD"
    isHouseholder: boolean;
    hasOwnHouse: boolean;
    spouseHasHouse?: boolean;
    parents?: ParentInput[];
    children?: ChildInput[];
    bankbookJoinDate: string; // "YYYY-MM-DD"
    spouseBankbookJoinDate?: string | null;
}

export interface ScoreBreakdown {
    homelessScore: number;
    homelessRegulation?: string;
    dependentsScore: number;
    dependentsRegulation?: string;
    bankbookScore: number;
    bankbookRegulation?: string;
    bankbookMainScore: number;
    bankbookPeriodText: string;
    bankbookSpouseScore: number;
    totalScore: number;
}

export interface RiskTrapAlert {
    trapId: string;
    level: "DANGER" | "WARNING" | "INFO";
    title: string;
    description: string;
    statutoryBasis: string;
    disqualificationRiskYears?: number; // 부적격 제한 년수 (수도권 1년 등)
}

export interface EvaluationResult {
    isHomeless: boolean;
    homelessYears: number;
    homelessPeriodText?: string;
    recognizedDependentsCount: number;
    excludedDependentsCount: number;
    scores: ScoreBreakdown;
    traps: RiskTrapAlert[];
    citations: LegalClause[];
    summaryMessage: string;
    penaltyDurationMonths: number;
    penaltyDescription: string;
}

export class CheongyakEvaluator {
    // 1. Public Methods (가장 중요한 비즈니스 로직)
    public evaluate(input: EvaluationInput): EvaluationResult {
        const announcement = parseISO(input.announcementDate);
        const birth = parseISO(input.birthDate);

        // 1) 무주택 여부 및 기산 연수 산출
        const homelessInfo = this.calculateHomelessStatus(input, announcement, birth);

        // 2) 부양가족 산출
        const dependentInfo = this.calculateDependents(input);

        // 3) 청약통장 가점 산출
        const bankbookInfo = this.calculateBankbookScores(input, announcement);

        // 4) 종합 점수 계산
        const homelessScore = SCORING_STANDARDS.HOMELESS.calculate(
            homelessInfo.homelessYears,
            homelessInfo.isHomeless,
            homelessInfo.isEligibleForHomelessPoints
        );
        const dependentsScore = SCORING_STANDARDS.DEPENDENTS.calculate(
            dependentInfo.recognizedCount
        );
        const totalScore = homelessScore + dependentsScore + bankbookInfo.totalScore;

        const scores: ScoreBreakdown = {
            homelessScore,
            homelessRegulation: "별표 1 제1호 가목 3)",
            dependentsScore,
            dependentsRegulation: "별표 1 제1호 라목",
            bankbookScore: bankbookInfo.totalScore,
            bankbookRegulation: "별표 1 제1호 다목",
            bankbookMainScore: bankbookInfo.mainScore,
            bankbookPeriodText: bankbookInfo.periodText,
            bankbookSpouseScore: bankbookInfo.spouseScore,
            totalScore: Math.min(totalScore, SCORING_STANDARDS.MAX_TOTAL),
        };

        // 5) 함정 및 위험 경고 취합
        const traps: RiskTrapAlert[] = [
            ...this.checkNeededAlerts(input),
            ...homelessInfo.traps,
            ...dependentInfo.traps,
            ...bankbookInfo.traps,
        ];

        // 6) 법령 근거 조문 매핑
        const citations = this.collectCitations(traps);

        // 7) 공고 지역에 따른 부적격 시 불이익 기간 계산 (제58조 제3항)
        const penaltyInfo = this.calculatePenalty(input.region || "METROPOLITAN");

        const summaryMessage = this.generateSummary(homelessInfo, dependentInfo, scores, traps);

        return {
            isHomeless: homelessInfo.isHomeless,
            homelessYears: homelessInfo.homelessYears,
            homelessPeriodText: homelessInfo.homelessPeriodText,
            recognizedDependentsCount: dependentInfo.recognizedCount,
            excludedDependentsCount: dependentInfo.excludedCount,
            scores,
            traps,
            citations,
            summaryMessage,
            penaltyDurationMonths: penaltyInfo.months,
            penaltyDescription: penaltyInfo.description,
        };
    }

    // 2. Private Methods (내부 보조 로직)
    private checkNeededAlerts(input: EvaluationInput): RiskTrapAlert[] {
        const alerts: RiskTrapAlert[] = [];
        if (input.hasOwnHouse || input.spouseHasHouse) {
            alerts.push({
                trapId: "OWN_HOUSE_CHECK_NEEDED",
                level: "WARNING",
                title: "확인 필요: 주택을 소유하면 가점제 제외, 추첨제 대상",
                description: "본인 또는 배우자가 주택을 소유하면 일반공급 가점제로 신청할 수 없고 추첨제 대상입니다. 소형·저가 주택 등 제53조의 다른 무주택 예외에 해당하는지는 이 점검기가 판단하지 않으니 청약홈에서 확인하세요.",
                statutoryBasis: "별표 1 비고 1, 제53조",
            });
        }
        if (input.announcementDate >= NEXT_AMENDMENT_DATE) {
            alerts.push({
                trapId: "AMENDMENT_NOT_APPLIED",
                level: "WARNING",
                title: "확인 필요: 2027-11-25 시행 개정 규칙 미반영",
                description: `공고일(${input.announcementDate})이 2027-11-25 이후입니다. 이 점검기는 2026-11-24 시행 규칙만 담고 있어 결과가 달라질 수 있습니다.`,
                statutoryBasis: "주택공급에 관한 규칙 (2026-11-24 시행)",
            });
        }
        return alerts;
    }

    private calculateHomelessStatus(
        input: EvaluationInput,
        announcement: Date,
        birth: Date
    ): { isHomeless: boolean; homelessYears: number; homelessPeriodText?: string; isEligibleForHomelessPoints: boolean; traps: RiskTrapAlert[] } {
        const traps: RiskTrapAlert[] = [];

        // 본인 또는 배우자가 유주택인 경우
        if (input.hasOwnHouse || input.spouseHasHouse) {
            return { isHomeless: false, homelessYears: 0, homelessPeriodText: "0년 (유주택)", isEligibleForHomelessPoints: false, traps };
        }

        // 부모의 주택 소유 여부 검사 (제53조 제6호)
        let parentsHaveHouseOver60 = false;
        if (input.parents && input.parents.length > 0) {
            for (const parent of input.parents) {
                if (parent.hasHouse) {
                    if (parent.age >= 60) {
                        parentsHaveHouseOver60 = true;
                    } else {
                        // 만 60세 미만 부모가 유주택이고 같은 세대인 경우 무주택 탈락 위험
                        traps.push({
                            trapId: "UNDER_60_PARENT_HAS_HOUSE",
                            level: "DANGER",
                            title: "만 60세 미만 부모 주택 소유로 인한 무주택 탈락",
                            description: "함께 거주하는 부모님이 만 60세 미만이고 주택을 소유한 경우, 제53조 제6호 예외를 적용받지 못하여 유주택자로 분류됩니다.",
                            statutoryBasis: LEGAL_CLAUSES.PARENT_HOME_HOMELESS_EXCEPTION.clause,
                            disqualificationRiskYears: 1,
                        });
                        return { isHomeless: false, homelessYears: 0, homelessPeriodText: "0년 (부모 주택 소유로 유주택)", isEligibleForHomelessPoints: false, traps };
                    }
                }
            }
        }

        if (parentsHaveHouseOver60) {
            traps.push({
                trapId: "PARENT_HOME_HOMELESS_EXCEPTION",
                level: "INFO",
                title: "만 60세 이상 부모 소유 주택 무주택 인정",
                description: "주택공급에 관한 규칙 제53조 제6호에 따라 만 60세 이상 직계존속의 소유 주택은 무주택으로 인정됩니다.",
                statutoryBasis: LEGAL_CLAUSES.PARENT_HOME_HOMELESS_EXCEPTION.clause,
            });
        }

        // 무주택기간 산정 기산점 (별표 1 제1호 가목 3))
        const ageAtAnnouncement = differenceInYears(announcement, birth);

        if (!input.isMarried) {
            // 미혼인 경우: 만 30세 이상부터 기산
            if (ageAtAnnouncement < 30) {
                traps.push({
                    trapId: "HOMESLESS_CALC_START",
                    level: "WARNING",
                    title: "만 30세 미만 미혼자의 무주택기간 0점",
                    description: "만 30세 미만 미혼자는 독립하여 자취한 기간과 관계없이 무주택기간 점수가 0점(별표 1 제1호 가목 3호)입니다.",
                    statutoryBasis: LEGAL_CLAUSES.HOMESLESS_CALC_START.clause,
                });
                return { isHomeless: true, homelessYears: 0, homelessPeriodText: "0년 (만 30세 미만 미혼)", isEligibleForHomelessPoints: false, traps };
            } else {
                // 만 30세 생일부터 경과 연수
                const thirtyYearsDate = new Date(birth);
                thirtyYearsDate.setFullYear(birth.getFullYear() + 30);
                const years = differenceInYears(announcement, thirtyYearsDate);
                const totalMonths = differenceInMonths(announcement, thirtyYearsDate);
                const remainingMonths = totalMonths % 12;
                const homelessPeriodText = `${years}년 ${remainingMonths}개월`;

                return { isHomeless: true, homelessYears: Math.max(0, years), homelessPeriodText, isEligibleForHomelessPoints: true, traps };
            }
        } else {
            // 기혼인 경우: 만 30세 이전 혼인했으면 혼인신고일부터 기산
            if (input.marriageDate) {
                const marriage = parseISO(input.marriageDate);
                const marriageAge = differenceInYears(marriage, birth);
                if (marriageAge < 30) {
                    const yearsFromMarriage = differenceInYears(announcement, marriage);
                    const totalMonths = differenceInMonths(announcement, marriage);
                    const remainingMonths = totalMonths % 12;
                    const homelessPeriodText = `${yearsFromMarriage}년 ${remainingMonths}개월`;

                    traps.push({
                        trapId: "HOMESLESS_CALC_START",
                        level: "INFO",
                        title: "만 30세 이전 조기 혼인으로 인한 기산일 특례 적용",
                        description: `만 30세 미만에 혼인신고하여 혼인신고일(${input.marriageDate})부터 무주택기간이 인정됩니다.`,
                        statutoryBasis: LEGAL_CLAUSES.HOMESLESS_CALC_START.clause,
                    });
                    return { isHomeless: true, homelessYears: Math.max(0, yearsFromMarriage), homelessPeriodText, isEligibleForHomelessPoints: true, traps };
                }
            }
            // 만 30세 이후 혼인한 경우
            const thirtyYearsDate = new Date(birth);
            thirtyYearsDate.setFullYear(birth.getFullYear() + 30);
            const years = differenceInYears(announcement, thirtyYearsDate);
            const totalMonths = differenceInMonths(announcement, thirtyYearsDate);
            const remainingMonths = totalMonths % 12;
            const homelessPeriodText = `${years}년 ${remainingMonths}개월`;

            return { isHomeless: true, homelessYears: Math.max(0, years), homelessPeriodText, isEligibleForHomelessPoints: true, traps };
        }
    }

    private calculateDependents(
        input: EvaluationInput
    ): { recognizedCount: number; excludedCount: number; traps: RiskTrapAlert[] } {
        const traps: RiskTrapAlert[] = [];
        let recognizedCount = 0;
        let excludedCount = 0;

        // 배우자 부양가족 여부 (배우자는 세대분리되어 있어도 무조건 1명 인정)
        if (input.isMarried) {
            recognizedCount += 1;
        }

        // 직계존속(부모) 부양가족 판정 (별표 1 제1호 나목 2, 4)
        if (input.parents && input.parents.length > 0) {
            // 조건 1: 신청자가 반드시 세대주여야 함
            if (!input.isHouseholder) {
                excludedCount += input.parents.length;
                traps.push({
                    trapId: "PARENT_DEPENDENT_HEAD_AND_3YEARS",
                    level: "DANGER",
                    title: "세대원 신분으로 인한 부모님 부양가족 전원 제외",
                    description: "청약신청자가 입주자모집공고일 현재 세대주가 아니면 부모님을 부양가족에 산입할 수 없습니다.",
                    statutoryBasis: LEGAL_CLAUSES.PARENT_DEPENDENT_HEAD_AND_3YEARS.clause,
                    disqualificationRiskYears: 1,
                });
            } else {
                // 부모 중 한 명이라도 주택이 있는지 확인 (별표 1 제1호 라목)
                const anyParentHasHouse = input.parents.some((p) => p.hasHouse);

                if (anyParentHasHouse) {
                    // ★핵심 함정: 부모 중 한 명이라도 주택이 있으면 부모 모두 제외 (만 60세 이상이어도 예외 없음!)
                    excludedCount += input.parents.length;
                    traps.push({
                        trapId: "PARENT_HOME_DEPENDENT_EXCLUSION",
                        level: "DANGER",
                        title: "부모 유주택으로 부양가족 전원 제외 (부모 2명 넣으면 43점 오류 발생)",
                        description: "직계존속과 그 배우자 중 한 명이라도 주택을 소유한 경우 두 분 모두 부양가족에서 제외됩니다. (제53조 제6호의 60세 이상 무주택 인정은 부양가족 산정 시에는 적용되지 않습니다!) 부모 2명을 부양가족에 넣으면 43점이 되는 오류가 발생하여 부적격 당첨 취소 및 수도권 1년 청약 제한 대상이 됩니다.",
                        statutoryBasis: LEGAL_CLAUSES.PARENT_HOME_DEPENDENT_EXCLUSION.clause,
                        disqualificationRiskYears: 1,
                    });
                } else {
                    // 부모 개별 등본 3년 및 해외 체류 90일 검사
                    for (const parent of input.parents) {
                        if (parent.registeredSameAddressYears < 3) {
                            excludedCount += 1;
                            traps.push({
                                trapId: "PARENT_DEPENDENT_3YEARS_LACK",
                                level: "DANGER",
                                title: `부모님 등본 등재 3년 미만 불인정 (${parent.relation})`,
                                description: `공고일 기준 최근 3년 이상 계속하여 동일 등본에 등재되어 거주해야 하나 현재 ${parent.registeredSameAddressYears}년으로 부양가족에서 제외됩니다.`,
                                statutoryBasis: LEGAL_CLAUSES.PARENT_DEPENDENT_HEAD_AND_3YEARS.clause,
                                disqualificationRiskYears: 1,
                            });
                        } else if (parent.continuousAbroadStayOver90Days) {
                            excludedCount += 1;
                            traps.push({
                                trapId: "ABROAD_STAY_90DAYS",
                                level: "DANGER",
                                title: `부모님 해외 90일 초과 계속 체류로 인한 부양가족 제외 (${parent.relation})`,
                                description: "최근 3년 이내 계속하여 90일을 초과하여 해외에 체류한 이력이 확인되어 부양가족에서 제외됩니다.",
                                statutoryBasis: LEGAL_CLAUSES.ABROAD_STAY_90DAYS.clause,
                                disqualificationRiskYears: 1,
                            });
                        } else {
                            recognizedCount += 1;
                        }
                    }
                }
            }
        }

        // 직계비속(자녀) 판정
        if (input.children && input.children.length > 0) {
            for (const child of input.children) {
                if (child.isMarried) {
                    excludedCount += 1;
                    continue; // 기혼 자녀 제외
                }
                if (!child.registeredSameAddress) {
                    excludedCount += 1;
                    continue; // 등본 미등재 제외
                }
                if (child.age >= 30) {
                    // 만 30세 이상 자녀는 등본 1년 이상 계속 등재 및 해외 90일 요건
                    if (child.continuousAbroadStayOver90Days) {
                        excludedCount += 1;
                        traps.push({
                            trapId: "ABROAD_STAY_90DAYS",
                            level: "DANGER",
                            title: "만 30세 이상 자녀 해외 90일 초과 체류로 부양가족 제외",
                            description: "만 30세 이상 미혼 자녀가 최근 3년 내 90일을 초과하여 해외에 계속 체류하여 제외됩니다.",
                            statutoryBasis: LEGAL_CLAUSES.ABROAD_STAY_90DAYS.clause,
                        });
                        continue;
                    }
                }
                recognizedCount += 1;
            }
        }

        return { recognizedCount, excludedCount, traps };
    }

    private calculateBankbookScores(
        input: EvaluationInput,
        announcement: Date
    ): { mainScore: number; spouseScore: number; totalScore: number; periodText: string; traps: RiskTrapAlert[] } {
        const traps: RiskTrapAlert[] = [];
        const mainJoinDate = parseISO(input.bankbookJoinDate);
        const mainMonths = differenceInMonths(announcement, mainJoinDate);
        const periodText = `${Math.floor(mainMonths / 12)}년 ${mainMonths % 12}개월`;
        const mainYears = mainMonths / 12;

        let spouseYears = 0;
        if (input.isMarried && input.spouseBankbookJoinDate) {
            const spouseJoinDate = parseISO(input.spouseBankbookJoinDate);
            const spouseMonths = differenceInMonths(announcement, spouseJoinDate);
            spouseYears = spouseMonths / 12;
        }

        const scoreObj = SCORING_STANDARDS.BANKBOOK.calculate(mainYears, spouseYears);

        if (scoreObj.spouseScore > 0) {
            traps.push({
                trapId: "BANKBOOK_SPOUSE_POINTS",
                level: "INFO",
                title: "배우자 청약통장 가점 합산 혜택 적용",
                description: `배우자 통장 가점의 50%를 적용하여 본인 점수(${scoreObj.mainScore}점)에 ${scoreObj.spouseScore}점이 가산되었습니다 (총점 17점 상한 적용).`,
                statutoryBasis: LEGAL_CLAUSES.BANKBOOK_SPOUSE_POINTS.clause,
            });
        }

        return {
            mainScore: scoreObj.mainScore,
            spouseScore: scoreObj.spouseScore,
            totalScore: scoreObj.totalScore,
            periodText,
            traps,
        };
    }

    private collectCitations(traps: RiskTrapAlert[]): LegalClause[] {
        const clauseMap = new Map<string, LegalClause>();
        for (const trap of traps) {
            if (LEGAL_CLAUSES[trap.trapId]) {
                clauseMap.set(trap.trapId, LEGAL_CLAUSES[trap.trapId]);
            }
        }
        // 기본 3대 가점 및 부적격 패널티 조항은 기본 포함
        clauseMap.set("HOMESLESS_CALC_START", LEGAL_CLAUSES.HOMESLESS_CALC_START);
        clauseMap.set("DISQUALIFICATION_PENALTY", LEGAL_CLAUSES.DISQUALIFICATION_PENALTY);
        return Array.from(clauseMap.values());
    }

    private calculatePenalty(region: AnnouncementRegion): { months: number; description: string } {
        switch (region) {
            case "DEPRESSED_AREA":
                return {
                    months: 3,
                    description: "위축지역 3개월간 다른 분양주택 입주자 선정 제한 (주택공급에 관한 규칙 제58조 제3항)",
                };
            case "NON_METRO_OVERHEATED":
                return {
                    months: 12,
                    description: "수도권 밖 투기과열지구·청약과열지역 1년간 다른 분양주택 입주자 선정 제한 (제58조 제3항)",
                };
            case "NON_METROPOLITAN":
                return {
                    months: 6,
                    description: "수도권 밖 6개월간 다른 분양주택 입주자 선정 제한 (제58조 제3항)",
                };
            case "METROPOLITAN":
            default:
                return {
                    months: 12,
                    description: "수도권 1년간 다른 분양주택 입주자 선정 제한 (주택공급에 관한 규칙 제58조 제3항)",
                };
        }
    }

    private generateSummary(
        homeless: { isHomeless: boolean; homelessYears: number },
        dependents: { recognizedCount: number; excludedCount: number },
        scores: ScoreBreakdown,
        traps: RiskTrapAlert[]
    ): string {
        const dangerCount = traps.filter((t) => t.level === "DANGER").length;
        const checkNeededCount = traps.filter((t) => t.level === "WARNING").length;
        if (dangerCount > 0) {
            return `주의가 필요한 부적격 위험 항목이 ${dangerCount}건 발견되었습니다! 청약홈 접수 전 세부 근거 조문을 반드시 확인하세요.`;
        }
        if (checkNeededCount > 0) {
            return `확인이 필요한 항목이 ${checkNeededCount}건 있습니다. 청약홈에서 직접 확인하세요.`;
        }
        return `모든 가점 요건이 규칙에 부합합니다. 예상 총 가점은 ${scores.totalScore}점(84점 만점)입니다.`;
    }
}
