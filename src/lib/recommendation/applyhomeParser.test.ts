import { describe, it, expect } from "vitest";
import { parseApplyHomeListHtml, filterEligiblePrivateSubscriptions } from "./applyhomeParser";

const SAMPLE_HTML_FIXTURE = `
<table>
    <tbody>
        <!-- 1. 국민 분양주택 (공공분양 - 제외 대상) -->
        <tr data-pbno="2026000621" data-hmno="2026000621" data-honm="의정부법조타운지구 S1블록 공공분양주택">
            <td>경기</td>
            <td>국민</td>
            <td>분양주택</td>
            <td class="txt_l"><a href="#a" class="txt_l_a"><b>의정부법조타운지구 S1블록 공공분양주택</b></a></td>
            <td class="word_cut">남광토건</td>
            <td>031-528-2224</td>
            <td>2026-12-04</td>
            <td>2026-12-15 ~ 2026-12-18</td>
            <td>2027-01-06</td>
            <td>문의</td>
            <td>문의</td>
        </tr>

        <!-- 2. 경기 민영 분양주택 (접수 예정 - 대상) -->
        <tr data-pbno="2026000595" data-hmno="2026000595" data-honm="용인반도체클러스터 라온프라이빗 파크원">
            <td>경기</td>
            <td>민영</td>
            <td>분양주택</td>
            <td class="txt_l"><a href="#b" class="txt_l_b"><b>용인반도체클러스터 라온프라이빗 파크원</b></a></td>
            <td class="word_cut">라온건설</td>
            <td>1533-3262</td>
            <td>2026-12-04</td>
            <td>2026-12-14 ~ 2026-12-17</td>
            <td>2026-12-23</td>
            <td>문의</td>
            <td>문의</td>
        </tr>

        <!-- 3. 서울 민영 분양주택 (접수 중 - 대상) -->
        <tr data-pbno="2026000547" data-hmno="2026000547" data-honm="서초 롯데캐슬 아트팰리스">
            <td>서울</td>
            <td>민영</td>
            <td>분양주택</td>
            <td class="txt_l"><a href="#c" class="txt_l_c"><b>서초 롯데캐슬 아트팰리스</b></a></td>
            <td class="word_cut">롯데건설</td>
            <td>1588-0000</td>
            <td>2026-11-25</td>
            <td>2026-12-04 ~ 2026-12-07</td>
            <td>2026-12-15</td>
            <td>문의</td>
            <td>문의</td>
        </tr>

        <!-- 4. 부산 민영 분양주택 (접수 종료 - 제외 대상) -->
        <tr data-pbno="2026000400" data-hmno="2026000400" data-honm="부산 해운대 센텀 푸르지오">
            <td>부산</td>
            <td>민영</td>
            <td>분양주택</td>
            <td class="txt_l"><a href="#d" class="txt_l_d"><b>부산 해운대 센텀 푸르지오</b></a></td>
            <td class="word_cut">대우건설</td>
            <td>051-123-4567</td>
            <td>2026-11-01</td>
            <td>2026-11-10 ~ 2026-11-13</td>
            <td>2026-11-20</td>
            <td>문의</td>
            <td>문의</td>
        </tr>
    </tbody>
</table>
`;

describe("@DisplayName: 청약홈 크롤링 HTML 파서 및 민영 분양주택 필터링", () => {
    it("test01: 청약홈 테이블 HTML에서 4건의 공고를 정확하게 파싱해야 한다", () => {
        // arrange
        const html = SAMPLE_HTML_FIXTURE;

        // act
        const parsed = parseApplyHomeListHtml(html);

        // assert
        expect(parsed).toHaveLength(4);
        expect(parsed[0].houseName).toBe("의정부법조타운지구 S1블록 공공분양주택");
        expect(parsed[0].houseType).toBe("국민");
        expect(parsed[0].rentType).toBe("분양주택");
        expect(parsed[0].rceptBgnde).toBe("2026-12-15");
        expect(parsed[0].rceptEndde).toBe("2026-12-18");

        expect(parsed[1].houseName).toBe("용인반도체클러스터 라온프라이빗 파크원");
        expect(parsed[1].houseType).toBe("민영");
        expect(parsed[1].regionName).toBe("경기");
        expect(parsed[1].detailUrl).toContain("houseManageNo=2026000595&pblancNo=2026000595");
    });

    it("test02: 기준일(2026-12-05) 기준 민영 분양주택 중 접수 중/접수 예정인 공고만 필터링해야 한다", () => {
        // arrange
        const html = SAMPLE_HTML_FIXTURE;
        const parsed = parseApplyHomeListHtml(html);
        const todayStr = "2026-12-05";

        // act
        const filtered = filterEligiblePrivateSubscriptions(parsed, {
            todayStr,
            isHomeless: true,
            isHouseholder: true,
            bankbookMonths: 153, // 12년 9개월
            totalScore: 33,
        });

        // assert
        // 국민주택(의정부) 제외, 접수종료(부산) 제외 -> 용인, 서초 2건만 선정
        expect(filtered).toHaveLength(2);

        // 서초: 2026-12-04 ~ 2026-12-07 (오늘 12-05는 접수 중)
        const seocho = filtered.find((i) => i.houseName.includes("서초"));
        expect(seocho).toBeDefined();
        expect(seocho?.statusBadge).toBe("접수 중");
        expect(seocho?.regionCategory).toBe("수도권");
        expect(seocho?.penaltyDescription).toContain("수도권 1년");

        // 용인: 2026-12-14 ~ 2026-12-17 (오늘 12-05는 접수 예정)
        const yongin = filtered.find((i) => i.houseName.includes("용인"));
        expect(yongin).toBeDefined();
        expect(yongin?.statusBadge).toBe("접수 예정");
        expect(yongin?.regionCategory).toBe("수도권");
        expect(yongin?.penaltyDescription).toContain("수도권 1년");
    });
});
