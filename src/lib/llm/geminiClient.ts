import { GoogleGenAI } from "@google/genai";
import { EvaluationInput, EvaluationResult } from "../evaluator/cheongyakEvaluator";

export interface ParsedAnnouncement {
    announcementName: string;
    announcementDate: string; // YYYY-MM-DD
    region: "METROPOLITAN" | "NON_METROPOLITAN" | "DEPRESSED_AREA";
    regionText: string;
    supplyType: string;
    confidence: number;
    isPublicRental?: boolean;
    publicRentalMessage?: string;
}

export interface ClarificationQuestion {
    id: string;
    question: string;
    targetField: string;
    options: { label: string; value: any }[];
    hint: string;
}

export interface ParsedSituation {
    extractedInput: Partial<EvaluationInput>;
    missingClarifications: ClarificationQuestion[];
    identifiedTrapsSummary?: string;
    rawUnderstanding: string;
}

export class GeminiCheongyakService {
    private client: GoogleGenAI | null = null;
    private apiKey: string | undefined;

    constructor() {
        this.apiKey = process.env.GEMINI_API_KEY;
        if (this.apiKey) {
            this.client = new GoogleGenAI({ apiKey: this.apiKey });
        }
    }

    // 1. Public Methods (핵심 비즈니스 로직)

    /**
     * 입주자모집공고문 텍스트에서 공고일, 지역구분, 단지명 등 핵심 정보 추출
     */
    public async parseAnnouncement(text: string): Promise<ParsedAnnouncement> {
        if (!this.client || !this.apiKey) {
            return this.fallbackParseAnnouncement(text);
        }

        try {
            const prompt = `
당신은 대한민국 주택청약 전문가입니다. 아래 입주자모집공고문 텍스트에서 4가지 핵심 정보를 추출하세요:
1. 입주자모집공고일 (반드시 YYYY-MM-DD 포맷)
2. 지역 구분: 서울/경기/인천 등 수도권이면 "METROPOLITAN", 지방/비수도권이면 "NON_METROPOLITAN", 미분양 위축지역이면 "DEPRESSED_AREA"
3. 단지명 (예: 하남풍산3, 올림픽파크 포레온 등)
4. 공급 유형: 일반공급 분양인지, 아니면 국민임대/행복주택/청년매입임대/영구임대/공공임대 등 공공임대 유형인지 파악
5. isPublicRental: 국민임대, 행복주택, 매입임대, 공공임대, 장기전세 등에 해당하면 true, 민영/공공 일반분양이면 false

반드시 아래 JSON 형식으로만 응답하세요:
{
  "announcementName": "단지명",
  "announcementDate": "YYYY-MM-DD",
  "region": "METROPOLITAN" | "NON_METROPOLITAN" | "DEPRESSED_AREA",
  "regionText": "수도권 (서울/경기/인천)",
  "supplyType": "일반공급" 또는 "국민임대" 등,
  "isPublicRental": boolean,
  "confidence": 0.95
}

[공고문 텍스트]:
${text.slice(0, 4000)}
`;

            const response = await this.client.models.generateContent({
                model: "gemini-2.5-flash",
                contents: prompt,
                config: {
                    responseMimeType: "application/json",
                    temperature: 0.1,
                },
            });

            const contentText = response.text || "{}";
            const parsed = JSON.parse(contentText);
            const isRental = parsed.isPublicRental || 
                /국민임대|행복주택|매입임대|영구임대|장기전세|공공임대/i.test(parsed.supplyType || "") ||
                /국민임대|행복주택|매입임대|영구임대|장기전세|공공임대/i.test(parsed.announcementName || "");

            return {
                announcementName: parsed.announcementName || "청약 단지 공고",
                announcementDate: parsed.announcementDate || "2026-12-05",
                region: parsed.region || "METROPOLITAN",
                regionText: parsed.regionText || "수도권 (서울/경기/인천)",
                supplyType: parsed.supplyType || (isRental ? "공공임대" : "일반공급"),
                confidence: parsed.confidence || 0.9,
                isPublicRental: isRental,
                publicRentalMessage: isRental ? "이 공고는 공공임대(국민임대 등)라 일반공급 가점제 점검 범위 밖입니다. 소득·자산 기준과 순위는 공고문과 마이홈에서 확인하세요" : undefined,
            };
        } catch (error) {
            console.warn("LLM announcement parse failed, using fallback rule parser:", error);
            return this.fallbackParseAnnouncement(text);
        }
    }

