import { NextRequest, NextResponse } from "next/server";
import { GeminiCheongyakService } from "@/lib/llm/geminiClient";

const geminiService = new GeminiCheongyakService();

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const { text } = body;

        if (!text || typeof text !== "string") {
            return NextResponse.json({ error: "공고문 텍스트를 입력해주세요." }, { status: 400 });
        }

        const parsed = await geminiService.parseAnnouncement(text);

        return NextResponse.json({
            success: true,
            data: parsed,
        });
    } catch (error: any) {
        console.error("Parse announcement API error:", error);
        return NextResponse.json(
            { error: "공고문 분석 중 오류가 발생했습니다.", details: error.message },
            { status: 500 }
        );
    }
}
