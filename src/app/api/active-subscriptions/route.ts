import { NextRequest, NextResponse } from "next/server";
import {
    parseApplyHomeListHtml,
    filterEligiblePrivateSubscriptions,
} from "@/lib/recommendation/applyhomeParser";

export const preferredRegion = "icn1";

function getKstDateTimeString(): string {
    const now = new Date();
    // UTC+9 계산
    const utc = now.getTime() + now.getTimezoneOffset() * 60000;
    const kst = new Date(utc + 9 * 3600000);
    const yyyy = kst.getFullYear();
    const mm = String(kst.getMonth() + 1).padStart(2, "0");
    const dd = String(kst.getDate()).padStart(2, "0");
    const hh = String(kst.getHours()).padStart(2, "0");
    const min = String(kst.getMinutes()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd} ${hh}:${min}`;
}

export async function POST(req: NextRequest) {
    try {
        const body = await req.json().catch(() => ({}));
        const userContext = {
            todayStr: new Date().toISOString().slice(0, 10),
            isHomeless: Boolean(body.isHomeless ?? true),
            isHouseholder: Boolean(body.isHouseholder ?? true),
            bankbookMonths: Number(body.bankbookMonths ?? 153),
            totalScore: Number(body.totalScore ?? 33),
        };

        const listUrl = "https://www.applyhome.co.kr/ai/aia/selectAPTLttotPblancListView.do";
        const res = await fetch(listUrl, {
            method: "GET",
            headers: {
                "User-Agent":
                    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
                Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            },
            next: { revalidate: 3600 },
        });

        if (!res.ok) {
            console.warn(`청약홈 목록 조회 실패: status ${res.status}`);
            return NextResponse.json({
                success: true,
                announcements: [],
                eligibleCount: 0,
                noticeStandardText: "",
            });
        }

        const html = await res.text();
        const rawItems = parseApplyHomeListHtml(html);

        if (!rawItems || rawItems.length === 0) {
            return NextResponse.json({
                success: true,
                announcements: [],
                eligibleCount: 0,
                noticeStandardText: "",
            });
        }

        const eligibleAnnouncements = filterEligiblePrivateSubscriptions(rawItems, userContext);
        const kstTime = getKstDateTimeString();
        const noticeStandardText = `청약홈, ${kstTime} 기준`;

        return NextResponse.json({
            success: true,
            source: "청약홈",
            noticeStandardText,
            eligibleCount: eligibleAnnouncements.length,
            announcements: eligibleAnnouncements,
        });
    } catch (error) {
        console.error("청약홈 크롤링 중 오류:", error);
        return NextResponse.json({
            success: true,
            announcements: [],
            eligibleCount: 0,
            noticeStandardText: "",
        });
    }
}