    /**
     * 사용자의 자연어 상황 서술에서 청약 가점 및 무주택 판정에 필요한 입력값(슬롯) 추출
     * 결과가 갈리는 정보(부모 나이, 동거 기간, 부모 유주택, 해외 체류 90일)가 모호하면 질문 리스트 생성
     */
    public async parseSituation(text: string, announcementDate: string = "2026-12-05"): Promise<ParsedSituation> {
        if (!this.client || !this.apiKey) {
            return this.fallbackParseSituation(text, announcementDate);
        }

        try {
            const prompt = `
당신은 대한민국 청약 가점 및 부적격 사전 진단 전문가입니다.
2026-11-24 시행 「주택공급에 관한 규칙」에 따라 사용자의 상황 서술에서 아래 항목들을 추출하고, 
결과가 갈리는 핵심 정보(부모 나이, 부모 유주택 여부, 등본 동거 3년 여부, 해외 90일 체류)가 누락되었다면
사용자에게 되물을 확인 질문(missingClarifications)을 작성하세요.

[기준 입주자모집공고일]: ${announcementDate}

[사용자 상황 설명]:
${text}

추출할 필드:
- birthDate: "YYYY-MM-DD" (사용자가 만 나이를 적었다면 공고일 기준으로 생년월일 역산하여 YYYY-01-01 등으로 설정)
- isMarried: boolean
- marriageDate: "YYYY-MM-DD" (기혼인 경우, 만약 만 30세 이전 혼인 여부가 중요하므로 파악)
- isHouseholder: boolean (세대주 여부)
- hasOwnHouse: boolean (본인 유주택 여부)
- parents: array of { relation: "FATHER"|"MOTHER", age: number, hasHouse: boolean, registeredSameAddressYears: number, continuousAbroadStayOver90Days: boolean }
- bankbookJoinDate: "YYYY-MM-DD" (청약통장 가입일 또는 경과년수로부터 역산)
- spouseBankbookJoinDate: "YYYY-MM-DD" (배우자 통장 가입일)

JSON 형식으로 응답하세요:
{
  "extractedInput": {
    "birthDate": "1994-01-01",
    "isMarried": false,
    "marriageDate": null,
    "isHouseholder": true,
    "hasOwnHouse": false,
    "parents": [
      {
        "relation": "FATHER",
        "age": 65,
        "hasHouse": true,
        "registeredSameAddressYears": 4,
        "continuousAbroadStayOver90Days": false
      }
    ],
    "bankbookJoinDate": "2019-01-01"
  },
  "missingClarifications": [
    {
      "id": "q1",
      "question": "부모님이 소유하신 주택이 있나요?",
      "targetField": "parents.hasHouse",
      "options": [{"label": "무주택 (집 없음)", "value": false}, {"label": "유주택 (집 1채 이상)", "value": true}],
      "hint": "부모님이 만 60세 이상이더라도 유주택인 경우 부양가족 가점에서 제외되는 핵심 함정이 있습니다."
    }
  ],
  "identifiedTrapsSummary": "부모님 유주택 시 부양가족 제외 함정 감지",
  "rawUnderstanding": "사용자는 만 32세 미혼 세대주이며 만 65세 유주택 아버지와 4년 동거 중임"
}
`;

            const response = await this.client.models.generateContent({
                model: "gemini-2.5-flash",
                contents: prompt,
                config: {
                    responseMimeType: "application/json",
                    temperature: 0.1,
                },
            });

            const contentText = response.text || "{}";
            const parsed = JSON.parse(contentText);

            return {
                extractedInput: parsed.extractedInput || {},
                missingClarifications: parsed.missingClarifications || [],
                identifiedTrapsSummary: parsed.identifiedTrapsSummary,
                rawUnderstanding: parsed.rawUnderstanding || text,
            };
        } catch (error) {
            console.warn("LLM situation parse failed, using fallback rule parser:", error);
            return this.fallbackParseSituation(text, announcementDate);
        }
    }

