/**
 * 2026-11-24 시행 「주택공급에 관한 규칙」(국토교통부령) 핵심 규정 및 법령 지식베이스
 */

export interface LegalClause {
    id: string;
    title: string;
    lawName: string;
    clause: string;
    effectiveDate: string;
    summary: string;
    fullText: string;
    pitfallNote?: string;
}

export const LEGAL_CLAUSES: Record<string, LegalClause> = {
    HOMESLESS_CALC_START: {
        id: "HOMESLESS_CALC_START",
        title: "무주택기간 산정 기산점",
        lawName: "주택공급에 관한 규칙",
        clause: "별표 1 제1호 가목 3)",
        effectiveDate: "2026-11-24",
        summary: "무주택기간은 만 30세가 된 날부터 계산하되, 만 30세 미만에 혼인한 경우에는 혼인신고일부터 기산합니다.",
        fullText: "입주자모집공고일 현재 무주택세대구성원 전원이 주택을 소유하지 아니한 기간을 계산하되, 청약신청자가 만 30세가 되는 날부터 계속하여 무주택인 기간으로 한다. 다만, 만 30세 미만에 혼인(법률혼)한 경우에는 「가족관계의 등록 등에 관한 법률」에 따른 혼인관계증명서에 혼인신고일로 등재된 날부터 무주택기간을 기산한다.",
        pitfallNote: "만 30세 전에 미혼인 상태의 무주택기간은 전혀 인정되지 않습니다. 또한 혼인 전 주택을 처분한 적이 있다면 처분일과 혼인일 중 늦은 날부터 기산됩니다."
    },
    PARENT_HOME_HOMELESS_EXCEPTION: {
        id: "PARENT_HOME_HOMELESS_EXCEPTION",
        title: "60세 이상 직계존속 주택 소유 시 무주택 인정",
        lawName: "주택공급에 관한 규칙",
        clause: "제53조 제6호",
        effectiveDate: "2026-11-24",
        summary: "60세 이상의 직계존속(배우자의 직계존속 포함)이 주택 또는 분양권등을 소유하고 있는 경우 무주택으로 인정합니다.",
        fullText: "60세 이상의 직계존속(배우자의 직계존속을 포함한다)이 주택 또는 분양권등을 소유하고 있는 경우. 다만, 공공임대주택, 분양전환공공임대주택, 노부모부양 특별공급 등 특정 유형 청약 시에는 소유자로 봅니다.",
        pitfallNote: "일반공급 청약 시 신청자의 '무주택 여부' 판정에서는 집이 없는 것으로 보아 무주택 자격을 얻을 수 있습니다."
    },
    PARENT_HOME_DEPENDENT_EXCLUSION: {
        id: "PARENT_HOME_DEPENDENT_EXCLUSION",
        title: "부모 유주택 시 부양가족 제외 (핵심 함정)",
        lawName: "주택공급에 관한 규칙",
        clause: "별표 1 제1호 나목 2), 라목",
        effectiveDate: "2026-11-24",
        summary: "직계존속과 그 배우자 중 한 명이라도 주택을 소유한 경우 두 사람 모두 부양가족 점수에서 전원 제외됩니다.",
        fullText: "기본점수는 5점으로 하되, 부양가족 1명마다 5점을 가산한다. 청약신청자의 직계존속(배우자의 직계존속을 포함한다)은 청약신청자가 입주자모집공고일 현재 세대주인 경우로서 입주자모집공고일을 기준으로 최근 3년 이상 계속하여 청약신청자 또는 그 배우자와 같은 주민등록표등본에 등재되어 있는 경우에 한정하여 부양가족으로 본다. 다만, 직계존속과 그 배우자 중 어느 한 사람이라도 주택(분양권등 포함)을 소유하고 있는 경우에는 직계존속과 그 배우자 모두 부양가족으로 보지 아니한다.",
        pitfallNote: "★최대 함정★ 제53조 제6호(60세 이상 주택 소유 시 무주택 인정)는 무주택기간 판정에만 적용되며, 부양가족 가점 산정에는 적용되지 않습니다! 즉 아버지가 65세로 집 1채가 있다면 신청자는 무주택이지만 부모님 두 분 다 부양가족 0명 처리되어야 합니다. 여기에 부모를 넣으면 10점(2명) 오류로 100% 당첨 취소 및 부적격 처분됩니다."
    },
    PARENT_DEPENDENT_HEAD_AND_3YEARS: {
        id: "PARENT_DEPENDENT_HEAD_AND_3YEARS",
        title: "직계존속 부양가족 인정 요건 (세대주 + 등본 3년 계속 등재)",
        lawName: "주택공급에 관한 규칙",
        clause: "별표 1 제1호 나목 2)",
        effectiveDate: "2026-11-24",
        summary: "신청자가 반드시 주민등록상 '세대주'이어야 하며, 공고일 기준 최근 3년 이상 계속하여 동일 주민등록표등본에 등재되어 있어야 합니다.",
        fullText: "직계존속은 청약신청자가 공고일 현재 세대주이어야 하며, 공고일 기준 최근 3년 이상 계속하여 동일 등본에 등재되어 함께 거주한 경우에만 인정합니다.",
        pitfallNote: "세대원 신분으로 부모를 모시고 있었거나, 3년 중간에 일시적으로 세대분리(전출 후 재전입)가 있었다면 3년 계속 기간 요건 불충족으로 부양가족 제외 대상입니다."
    },
    ABROAD_STAY_90DAYS: {
        id: "ABROAD_STAY_90DAYS",
        title: "해외 체류 시 부양가족 제외 (90일 초과 계속 체류)",
        lawName: "주택공급에 관한 규칙",
        clause: "별표 1 제1호 나목 4)",
        effectiveDate: "2026-11-24",
        summary: "직계존속 또는 만 30세 이상 미혼 자녀가 최근 3년 내 계속하여 90일을 초과하여 해외에 체류한 경우 부양가족에서 제외됩니다.",
        fullText: "직계존속 또는 30세 이상 미혼 직계비속이 입주자모집공고일 기준 최근 3년 이내에 계속하여 90일을 초과하여 국외에 체류한 경우에는 부양가족으로 보지 아니한다.",
        pitfallNote: "여행, 출장, 어학연수 등으로 연속 91일 이상 해외에 머문 기록이 출입국기록증명서에 나오면 전산 검증에서 즉시 탈락됩니다."
    },
    BANKBOOK_SPOUSE_POINTS: {
        id: "BANKBOOK_SPOUSE_POINTS",
        title: "청약통장 가입기간 및 배우자 통장 가점 합산",
        lawName: "주택공급에 관한 규칙",
        clause: "별표 1 제1호 다목, 비고 2",
        effectiveDate: "2026-11-24",
        summary: "통장 종류/명의 변경과 무관하게 최초 가입일부터 산정하며, 배우자 통장 가입기간 점수의 50%(최대 3점)를 합산할 수 있습니다.",
        fullText: "입주자저축 가입기간 점수는 신청자 통장 가입일로부터 기산(최고 17점). 청약신청자의 배우자가 입주자저축에 가입한 경우 배우자 통장 가입기간 점수의 50%(최대 3점, 1점 미만 절사)를 가산하되, 본인 점수와 합산한 총점은 17점을 초과할 수 없다.",
        pitfallNote: "배우자 통장을 합산하여 당첨된 경우, 입주 시 배우자 통장 증명서류를 제출해야 하며 본인 통장 점수와 합산해 17점 만점을 넘길 수 없습니다."
    },
    DISQUALIFICATION_PENALTY: {
        id: "DISQUALIFICATION_PENALTY",
        title: "부적격 당첨자에 대한 입주자 선정 제한",
        lawName: "주택공급에 관한 규칙",
        clause: "제58조 제3항",
        effectiveDate: "2026-11-24",
        summary: "부적격 당첨자는 수도권 최대 1년, 수도권 외 6개월간 타 분양주택 청약 당첨이 엄격히 제한됩니다.",
        fullText: "부적격자로 통보받은 자는 당첨일부터 수도권은 1년, 수도권 외의 지역은 6개월(투기과열지구·청약과열지역은 1년), 위축지역은 3개월 동안 다른 분양주택의 입주자로 선정될 수 없다.",
        pitfallNote: "단순 계산 실수로 잘못 적어 당첨된 경우에도 동일하게 부적격 패널티가 부과되므로 사전에 철저한 점검이 필수적입니다."
    }
};

