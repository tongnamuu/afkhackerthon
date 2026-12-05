import { describe, it, expect } from "vitest";
import { CheongyakEvaluator } from "./cheongyakEvaluator";

describe("@DisplayName: 청약 부적격 및 가점 평가 엔진", () => {
    it("test01: 만 30세 미만 미혼 자취생은 무주택기간 점수가 0점이어야 한다", () => {
        // arrange
        const evaluator = new CheongyakEvaluator();
        const input = {
            announcementDate: "2026-12-05",
            birthDate: "1998-05-10", // 만 28세
            isMarried: false,
            marriageDate: null,
            isHouseholder: true,
            hasOwnHouse: false,
            parents: [],
            children: [],
            bankbookJoinDate: "2022-01-01",
        };

        // act
        const result = evaluator.evaluate(input);

        // assert
        expect(result.isHomeless).toBe(true);
        expect(result.homelessYears).toBe(0);
        expect(result.scores.homelessScore).toBe(0);
    });

    it("test02: 만 60세 이상 부모가 유주택일 때 신청자는 무주택 인정되나 부양가족에서는 부모 전원 제외되어야 한다", () => {
        // arrange
        const evaluator = new CheongyakEvaluator();
        const input = {
            announcementDate: "2026-12-05",
            birthDate: "1992-05-10", // 만 34세
            isMarried: false,
            marriageDate: null,
            isHouseholder: true,
            hasOwnHouse: false,
            parents: [
                {
                    relation: "FATHER" as const,
                    age: 65,
                    hasHouse: true, // 아버지 유주택
                    registeredSameAddressYears: 4,
                    continuousAbroadStayOver90Days: false,
                },
                {
                    relation: "MOTHER" as const,
                    age: 63,
                    hasHouse: false, // 어머니 무주택
                    registeredSameAddressYears: 4,
                    continuousAbroadStayOver90Days: false,
                },
            ],
            bankbookJoinDate: "2020-01-01",
        };

        // act
        const result = evaluator.evaluate(input);

        // assert
        // 1) 제53조 제6호에 의해 신청자는 무주택 인정
        expect(result.isHomeless).toBe(true);
        expect(result.homelessYears).toBe(4); // 만 30세부터 4년 경과 -> 10점

        // 2) 별표 1 제1호 라목에 의해 부모 중 1인이라도 유주택이면 부모 2명 모두 부양가족 제외 (0명 인정)
        expect(result.recognizedDependentsCount).toBe(0);
        expect(result.excludedDependentsCount).toBe(2);
        expect(result.scores.dependentsScore).toBe(5); // 기본점수 5점 (부양가족 0명)

        // 3) 핵심 함정 DANGER 트랩 경고 발생 확인
        const trap = result.traps.find((t) => t.trapId === "PARENT_HOME_DEPENDENT_EXCLUSION");
        expect(trap).toBeDefined();
        expect(trap?.level).toBe("DANGER");
    });

    it("test03: 세대원 신분인 신청자는 부모와 3년 이상 동거해도 부양가족에 산입할 수 없다", () => {
        // arrange
        const evaluator = new CheongyakEvaluator();
        const input = {
            announcementDate: "2026-12-05",
            birthDate: "1990-01-01",
            isMarried: false,
            marriageDate: null,
            isHouseholder: false, // 세대원 신분!
            hasOwnHouse: false,
            parents: [
                {
                    relation: "FATHER" as const,
                    age: 68,
                    hasHouse: false, // 무주택
                    registeredSameAddressYears: 5,
                    continuousAbroadStayOver90Days: false,
                },
            ],
            bankbookJoinDate: "2018-01-01",
        };

        // act
        const result = evaluator.evaluate(input);

        // assert
        expect(result.recognizedDependentsCount).toBe(0);
        expect(result.excludedDependentsCount).toBe(1);
        const trap = result.traps.find((t) => t.trapId === "PARENT_DEPENDENT_HEAD_AND_3YEARS");
        expect(trap).toBeDefined();
        expect(trap?.level).toBe("DANGER");
    });

    it("test04: 부모님이 최근 3년 내 해외에 90일을 초과하여 계속 체류한 경우 부양가족에서 제외되어야 한다", () => {
        // arrange
        const evaluator = new CheongyakEvaluator();
        const input = {
            announcementDate: "2026-12-05",
            birthDate: "1990-01-01",
            isMarried: false,
            marriageDate: null,
            isHouseholder: true,
            hasOwnHouse: false,
            parents: [
                {
                    relation: "MOTHER" as const,
                    age: 68,
                    hasHouse: false,
                    registeredSameAddressYears: 4,
                    continuousAbroadStayOver90Days: true, // 90일 초과 체류!
                },
            ],
            bankbookJoinDate: "2018-01-01",
        };

        // act
        const result = evaluator.evaluate(input);

        // assert
        expect(result.recognizedDependentsCount).toBe(0);
        expect(result.excludedDependentsCount).toBe(1);
        const trap = result.traps.find((t) => t.trapId === "ABROAD_STAY_90DAYS");
        expect(trap).toBeDefined();
        expect(trap?.level).toBe("DANGER");
    });

    it("test05: 배우자 통장 가점의 50%가 최대 3점까지 합산되고 총점은 17점을 초과할 수 없다", () => {
        // arrange
        const evaluator = new CheongyakEvaluator();
        const input = {
            announcementDate: "2026-12-05",
            birthDate: "1988-01-01",
            isMarried: true,
            marriageDate: "2018-05-01",
            isHouseholder: true,
            hasOwnHouse: false,
            bankbookJoinDate: "2012-01-01", // 14년 11개월 -> 16점
            spouseBankbookJoinDate: "2018-01-01", // 약 8년 11개월 -> 10점 -> 50%는 5점이지만 최대 3점 인정
        };

        // act
        const result = evaluator.evaluate(input);

        // assert
        expect(result.scores.bankbookMainScore).toBe(16);
        expect(result.scores.bankbookSpouseScore).toBe(3); // 최대 3점 상한
        expect(result.scores.bankbookScore).toBe(17); // 16 + 3 = 19점이나 17점 캡 적용
    });

    it("test06: 수도권 공고에서 부적격 사유 발생 시 1년의 불이익 기간이 명시되어야 한다", () => {
        // arrange
        const evaluator = new CheongyakEvaluator();
        const input = {
            announcementDate: "2026-12-05",
            region: "METROPOLITAN" as const,
            birthDate: "1990-05-10",
            isMarried: false,
            marriageDate: null,
            isHouseholder: true,
            hasOwnHouse: false,
            parents: [
                {
                    relation: "FATHER" as const,
                    age: 63,
                    hasHouse: true,
                    registeredSameAddressYears: 3,
                    continuousAbroadStayOver90Days: false,
                },
            ],
            bankbookJoinDate: "2014-01-01",
        };

        // act
        const result = evaluator.evaluate(input);

        // assert
        expect(result.penaltyDurationMonths).toBe(12);
        expect(result.penaltyDescription).toContain("수도권 1년");
    });

    it("test07: 기획안 예시 사례 3번은 합계 33점(무주택 14 + 부양가족 5 + 통장 14, 무주택 6년 7개월)이고 부모 2명 넣으면 43점 오류 경고가 발생해야 한다", () => {
        // arrange
        const evaluator = new CheongyakEvaluator();
        const input = {
            announcementDate: "2026-12-05",
            region: "METROPOLITAN" as const,
            birthDate: "1990-04-10", // 만 30세(2020-04-10)부터 6년 7개월 경과 -> 무주택 14점
            isMarried: false,
            marriageDate: null,
            isHouseholder: true,
            hasOwnHouse: false,
            parents: [
                {
                    relation: "FATHER" as const,
                    age: 63, // 아버지 63세 소유 주택
                    hasHouse: true,
                    registeredSameAddressYears: 3,
                    continuousAbroadStayOver90Days: false,
                },
                {
                    relation: "MOTHER" as const,
                    age: 60,
                    hasHouse: false,
                    registeredSameAddressYears: 3,
                    continuousAbroadStayOver90Days: false,
                },
            ],
            bankbookJoinDate: "2014-03-05", // 12년 9개월 경과 -> 통장 14점
        };

        // act
        const result = evaluator.evaluate(input);

        // assert
        // 1) 무주택 여부: 제53조 제6호 인정, 인정기간 6년 7개월, 14점
        expect(result.isHomeless).toBe(true);
        expect(result.homelessPeriodText).toBe("6년 7개월");
        expect(result.scores.homelessScore).toBe(14);

        // 2) 부양가족 점수: 5점 (0명 인정, 부모 2명 모두 제외)
        expect(result.recognizedDependentsCount).toBe(0);
        expect(result.excludedDependentsCount).toBe(2);
        expect(result.scores.dependentsScore).toBe(5);

        // 3) 청약통장 점수: 14점
        expect(result.scores.bankbookScore).toBe(14);

        // 4) 합계 점수: 14 + 5 + 14 = 33점
        expect(result.scores.totalScore).toBe(33);

        // 5) '부모 2명 넣으면 43점' 오류 경고 검증
        const trap = result.traps.find((t) => t.trapId === "PARENT_HOME_DEPENDENT_EXCLUSION");
        expect(trap).toBeDefined();
        expect(trap?.level).toBe("DANGER");
        expect(trap?.description).toContain("부모 2명을 부양가족에 넣으면 43점이 되는 오류");

        // 6) 수도권 1년 제한 불이익 안내
        expect(result.penaltyDurationMonths).toBe(12);
        expect(result.penaltyDescription).toContain("수도권 1년");
    });

    it("test08: 예시 체험하기 폼 입력값(1990-04-10생, 63세 유주택 부 4년 동거, 2014-03-05 가입)은 6년 7개월 무주택 및 합계 33점이 산출되어야 한다", () => {
        // arrange
        const evaluator = new CheongyakEvaluator();
        const input = {
            announcementDate: "2026-12-05",
            region: "METROPOLITAN" as const,
            birthDate: "1990-04-10", // 6년 7개월 -> 14점
            isMarried: false,
            marriageDate: null,
            isHouseholder: true,
            hasOwnHouse: false,
            parents: [
                {
                    relation: "FATHER" as const,
                    age: 63,
                    hasHouse: true,
                    registeredSameAddressYears: 4,
                    continuousAbroadStayOver90Days: false,
                },
            ],
            bankbookJoinDate: "2014-03-05", // 12년 9개월 -> 14점
        };

        // act
        const result = evaluator.evaluate(input);

        // assert
        expect(result.isHomeless).toBe(true);
        expect(result.homelessPeriodText).toBe("6년 7개월");
        expect(result.scores.homelessScore).toBe(14); // 무주택 6년 7개월 = 14점
        expect(result.scores.dependentsScore).toBe(5);  // 부양가족 0명 = 5점
        expect(result.scores.bankbookScore).toBe(14);  // 통장 12년 9개월 = 14점
        expect(result.scores.totalScore).toBe(33);     // 총점 33점
    });

    it("측정 사례 A: 등본 3년이 안 된 아버지는 빠지고 어머니만 부양가족이라 24점이다", () => {
        // arrange (동생처럼 부양가족이 될 수 없는 세대원은 입력하지 않는다)
        const evaluator = new CheongyakEvaluator();

        // act
        const result = evaluator.evaluate({
            announcementDate: "2026-12-01",
            birthDate: "1995-03-10",
            isMarried: false,
            isHouseholder: true,
            hasOwnHouse: false,
            parents: [
                { relation: "MOTHER", age: 58, hasHouse: false, registeredSameAddressYears: 5.8, continuousAbroadStayOver90Days: false },
                { relation: "FATHER", age: 60, hasHouse: false, registeredSameAddressYears: 2.5, continuousAbroadStayOver90Days: false },
            ],
            bankbookJoinDate: "2018-07-05",
        });

        // assert
        expect(result.scores.homelessScore).toBe(4);
        expect(result.recognizedDependentsCount).toBe(1);
        expect(result.scores.dependentsScore).toBe(10);
        expect(result.scores.bankbookScore).toBe(10);
        expect(result.scores.totalScore).toBe(24);
    });

    it("측정 사례 B: 배우자가 집을 판 날이 혼인신고일보다 늦으면 판 날부터 세어 8점이다", () => {
        // arrange
        const evaluator = new CheongyakEvaluator();

        // act
        const result = evaluator.evaluate({
            announcementDate: "2026-12-01",
            birthDate: "1992-08-20",
            isMarried: true,
            marriageDate: "2019-05-10",
            isHouseholder: true,
            hasOwnHouse: false,
            spouseHasHouse: false,
            homelessSinceDate: "2023-06-15",
            bankbookJoinDate: "2018-01-01",
        });

        // assert
        expect(result.homelessPeriodText).toBe("3년 5개월");
        expect(result.scores.homelessScore).toBe(8);
    });

    it("측정 사례 C: 배우자 통장 합산은 3점 상한이라 통장 항목이 15점이다", () => {
        // arrange
        const evaluator = new CheongyakEvaluator();

        // act
        const result = evaluator.evaluate({
            announcementDate: "2026-12-01",
            birthDate: "1988-01-01",
            isMarried: true,
            marriageDate: "2015-01-01",
            isHouseholder: true,
            hasOwnHouse: false,
            bankbookJoinDate: "2016-09-01",
            spouseBankbookJoinDate: "2010-01-10",
        });

        // assert
        expect(result.scores.bankbookMainScore).toBe(12);
        expect(result.scores.bankbookSpouseScore).toBe(3);
        expect(result.scores.bankbookScore).toBe(15);
    });
});
