/**
 * 브라우저 클라이언트 전용 PDF 텍스트 추출기
 * pdfjs-dist를 사용하여 서버 부하 및 Vercel 페이로드 제한 없이 클라이언트에서 직접 파싱합니다.
 */

export interface PdfExtractionResult {
    fullText: string;
    sampledText: string;
    totalPages: number;
    isPublicRental: boolean;
    publicRentalMessage?: string;
}

export async function extractTextFromPdf(
    file: File,
    onProgress?: (progress: number, total: number) => void
): Promise<PdfExtractionResult> {
    const arrayBuffer = await file.arrayBuffer();

    // pdfjs-dist 동적 로드 (SSR 오류 방지)
    const pdfjs = await import("pdfjs-dist");

    // Worker 설정 (CDN worker 경로 또는 표준 worker)
    if (!pdfjs.GlobalWorkerOptions.workerSrc) {
        pdfjs.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjs.version}/pdf.worker.min.mjs`;
    }

    const loadingTask = pdfjs.getDocument({
        data: new Uint8Array(arrayBuffer),
        cMapUrl: `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjs.version}/cmaps/`,
        cMapPacked: true,
    });

    const pdf = await loadingTask.promise;
    const totalPages = pdf.numPages;
    const pageTexts: { page: number; text: string }[] = [];

    let totalChars = 0;

    for (let i = 1; i <= totalPages; i++) {
        if (onProgress) {
            onProgress(i, totalPages);
        }
        const page = await pdf.getPage(i);
        const textContent = await page.getTextContent();
        const text = textContent.items
            .map((item: any) => item.str || "")
            .join(" ")
            .trim();

        if (text) {
            pageTexts.push({ page: i, text });
            totalChars += text.length;
        }
    }

    // 텍스트가 거의 없는 스캔 PDF인 경우 에러
    if (totalChars < 50) {
        throw new Error("글자를 읽을 수 없는 PDF입니다. 공고문 글을 복사해 붙여넣어 주세요.");
    }

    const fullText = pageTexts.map((p) => `[Page ${p.page}]\n${p.text}`).join("\n\n");

    // 공공임대 키워드 검사 (국민임대, 행복주택, 매입임대, 공공임대, 영구임대, 장기전세)
    const publicRentalKeywords = [
        "국민임대",
        "행복주택",
        "청년매입임대",
        "매입임대",
        "영구임대",
        "장기전세",
        "공공임대주택",
        "예비입주자 모집공고",
    ];

    const isPublicRental = publicRentalKeywords.some((keyword) => fullText.includes(keyword));

    let publicRentalMessage: string | undefined;
    if (isPublicRental) {
        publicRentalMessage =
            "이 공고는 공공임대(국민임대 등)라 일반공급 가점제 점검 범위 밖입니다. 소득·자산 기준과 순위는 공고문과 마이홈에서 확인하세요.";
    }

    // 대용량 문서인 경우 LLM 토큰 제한을 고려하여 핵심 키워드 포함 페이지 우선 샘플링 (약 1.5만자 이내)
    let sampledText = fullText;
    if (fullText.length > 15000) {
        const priorityKeywords = [
            "모집공고일",
            "공급위치",
            "공급규모",
            "공급유형",
            "주택관리번호",
            "일반공급",
            "가점제",
            "신청자격",
            "1순위",
            "국민임대",
            "행복주택",
            "매입임대",
        ];

        const selectedPages = new Set<number>();
        // 1) 앞 3페이지와 마지막 2페이지 기본 포함
        for (let i = 1; i <= Math.min(3, totalPages); i++) selectedPages.add(i);
        for (let i = Math.max(1, totalPages - 1); i <= totalPages; i++) selectedPages.add(i);

        // 2) 우선순위 키워드가 있는 페이지 포함
        for (const pt of pageTexts) {
            if (priorityKeywords.some((kw) => pt.text.includes(kw))) {
                selectedPages.add(pt.page);
                if (selectedPages.size >= 12) break; // 최대 12페이지 발췌
            }
        }

        const sortedPages = Array.from(selectedPages).sort((a, b) => a - b);
        sampledText = sortedPages
            .map((p) => {
                const found = pageTexts.find((pt) => pt.page === p);
                return `[발췌 Page ${p}]\n${found ? found.text : ""}`;
            })
            .join("\n\n");
    }

    return {
        fullText,
        sampledText,
        totalPages,
        isPublicRental,
        publicRentalMessage,
    };
}
