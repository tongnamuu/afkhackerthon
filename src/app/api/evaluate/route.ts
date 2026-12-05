import { NextRequest, NextResponse } from "next/server";
import { CheongyakEvaluator, EvaluationInput } from "@/lib/evaluator/cheongyakEvaluator";
import { GeminiCheongyakService } from "@/lib/llm/geminiClient";
import { TRAP_PRESETS } from "@/lib/regulations/housingRules";

const evaluator = new CheongyakEvaluator();
const geminiService = new GeminiCheongyakService();

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const {
            mode, // "PRESET" | "TEXT" | "MANUAL"
            presetId,
            announcementText,
            situationText,
            manualInput,
        } = body;

        let finalInput: EvaluationInput;

        if (mode === "PRESET" && presetId) {
            const preset = TRAP_PRESETS.find((p) => p.id === presetId);
            if (!preset) {
                return NextResponse.json({ error: "존재하지 않는 프리셋입니다." }, { status: 400 });
            }
            // 프리셋에 따른 입력 데이터 매핑
            finalInput = mapPresetToInput(presetId);
        } else if (mode === "TEXT" && situationText) {
            const announcementDate = manualInput?.announcementDate || "2026-12-05";
            const parsed = await geminiService.parseSituation(situationText, announcementDate);
            finalInput = {
                announcementDate,
                region: manualInput?.region || "METROPOLITAN",
                birthDate: parsed.extractedInput.birthDate || "1994-01-01",
                isMarried: parsed.extractedInput.isMarried ?? false,
                marriageDate: parsed.extractedInput.marriageDate || null,
                isHouseholder: parsed.extractedInput.isHouseholder ?? true,
                hasOwnHouse: parsed.extractedInput.hasOwnHouse ?? false,
                parents: parsed.extractedInput.parents || [],
                bankbookJoinDate: parsed.extractedInput.bankbookJoinDate || "2018-01-01",
                spouseBankbookJoinDate: parsed.extractedInput.spouseBankbookJoinDate || null,
            };
        } else {
            // MANUAL
            finalInput = manualInput;
        }

        // 규칙 엔진으로 판정 및 가점 산출
        const result = evaluator.evaluate(finalInput);

        // 결과 설명은 규칙 행마다 정한 고정 문구(result.traps, result.summaryMessage)만 쓴다.
        // LLM은 결과에 숫자와 판단을 더하지 않는다 (기획안 ver3).
        return NextResponse.json({
            success: true,
            input: finalInput,
            result,
            effectiveDate: "2026-11-24",
        });
    } catch (error: any) {
        console.error("Evaluation API error:", error);
        return NextResponse.json(
            { error: "점검 중 오류가 발생했습니다.", details: error.message },
            { status: 500 }
        );
    }
}

/**
 * 6대 규칙 함정 프리셋 데이터 매핑
 */
function mapPresetToInput(presetId: string): EvaluationInput {
    switch (presetId) {
        case "trap-parent-home-duality":
            // 기획안 ver3 예시 사례: 33점 (무주택 6년 7개월 14 + 부양가족 0명 5 + 통장 12년 9개월 14)
            return {
                announcementDate: "2026-12-01",
                region: "METROPOLITAN",
                birthDate: "1990-04-15",
                isMarried: false,
                marriageDate: null,
                isHouseholder: true,
                hasOwnHouse: false,
                parents: [
                    {
                        relation: "FATHER",
                        age: 63, // 아버지 63세 소유 주택
                        hasHouse: true,
                        registeredSameAddressYears: 5,
                        continuousAbroadStayOver90Days: false,
                    },
                    {
                        relation: "MOTHER",
                        age: 61,
                        hasHouse: false,
                        registeredSameAddressYears: 5,
                        continuousAbroadStayOver90Days: false,
                    },
                ],
                bankbookJoinDate: "2014-03-01",
            };

        case "trap-age30-marriage-start":
            return {
                announcementDate: "2026-12-05",
                region: "METROPOLITAN",
                birthDate: "1996-03-15", // 만 30세 8개월
                isMarried: false,
                marriageDate: null,
                isHouseholder: true,
                hasOwnHouse: false,
                parents: [],
                bankbookJoinDate: "2016-03-01",
            };

        case "trap-parent-abroad-90days":
            return {
                announcementDate: "2026-12-05",
                region: "METROPOLITAN",
                birthDate: "1990-01-01",
                isMarried: false,
                marriageDate: null,
                isHouseholder: true,
                hasOwnHouse: false,
                parents: [
                    {
                        relation: "MOTHER",
                        age: 68,
                        hasHouse: false,
                        registeredSameAddressYears: 4,
                        continuousAbroadStayOver90Days: true, // 95일 체류
                    },
                ],
                bankbookJoinDate: "2018-01-01",
            };

        case "trap-spouse-bankbook-add":
            return {
                announcementDate: "2026-12-05",
                region: "METROPOLITAN",
                birthDate: "1988-01-01",
                isMarried: true,
                marriageDate: "2018-05-01",
                isHouseholder: true,
                hasOwnHouse: false,
                bankbookJoinDate: "2012-01-01", // 14년 (16점)
                spouseBankbookJoinDate: "2018-01-01", // 8년 (10점 -> 50% 5점이나 최대 3점)
            };

        case "trap-parent-not-head":
            return {
                announcementDate: "2026-12-05",
                region: "METROPOLITAN",
                birthDate: "1991-01-01",
                isMarried: false,
                marriageDate: null,
                isHouseholder: false, // 세대원!
                hasOwnHouse: false,
                parents: [
                    {
                        relation: "FATHER",
                        age: 66,
                        hasHouse: false,
                        registeredSameAddressYears: 10,
                        continuousAbroadStayOver90Days: false,
                    },
                ],
                bankbookJoinDate: "2015-01-01",
            };

        case "trap-early-marriage-calc":
            return {
                announcementDate: "2026-12-05",
                region: "METROPOLITAN",
                birthDate: "1995-05-01", // 만 31세
                isMarried: true,
                marriageDate: "2021-05-01", // 만 26세 때 혼인신고
                isHouseholder: true,
                hasOwnHouse: false,
                bankbookJoinDate: "2017-01-01",
            };

        default:
            return {
                announcementDate: "2026-12-05",
                region: "METROPOLITAN",
                birthDate: "1990-01-01",
                isMarried: false,
                marriageDate: null,
                isHouseholder: true,
                hasOwnHouse: false,
                bankbookJoinDate: "2018-01-01",
            };
    }
}