/**
 * 6대 규칙 함정 프리셋 데이터 (기획서 & 심사위원 시연용)
 */
export interface TrapCasePreset {
    id: string;
    title: string;
    badge: string;
    summary: string;
    userInputText: string;
    expectedTrapIds: string[];
    explanation: string;
}

export const TRAP_PRESETS: TrapCasePreset[] = [
    {
        id: "trap-parent-home-duality",
        title: "부모님 만 65세 유주택 (무주택 인정 vs 부양가족 제외 이중 함정)",
        badge: "가장 빈번한 탈락 1위",
        summary: "부모님 집으로 신청자는 무주택자가 되지만, 부모님은 부양가족 0명으로 처리해야 하는 역설적 상황",
        userInputText: "저는 만 32세 미혼 세대주이고 집은 없습니다. 만 65세이신 아버지가 서울에 아파트 1채를 가지고 계시고, 어머니(만 63세)와 함께 3년 전부터 한 등본에서 거주 중입니다. 청약통장은 5년 됐습니다. 제 무주택 여부와 부양가족 점수는 어떻게 되나요?",
        expectedTrapIds: ["PARENT_HOME_HOMELESS_EXCEPTION", "PARENT_HOME_DEPENDENT_EXCLUSION"],
        explanation: "제53조 제6호에 따라 60세 이상 부모 소유 주택은 신청자 무주택 판단 시 주택으로 보지 않아 '무주택' 인정됩니다. 그러나 별표 1 제1호 라목에 따라 부모 유주택 시 두 분 모두 부양가족에서 전원 제외됩니다. 부양가족에 부모님 2명을 넣어 10점을 추가하면 부적격 당첨 취소됩니다."
    },
    {
        id: "trap-age30-marriage-start",
        title: "만 30세 미만 미혼 시절의 무주택기간 착오",
        badge: "사회초년생 빈출",
        summary: "20대부터 독립해 원룸 자취했어도 만 30세 이전 미혼 기간은 무주택기간으로 인정되지 않음",
        userInputText: "저는 1996년 3월생으로 현재 만 30세 8개월 된 미혼 직장인입니다. 20세 대학생 때부터 지금까지 10년 넘게 계속 무주택으로 전월세 살았습니다. 제 무주택기간은 10년(22점)이 맞나요?",
        expectedTrapIds: ["HOMESLESS_CALC_START"],
        explanation: "별표 1 제1호 가목 3)에 따라 무주택기간은 '만 30세가 된 날'부터 기산합니다(미혼 기준). 10년이 아니라 만 30세가 된 후 경과한 '1년 미만(2점)' 또는 '1년 이상 2년 미만(4점)'으로 계산해야 하며, 10년으로 청약홈에 입력하면 허위 가점 기재로 즉시 부적격 처리됩니다."
    },
    {
        id: "trap-parent-abroad-90days",
        title: "부모님 해외 장기 체류 (90일 초과 함정)",
        badge: "서류 검증 탈락",
        summary: "부모님 모시고 3년 등본 유지했으나, 부모님이 은퇴 후 동남아에 95일 연속 체류하고 오신 경우",
        userInputText: "세대주로서 만 68세 무주택 어머님과 4년째 같은 주민등록등본에 살고 있습니다. 어머니께서 작년에 베트남 여행 겸 요양으로 95일간 연속 해외에 머물다 오셨습니다. 부양가족 1명 가점(5점) 받을 수 있나요?",
        expectedTrapIds: ["ABROAD_STAY_90DAYS"],
        explanation: "별표 1 제1호 나목 4)에 따라 직계존속이 최근 3년 이내에 계속하여 90일을 초과하여 해외에 체류한 경우 주민등록상 같이 거주해도 부양가족에서 제외됩니다. 95일 체류는 90일 초과이므로 어머니는 부양가족에서 빠져야 합니다."
    },
    {
        id: "trap-spouse-bankbook-add",
        title: "배우자 청약통장 가점 합산 룰 & 17점 캡",
        badge: "신혼부부 개정 규칙",
        summary: "배우자 통장 기간의 50%를 최대 3점까지 합산 가능하나 총점 17점 상한 초과 불인정",
        userInputText: "저는 본인 청약통장 가입기간이 14년(16점)이고, 아내는 청약통장을 8년(10점) 보유하고 있습니다. 배우자 통장 가점을 합산하면 몇 점인가요?",
        expectedTrapIds: ["BANKBOOK_SPOUSE_POINTS"],
        explanation: "배우자 통장 가점(10점)의 50%는 5점이지만 최대 인정 한도는 3점입니다. 또한 본인 16점에 3점을 더하면 19점이지만 통장 최고점인 17점 상한이 적용되어 최종 통장 점수는 17점(만점)입니다."
    },
    {
        id: "trap-parent-not-head",
        title: "세대원 신분으로 부모님 부양가족 기재",
        badge: "단순 신청 실수",
        summary: "신청자가 세대주가 아닌 '세대원' 상태인데 부모님을 부양가족에 산입하여 탈락",
        userInputText: "아버지가 세대주로 되어 있는 세대에 세대원으로 들어가 있는 35세 직장인입니다. 부모님 두 분 다 무주택이시고 10년 넘게 같이 살고 계시니 제가 청약 넣을 때 부모님 두 분을 부양가족 2명으로 신청해도 되나요?",
        expectedTrapIds: ["PARENT_DEPENDENT_HEAD_AND_3YEARS"],
        explanation: "별표 1 제1호 나목 2)에 따라 직계존속을 부양가족으로 인정받으려면 청약신청자가 입주자모집공고일 현재 반드시 '세대주'이어야 합니다. 신청자가 세대원 신분이면 부모님을 부양가족에 산입할 수 없습니다."
    },
    {
        id: "trap-early-marriage-calc",
        title: "20대 조기 혼인 시 무주택기간 기산일",
        badge: "청년 기혼자 특례",
        summary: "만 26세에 혼인신고한 31세 기혼자의 무주택기간 기산점",
        userInputText: "1995년생으로 현재 만 31세입니다. 만 26세(2021년 5월)에 혼인신고를 하고 부부 모두 지금까지 주택을 가진 적이 없습니다. 제 무주택기간은 만 30세부터인가요, 혼인신고일부터인가요?",
        expectedTrapIds: ["HOMESLESS_CALC_START"],
        explanation: "별표 1 제1호 가목 3) 단서에 따라 만 30세 미만에 혼인한 경우에는 만 30세가 아닌 '혼인신고일'부터 무주택기간을 기산합니다. 따라서 만 26세 혼인신고일부터 현재까지 약 5년 이상으로 인정받아 훨씬 높은 가점을 적용받습니다."
    }
];

