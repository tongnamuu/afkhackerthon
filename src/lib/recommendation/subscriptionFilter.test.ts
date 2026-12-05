import { describe, it, expect } from "vitest";
import { SubscriptionFilter, CheongyakAnnouncement, UserEligibility } from "./subscriptionFilter";

describe("@DisplayName: 청약 신청 가능 공고 필터링 서비스", () => {
    const mockAnnouncements: CheongyakAnnouncement[] = [
        {
            houseManageNo: "2024000456",
            pblancNo: "2024000456",
            houseName: "잠실 래미안 아이파크",
            houseType: "민영",
            rentSection: "분양",
            supplyRegion: "서울",
            regionCategory: "METROPOLITAN",
            regulatoryZone: "투기과열지구",
            penaltyDuration: "수도권 1년 (투기과열지구 1년)",
            subscriptionStartDate: "2026-12-01",
            subscriptionEndDate: "2026-12-31",
            minBankbookMonths: 24,
            requiresHouseholder: true,
            requiresHomeless: true,
            similarPreviousCutoffScore: 69,
            applyhomeNoticeUrl: "https://www.applyhome.co.kr/ai/aia/selectAPTLttotPblancDetail.do?houseManageNo=2024000456",
        },
        {
            houseManageNo: "2024000512",
            pblancNo: "2024000512",
            houseName: "동탄 레이크파크 자연앤 e편한세상",
            houseType: "민영",
            rentSection: "분양",
            supplyRegion: "경기 화성",
            regionCategory: "METROPOLITAN",
            regulatoryZone: "수도권 비규제지역",
            penaltyDuration: "수도권 1년",
            subscriptionStartDate: "2026-12-01",
            subscriptionEndDate: "2026-12-30",
            minBankbookMonths: 12,
            requiresHouseholder: false,
            requiresHomeless: false,
            similarPreviousCutoffScore: 54,
            applyhomeNoticeUrl: "https://www.applyhome.co.kr/ai/aia/selectAPTLttotPblancDetail.do?houseManageNo=2024000512",
        },
    ];

    it("test01: 세대주이고 무주택이며 청약통장 24개월 이상이면 투기과열지구와 비규제지역 모두 신청 가능해야 한다", () => {
        // arrange
        const filter = new SubscriptionFilter();
        const user: UserEligibility = {
            isHomeless: true,
            isHouseholder: true,
            bankbookMonths: 36,
            totalScore: 45,
        };

        // act
        const results = filter.filterEligibleAnnouncements(mockAnnouncements, user);

        // assert
        expect(results.length).toBe(2);
        expect(results.some((r) => r.houseName.includes("잠실"))).toBe(true);
        expect(results.some((r) => r.houseName.includes("동탄"))).toBe(true);
    });

    it("test02: 세대원이거나 유주택자이면 투기과열지구 공고는 제외되고 비규제 공고만 추천되어야 한다", () => {
        // arrange
        const filter = new SubscriptionFilter();
        const user: UserEligibility = {
            isHomeless: false,
            isHouseholder: false, // 세대원
            bankbookMonths: 24,
            totalScore: 20,
        };

        // act
        const results = filter.filterEligibleAnnouncements(mockAnnouncements, user);

        // assert
        expect(results.length).toBe(1);
        expect(results[0].houseName).toContain("동탄");
    });

    it("test03: 청약통장 가입기간이 충족되지 않으면 해당 공고는 제외되어야 한다", () => {
        // arrange
        const filter = new SubscriptionFilter();
        const user: UserEligibility = {
            isHomeless: true,
            isHouseholder: true,
            bankbookMonths: 6, // 12개월/24개월 미만
            totalScore: 10,
        };

        // act
        const results = filter.filterEligibleAnnouncements(mockAnnouncements, user);

        // assert
        expect(results.length).toBe(0);
    });

    it("test04: 기획안 예시 사례 3번(무주택, 세대주, 통장 153개월)은 투기과열지구 공고를 포함해 모두 신청 가능해야 한다", () => {
        // arrange
        const filter = new SubscriptionFilter();
        const user: UserEligibility = {
            isHomeless: true,
            isHouseholder: true,
            bankbookMonths: 153, // 12년 9개월
            totalScore: 33,
        };

        // act
        const results = filter.filterEligibleAnnouncements(mockAnnouncements, user);

        // assert
        expect(results.length).toBe(2);
        expect(results[0].houseName).toBe("잠실 래미안 아이파크");
    });
});
