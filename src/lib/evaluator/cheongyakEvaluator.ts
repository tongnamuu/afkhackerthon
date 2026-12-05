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

const RELATION_LABEL: Record<ParentInput["relation"], string> = {
    FATHER: "아버지",
    MOTHER: "어머니",
    SPOUSE_FATHER: "배우자 아버지",
    SPOUSE_MOTHER: "배우자 어머니",
};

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

        // 부모님을 잘못 넣었을 때의 점수를 실제 합계로 보여 준다 (예시 사례: 33점 -> 43점)
        const exclusion = traps.find((t) => t.trapId === "PARENT_HOME_DEPENDENT_EXCLUSION");
        if (exclusion && input.parents) {
            const wrongTotal = scores.totalScore + input.parents.length * 5;
            exclusion.description += ` 부모님 ${input.parents.length}명을 넣으면 ${wrongTotal}점이 되고, 이 점수로 당첨되면 취소돼요.`;
        }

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
                title: "확인 필요: 집이 있으면 추첨제로 신청해요",
                description: "본인이나 배우자에게 집이 있으면 가점제 대신 추첨제로 신청해요. 소형·저가 주택 같은 다른 예외는 청약홈에서 확인해요.",
                statutoryBasis: "별표 1 비고 1, 제53조",
            });
        }
        if (input.announcementDate >= NEXT_AMENDMENT_DATE) {
            alerts.push({
                trapId: "AMENDMENT_NOT_APPLIED",
                level: "WARNING",
                title: "확인 필요: 2027-11-25부터 바뀌는 규칙은 아직 반영하지 않았어요",
                description: `공고일이 ${input.announcementDate}라 결과가 달라질 수 있어요. 2026-11-24 시행 규칙으로 계산했어요.`,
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
                            title: "60세 미만 부모님 집이 있어 무주택이 아니에요",
                            description: "같은 세대의 부모님이 60세 미만이면 부모님 집도 우리 세대의 집으로 봐요.",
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
                title: "60세 이상 부모님 집은 무주택 판단에서 빼요",
                description: "그래서 부모님 집이 있어도 나는 무주택으로 인정받아요.",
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
                    level: "INFO",
                    title: "만 30세 전이라 무주택기간은 0점이에요",
                    description: "미혼이면 만 30세가 된 날부터 무주택기간을 세요.",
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
                        title: "만 30세 전에 결혼해 혼인신고일부터 세요",
                        description: `혼인신고일(${input.marriageDate})부터 무주택기간을 계산해요.`,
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
                    title: "세대원이면 부모님을 부양가족에 넣을 수 없어요",
                    description: "부모님을 부양가족에 넣으려면 공고일에 세대주여야 해요.",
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
                        title: "부모님 집이 있어 부양가족에서 두 분 다 빠져요",
                        description: "무주택 판단과 달리 부양가족은 60세 이상이어도, 부모님 중 한 분이라도 집이 있으면 두 분 다 빠져요.",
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
                                title: `${RELATION_LABEL[parent.relation]} 등본 기간이 3년이 안 돼 부양가족에서 빠져요`,
                                description: `공고일 기준 3년 넘게 같은 등본에 있어야 해요. 지금은 ${parent.registeredSameAddressYears}년이에요.`,
                                statutoryBasis: LEGAL_CLAUSES.PARENT_DEPENDENT_HEAD_AND_3YEARS.clause,
                                disqualificationRiskYears: 1,
                            });
                        } else if (parent.continuousAbroadStayOver90Days) {
                            excludedCount += 1;
                            traps.push({
                                trapId: "ABROAD_STAY_90DAYS",
                                level: "DANGER",
                                title: `${RELATION_LABEL[parent.relation]}가 해외에 90일 넘게 있어 부양가족에서 빠져요`,
                                description: "최근 3년 안에 해외에 90일 넘게 계속 있었다면 부양가족에 넣을 수 없어요.",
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
                            title: "30세 이상 자녀가 해외에 90일 넘게 있어 부양가족에서 빠져요",
                            description: "최근 3년 안에 해외에 90일 넘게 계속 있었다면 부양가족에 넣을 수 없어요.",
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
                title: `배우자 통장으로 ${scoreObj.spouseScore}점 더했어요`,
                description: "배우자 통장 점수의 절반을 최대 3점까지 더해요. 통장 점수는 17점을 넘지 않아요.",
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
                    description: "위축지역 3개월 동안 다른 분양주택에 당첨될 수 없어요 (제58조 3항)",
                };
            case "NON_METRO_OVERHEATED":
                return {
                    months: 12,
                    description: "투기과열·청약과열 지역 1년 동안 다른 분양주택에 당첨될 수 없어요 (제58조 3항)",
                };
            case "NON_METROPOLITAN":
                return {
                    months: 6,
                    description: "수도권 밖 6개월 동안 다른 분양주택에 당첨될 수 없어요 (제58조 3항)",
                };
            case "METROPOLITAN":
            default:
                return {
                    months: 12,
                    description: "수도권 1년 동안 다른 분양주택에 당첨될 수 없어요 (제58조 3항)",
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
