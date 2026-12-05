export interface CheongyakAnnouncement {
    houseManageNo: string;
    pblancNo: string;
    houseName: string;
    houseType: string;
    rentSection: string;
    supplyRegion: string;
    regionCategory: "METROPOLITAN" | "NON_METROPOLITAN" | "DEPRESSED_AREA";
    regulatoryZone: string;
    penaltyDuration: string;
    subscriptionStartDate: string;
    subscriptionEndDate: string;
    minBankbookMonths: number;
    requiresHouseholder: boolean;
    requiresHomeless: boolean;
    similarPreviousCutoffScore?: number;
    applyhomeNoticeUrl: string;
}

export interface UserEligibility {
    isHomeless: boolean;
    isHouseholder: boolean;
    bankbookMonths: number;
    totalScore: number;
}

export interface EligibleAnnouncementResult extends CheongyakAnnouncement {
    isEligible: boolean;
    eligibilityReasons: string[];
    scoreComparisonText?: string;
}

export class SubscriptionFilter {
    // 1. Public Methods
    /**
     * 공고 목록 중 사용자 자격(무주택 여부, 세대주 여부, 통장 가입기간 등)에 맞는 신청 가능 공고 필터링
     */
    public filterEligibleAnnouncements(
        announcements: CheongyakAnnouncement[],
        user: UserEligibility
    ): EligibleAnnouncementResult[] {
        const eligibleList: EligibleAnnouncementResult[] = [];

        for (const notice of announcements) {
            const { isEligible, reasons } = this.checkEligibility(notice, user);
            if (isEligible) {
                const scoreComparisonText = this.buildScoreComparison(notice, user.totalScore);
                eligibleList.push({
                    ...notice,
                    isEligible: true,
                    eligibilityReasons: reasons,
                    scoreComparisonText,
                });
            }
        }

        return eligibleList;
    }

    // 2. Private Methods
    private checkEligibility(
        notice: CheongyakAnnouncement,
        user: UserEligibility
    ): { isEligible: boolean; reasons: string[] } {
        const reasons: string[] = [];

        // 통장 가입기간 확인
        if (user.bankbookMonths < notice.minBankbookMonths) {
            return { isEligible: false, reasons: [`통장 가입기간(${user.bankbookMonths}개월)이 요건(${notice.minBankbookMonths}개월) 미달`] };
        }
        reasons.push(`청약통장 요건 충족 (${user.bankbookMonths}개월 >= ${notice.minBankbookMonths}개월)`);

        // 세대주 요건 확인 (투기과열/조정지역 일반공급 1순위)
        if (notice.requiresHouseholder && !user.isHouseholder) {
            return { isEligible: false, reasons: ["세대주 요건 미달 (세대원 신청 불가)"] };
        }
        if (notice.requiresHouseholder) {
            reasons.push("세대주 자격 충족");
        }

        // 무주택 요건 확인
        if (notice.requiresHomeless && !user.isHomeless) {
            return { isEligible: false, reasons: ["무주택 요건 미달 (유주택자 1순위 제한)"] };
        }
        if (user.isHomeless) {
            reasons.push("무주택 세대 구성원 자격 충족");
        }

        return { isEligible: true, reasons };
    }

    private buildScoreComparison(notice: CheongyakAnnouncement, totalScore: number): string | undefined {
        if (notice.similarPreviousCutoffScore === undefined) {
            return undefined;
        }

        const diff = totalScore - notice.similarPreviousCutoffScore;
        if (diff >= 0) {
            return `지난 유사 공고 최저 당첨 가점(${notice.similarPreviousCutoffScore}점) 대비 +${diff}점 여유 (참고용)`;
        } else {
            return `지난 유사 공고 최저 당첨 가점(${notice.similarPreviousCutoffScore}점) 대비 ${diff}점 (참고용, 당첨 예측 아님)`;
        }
    }
}