/**
 * 청약 가점 산정 공식 및 만점표 (총 84점 만점)
 */
export const SCORING_STANDARDS = {
    MAX_TOTAL: 84,
    HOMELESS: {
        MAX_SCORE: 32,
        DESCRIPTION: "무주택기간 1년마다 2점씩 가산 (만 30세 미만 미혼 0점, 만 30세 이상 1년 미만 2점 ~ 만 15년 이상 32점 만점)",
        calculate: (years: number, isHomeless: boolean, isEligible: boolean = true): number => {
            if (!isHomeless || !isEligible || years < 0) return 0;
            if (years < 1) return 2;
            const score = 2 + years * 2;
            return Math.min(score, 32);
        }
    },
    DEPENDENTS: {
        MAX_SCORE: 35,
        DESCRIPTION: "기본 5점(본인 0명) + 부양가족 1명당 5점씩 가산 (최대 6명 이상 35점 만점)",
        calculate: (count: number): number => {
            if (count <= 0) return 5;
            return Math.min(5 + count * 5, 35);
        }
    },
    BANKBOOK: {
        MAX_SCORE: 17,
        DESCRIPTION: "가입기간 6개월 미만 1점 ~ 15년 이상 17점 만점. 배우자 가점 최대 3점 합산 가능(총 17점 캡)",
        calculate: (mainYears: number, spouseYears?: number): { mainScore: number; spouseScore: number; totalScore: number } => {
            const getPoints = (y: number): number => {
                if (y < 0.5) return 1;
                if (y < 1) return 2;
                const score = 2 + Math.floor(y);
                return Math.min(score, 17);
            };
            const mainScore = getPoints(mainYears);
            let spouseScore = 0;
            if (spouseYears && spouseYears > 0) {
                const spRaw = getPoints(spouseYears);
                spouseScore = Math.min(Math.floor(spRaw * 0.5), 3);
            }
            const totalScore = Math.min(mainScore + spouseScore, 17);
            return { mainScore, spouseScore, totalScore };
        }
    }
};