    /**
     * 규칙 엔진이 계산한 평가 결과(점수, 함정 경고, 조문)를 바탕으로 사용자 맞춤형 해설 생성
     */
    public async explainResults(result: EvaluationResult, originalText?: string): Promise<string> {
        if (!this.client || !this.apiKey) {
            return this.fallbackExplainResults(result);
        }

        try {
            const prompt = `
당신은 대한민국 청약 부적격 사전 점검관입니다.
규칙 엔진이 주택공급에 관한 규칙(2026-11-24 시행)에 따라 정밀 판정한 아래 결과를 사용자가 알기 쉽게 3~4문장의 깔끔한 한글 브리핑으로 해설해주세요.

[규칙 엔진 판정 결과]:
- 무주택 인정 여부: ${result.isHomeless ? "무주택 인정 (적격)" : "유주택자 (부적격 또는 1순위 가점 배제)"}
- 무주택기간 점수: ${result.scores.homelessScore}점 (${result.homelessYears}년 인정)
- 부양가족 점수: ${result.scores.dependentsScore}점 (인정: ${result.recognizedDependentsCount}명, 제외: ${result.excludedDependentsCount}명)
- 청약통장 점수: ${result.scores.bankbookScore}점 (본인: ${result.scores.bankbookMainScore}점, 배우자 가산: ${result.scores.bankbookSpouseScore}점)
- 총 가점: ${result.scores.totalScore}점 / 84점 만점
- 부적격 위험 경고:
${result.traps.map((t) => `  * [${t.level}] ${t.title}: ${t.description}`).join("\n")}
- 부적격 시 청약 제한 불이익: ${result.penaltyDescription}

[원문 상황]: ${originalText || "상황 입력 없음"}

작성 가이드:
1. 가장 중요한 위험 함정(특히 부모 유주택으로 인한 부양가족 탈락, 30세 미만 0점, 등본 3년 미만, 해외체류 90일 등)이 있다면 첫머리에서 즉시 짚어주세요.
2. 청약홈(Applyhome)에 입력할 때 실제로 어떤 숫자를 넣어야 부적격을 피할 수 있는지 구체적으로 안내하세요.
3. 정중하고 전문적이면서도 알기 쉽게 설명하세요.
`;

            const response = await this.client.models.generateContent({
                model: "gemini-2.5-flash",
                contents: prompt,
                config: {
                    temperature: 0.3,
                },
            });

            return response.text || this.fallbackExplainResults(result);
        } catch (error) {
            console.warn("LLM explanation failed, using fallback explanation:", error);
            return this.fallbackExplainResults(result);
        }
    }

    // 2. Private Methods (Fallback 규칙 및 내부 헬퍼)

    private fallbackParseAnnouncement(text: string): ParsedAnnouncement {
        // 정규식 기반 폴백 추출기
        let date = "2026-12-05";
        const dateMatch = text.match(/(\d{4})[.-](\d{1,2})[.-](\d{1,2})/);
        if (dateMatch) {
            const y = dateMatch[1];
            const m = dateMatch[2].padStart(2, "0");
            const d = dateMatch[3].padStart(2, "0");
            date = `${y}-${m}-${d}`;
        }

        let region: "METROPOLITAN" | "NON_METROPOLITAN" | "DEPRESSED_AREA" = "METROPOLITAN";
        if (text.includes("위축지역")) {
            region = "DEPRESSED_AREA";
        } else if (text.includes("지방") || text.includes("부산") || text.includes("대구") || text.includes("광주") || text.includes("대전") || text.includes("울산") || text.includes("강원") || text.includes("충남") || text.includes("전남") || text.includes("경북") || text.includes("경남") || text.includes("제주")) {
            region = "NON_METROPOLITAN";
        }

        // 공공임대 키워드 검사 (하남풍산3 국민임대, 서울 청년매입임대, 행복주택 등)
        const isPublicRental = /국민임대|행복주택|매입임대|영구임대|장기전세|공공임대/i.test(text);
        let name = "청약 입주자모집공고 (추출)";
        if (text.includes("하남풍산")) name = "하남풍산3 국민임대 예비입주자 모집";
        else if (text.includes("청년매입임대")) name = "서울 청년매입임대 예비입주자 모집";

        return {
            announcementName: name,
            announcementDate: date,
            region,
            regionText: region === "METROPOLITAN" ? "수도권 (서울/경기/인천)" : "수도권 밖",
            supplyType: isPublicRental ? "공공임대" : "일반공급",
            confidence: 0.75,
            isPublicRental,
            publicRentalMessage: isPublicRental ? "이 공고는 공공임대(국민임대 등)라 일반공급 가점제 점검 범위 밖입니다. 소득·자산 기준과 순위는 공고문과 마이홈에서 확인하세요" : undefined,
        };
    }

