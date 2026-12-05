import { describe, it, expect } from "vitest";
import { GeminiCheongyakService } from "./geminiClient";

describe("@DisplayName: LLM 청약 파이프라인 및 추출 서비스", () => {
    it("test01: 공고문 텍스트에서 공고일과 지역 구분이 정상 추출되어야 한다", async () => {
        // arrange
        const service = new GeminiCheongyakService();
        const sampleText = "올림픽파크 포레온 입주자모집공고일 2026-11-20, 공급위치 서울특별시 강동구 둔촌동";

        // act
        const parsed = await service.parseAnnouncement(sampleText);

        // assert
        expect(parsed.announcementDate).toBe("2026-11-20");
        expect(parsed.region).toBe("METROPOLITAN");
    });

    it("test02: 사용자의 자연어 상황에서 부모 동거 및 유주택 슬롯이 정상 추출되어야 한다", async () => {
        // arrange
        const service = new GeminiCheongyakService();
        const sampleText = "저는 33세 미혼 무주택 세대주입니다. 65세 아버지가 집 1채를 갖고 계시고 4년 전부터 같은 등본에서 살고 있습니다.";

        // act
        const parsed = await service.parseSituation(sampleText, "2026-12-05");

        // assert
        expect(parsed.extractedInput.isHouseholder).toBe(true);
        expect(parsed.extractedInput.parents).toBeDefined();
        expect(parsed.extractedInput.parents?.[0]?.hasHouse).toBe(true);
    });

    it("test03: 국민임대나 행복주택 등 공공임대 공고는 isPublicRental 플래그와 안내 문구가 반환되어야 한다", async () => {
        // arrange
        const service = new GeminiCheongyakService();
        const sampleText = "하남풍산3단지 국민임대주택 예비입주자 모집공고일 2026-10-15 공급위치 경기도 하남시 덕풍동";

        // act
        const parsed = await service.parseAnnouncement(sampleText);

        // assert
        expect(parsed.isPublicRental).toBe(true);
        expect(parsed.publicRentalMessage).toContain("공공임대(국민임대 등)라 일반공급 가점제 점검 범위 밖입니다");
    });
});
