export interface ApplyHomeRawItem {
    pblancNo: string;
    houseManageNo: string;
    houseName: string;
    regionName: string;
    houseType: string; // "민영" | "국민"
    rentType: string; // "분양주택" | "임대주택"
    rcritPblancDe: string;
    rceptBgnde: string;
    rceptEndde: string;
    przwnerPresnatnDe: string;
    detailUrl: string;
}

export interface RecommendedSubscription {
    pblancNo: string;
    houseManageNo: string;
    houseName: string;
    regionName: string;
    regionCategory: "수도권" | "비수도권";
    houseType: string;
    rentType: string;
    rcritPblancDe: string;
    rceptBgnde: string;
    rceptEndde: string;
    rceptPeriod: string;
    przwnerPresnatnDe: string;
    statusBadge: "접수 중" | "접수 예정";
    penaltyDescription: string;
    detailUrl: string;
    eligibilityReason: string;
}

export interface UserEvaluationContext {
    todayStr?: string;
    isHomeless: boolean;
    isHouseholder: boolean;
    bankbookMonths: number;
    totalScore: number;
}

/**
 * 청약홈 APT 분양정보 HTML 목록에서 각 공고 행을 파싱
 */
export function parseApplyHomeListHtml(html: string): ApplyHomeRawItem[] {
    const items: ApplyHomeRawItem[] = [];

    // <tr data-pbno="..." data-hmno="..." data-honm="..."> 패턴 탐색
    const trRegex = /<tr\s+[^>]*data-pbno="([^"]+)"[^>]*data-hmno="([^"]+)"[^>]*data-honm="([^"]+)"[^>]*>([\s\S]*?)<\/tr>/gi;
    let match: RegExpExecArray | null;

    while ((match = trRegex.exec(html)) !== null) {
        const pblancNo = match[1].trim();
        const houseManageNo = match[2].trim();
        const attrHouseName = match[3].trim();
        const trBody = match[4];

        // <td> 태그들 추출
        const tdMatches = [...trBody.matchAll(/<td(?:\s+[^>]*)?>([\s\S]*?)<\/td>/gi)];
        const cleanTds = tdMatches.map((m) =>
            m[1].replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").trim()
        );

        if (cleanTds.length < 9) {
            continue;
        }

        const regionName = cleanTds[0] || "";
        const houseType = cleanTds[1] || "";
        const rentType = cleanTds[2] || "";
        const houseName = attrHouseName || cleanTds[3] || "";
        const rcritPblancDe = cleanTds[6] || "";
        const rceptPeriodRaw = cleanTds[7] || "";
        const przwnerPresnatnDe = cleanTds[8] || "";

        let rceptBgnde = "";
        let rceptEndde = "";
        if (rceptPeriodRaw.includes("~")) {
            const parts = rceptPeriodRaw.split("~").map((s) => s.trim());
            rceptBgnde = parts[0] || "";
            rceptEndde = parts[1] || "";
        } else {
            rceptBgnde = rceptPeriodRaw;
            rceptEndde = rceptPeriodRaw;
        }

        const detailUrl = `https://www.applyhome.co.kr/ai/aia/selectAPTLttotPblancDetail.do?houseManageNo=${houseManageNo}&pblancNo=${pblancNo}`;

        items.push({
            pblancNo,
            houseManageNo,
            houseName,
            regionName,
            houseType,
            rentType,
            rcritPblancDe,
            rceptBgnde,
            rceptEndde,
            przwnerPresnatnDe,
            detailUrl,
        });
    }

    return items;
}

/**
 * 사용자 가점 자격 및 청약홈 기준일에 따른 일반공급 가점제 민영 분양주택 추천 필터
 */
export function filterEligiblePrivateSubscriptions(
    rawItems: ApplyHomeRawItem[],
    context: UserEvaluationContext
): RecommendedSubscription[] {
    const today = context.todayStr || new Date().toISOString().slice(0, 10);
    const results: RecommendedSubscription[] = [];

    for (const item of rawItems) {
        // 1) 오직 '민영' 주택만 가점제 적용 대상 (국민주택, 공공임대 제외)
        if (item.houseType !== "민영") {
            continue;
        }

        // 2) '분양주택'만 (임대주택 제외)
        if (!item.rentType.includes("분양")) {
            continue;
        }

        // 3) 청약기간 끝 날짜가 오늘 이후 (접수 중이거나 접수 예정)
        if (!item.rceptEndde || item.rceptEndde < today) {
            continue;
        }

        // 4) 수도권 / 비수도권 분류
        const isMetropolitan = ["서울", "경기", "인천"].some((m) => item.regionName.includes(m));
        const regionCategory = isMetropolitan ? "수도권" : "비수도권";

        // 5) 사용자 청약통장 및 가점 자격 필터 (일반공급 1순위 조건)
        const requiredBankbookMonths = isMetropolitan ? 12 : 6;
        if (context.bankbookMonths < requiredBankbookMonths) {
            continue;
        }

        // 6) 접수 상태 배지
        let statusBadge: "접수 중" | "접수 예정" = "접수 예정";
        if (item.rceptBgnde <= today && today <= item.rceptEndde) {
            statusBadge = "접수 중";
        }

        // 7) 부적격 시 불이익 기간 (제58조 제3항)
        const penaltyDescription = isMetropolitan
            ? "수도권 1년간 다른 분양주택 입주자 선정 제한 (제58조 제3항)"
            : "비수도권 6개월간 다른 분양주택 입주자 선정 제한 (제58조 제3항)";

        results.push({
            pblancNo: item.pblancNo,
            houseManageNo: item.houseManageNo,
            houseName: item.houseName,
            regionName: item.regionName,
            regionCategory,
            houseType: item.houseType,
            rentType: item.rentType,
            rcritPblancDe: item.rcritPblancDe,
            rceptBgnde: item.rceptBgnde,
            rceptEndde: item.rceptEndde,
            rceptPeriod: `${item.rceptBgnde} ~ ${item.rceptEndde}`,
            przwnerPresnatnDe: item.przwnerPresnatnDe,
            statusBadge,
            penaltyDescription,
            detailUrl: item.detailUrl,
            eligibilityReason: `통장 가입기간 기준 일반공급 가점제 신청 대상 (내 가점 ${context.totalScore}점)`,
        });
    }

    return results;
}