    private fallbackParseSituation(text: string, announcementDate: string): ParsedSituation {
        // 규칙 기반 슬롯 추출
        const hasParent = text.includes("부모") || text.includes("아버지") || text.includes("어머니") || text.includes("아빠") || text.includes("엄마");
        const hasHouseInFamily = text.includes("유주택") || text.includes("집 1채") || text.includes("아파트 1채") || text.includes("집이 있");
        const isHead = text.includes("세대주") && !text.includes("세대원");
        const isMarried = text.includes("기혼") || text.includes("결혼") || text.includes("아내") || text.includes("남편") || text.includes("배우자");

        const missing: ClarificationQuestion[] = [];

        if (hasParent && !text.includes("세") && !text.includes("살")) {
            missing.push({
                id: "parentAge",
                question: "부모님의 만 나이는 어떻게 되시나요?",
                targetField: "parents.0.age",
                options: [
                    { label: "만 60세 이상", value: 65 },
                    { label: "만 60세 미만", value: 58 },
                ],
                hint: "만 60세 이상 직계존속의 소유 주택은 무주택으로 인정(제53조 제6호)받을 수 있습니다.",
            });
        }

        if (hasParent && !text.includes("년") && !text.includes("개월")) {
            missing.push({
                id: "residencePeriod",
                question: "부모님과 같은 주민등록등본에 계속 등재된 기간이 3년 이상인가요?",
                targetField: "parents.0.registeredSameAddressYears",
                options: [
                    { label: "3년 이상 계속 동거", value: 4 },
                    { label: "3년 미만", value: 2 },
                ],
                hint: "직계존속은 공고일 기준 최근 3년 이상 계속 동일 등본에 등재되어야 부양가족으로 인정됩니다.",
            });
        }

        return {
            extractedInput: {
                announcementDate,
                birthDate: "1994-01-01",
                isMarried,
                isHouseholder: isHead,
                hasOwnHouse: false,
                bankbookJoinDate: "2019-01-01",
                parents: hasParent
                    ? [
                          {
                              relation: "FATHER",
                              age: text.includes("65") ? 65 : text.includes("63") ? 63 : 62,
                              hasHouse: hasHouseInFamily,
                              registeredSameAddressYears: text.includes("3년") || text.includes("4년") ? 4 : 2,
                              continuousAbroadStayOver90Days: text.includes("95일") || text.includes("해외"),
                          },
                      ]
                    : [],
            },
            missingClarifications: missing,
            rawUnderstanding: text,
        };
    }

    private fallbackExplainResults(result: EvaluationResult): string {
        const parts: string[] = [];
        if (result.isHomeless) {
            parts.push(`입주자모집공고일 기준 무주택 자격이 인정되며, 무주택기간은 ${result.homelessYears}년(${result.scores.homelessScore}점)입니다.`);
        } else {
            parts.push("유주택자로 판정되어 일반공급 1순위 무주택 가점 대상에서 제외됩니다.");
        }

        const dangerTraps = result.traps.filter((t) => t.level === "DANGER");
        if (dangerTraps.length > 0) {
            parts.push(`★주의: ${dangerTraps[0].title} (${dangerTraps[0].description})`);
            parts.push(`부적격으로 잘못 신청하여 당첨될 경우 ${result.penaltyDescription} 조치가 적용됩니다.`);
        } else {
            parts.push(`부양가족 ${result.recognizedDependentsCount}명(${result.scores.dependentsScore}점), 청약통장(${result.scores.bankbookScore}점)으로 총 예상 가점은 ${result.scores.totalScore}점(84점 만점)입니다.`);
        }

        return parts.join("\n\n");
    }
}
