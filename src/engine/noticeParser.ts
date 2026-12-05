import type { RegionType, SupplyType } from './types';
import type { PdfPageText } from './pdfExtractor';
import { parseDateString, formatSimpleDate } from './dateUtils';

export interface ParsedIncomeRow {
  householdSize: number; // 1..8
  limit70: number;
  limit80?: number;
  limit90?: number;
}

export interface ParsedNoticeSchedule {
  firstPriorityApply?: string; // e.g. "2026.12.15.(화) 10:00~16:00"
  secondPriorityApply?: string;
  docTargetAnnounce?: string;
  winnerAnnounce?: string;
}

export interface ParsedNoticeHighlight {
  page?: number;
  category: 'qualification' | 'trap' | 'schedule' | 'asset';
  text: string;
}

export interface ParsedNoticeInfo {
  announcementDate?: string; // YYYY-MM-DD
  region?: RegionType;
  supplyType?: SupplyType;
  noticeTitle?: string;
  housingManageNo?: string; // e.g. "2026-000631"
  complexName?: string; // e.g. "LH 국민임대 하남풍산3단지"
  exclusiveAreaSqm?: number; // e.g. 39.48
  totalAssetLimitManwon?: number; // e.g. 34500
  carValueLimitManwon?: number; // e.g. 4542
  incomeLimits?: ParsedIncomeRow[];
  schedule?: ParsedNoticeSchedule;
  highlights: ParsedNoticeHighlight[];
  extractedNotes: string[];
  sourcePages?: number;
}

export const SAMPLE_NOTICE_TEXT = `[입주자모집공고] 래미안 마포 더 퍼스트 (서울특별시 마포구 아현동)
- 입주자모집공고일: 2026년 12월 5일 (청약 자격·만 나이·무주택기간·통장 가입기간 판단 기준일)
- 공급 위치: 서울특별시 마포구 (수도권 / 투기과열지구)
- 공급 유형: 민영주택 일반공급 가점제 (전용 84㎡ 이하)
- 유의사항: 가점 오기입 및 세대원 중복 청약으로 부적격 당첨 시 당첨 취소 및 1년간 타 분양주택 당첨 제한`;

export const SAMPLE_LH_RENTAL_NOTICE_TEXT = `1)하남시 지역 풍산3단지 국민임대주택 예비입주자 모집
- 주택명: LH 국민임대 하남풍산3단지
- 주택관리번호: 2026-000631
- 입주자모집공고일: 2026.12.04.
- 공급유형: 국민임대주택 (분양전환 되지 않는 공공임대주택)
- 공급위치: 경기도 하남시 덕풍동로 90 (1순위 하남시, 2순위 광주·성남·구리·남양주·강동·송파)
- 주택형: 39T / 주거전용면적: 39.48㎡ / 모집예비자수: 20
- 소득기준 (2025년 도시근로자 월평균소득 70% / 80% / 90%):
  1인 가구 2,669,354 / 3,050,690 / 3,432,027
  2인 가구 4,106,389 / 4,693,016 / 5,279,643
  3인 가구 5,717,900
  4인 가구 6,161,541
  5인 가구 6,528,890
  6인 가구 6,934,384
  7인 가구 7,339,879
  8인 가구 7,745,373
- 자산보유기준: 총자산가액 345백만원 이하 (34,500만원), 자동차가액 4,542만원 이하 (2023.03.28 이후 출산자녀 1명 37,900/4,996만원, 2명 41,300/5,451만원)
- 모집일정:
  1순위 접수 2026.12.15.(화) 10:00~16:00
  2·3순위 접수 2026.12.16.(수) 10:00~16:00
  서류제출대상자 발표 2026.12.29.
  예비입주자 당첨발표 2027.05.07.
- 핵심 주의사항:
  1세대 1주택 중복신청 전부 무효(배우자 세대분리 중복입주 불가), 동일유형 예비입주자 중복선정 시 종전 지위 자동탈락, 순위별 접수일 오접수 시 부적격, 공고일 이후(당일 포함) 통장 전환 시 순위확인서 발급 불가 탈락, 공공임대에서는 만 60세 이상 부모 주택 예외(제53조 6호) 및 소형·저가주택 예외(제53조 9호) 미적용`;

function collapseWhitespace(input: string): string {
  return input.replace(/\s+/g, ' ').trim();
}

function parseIntComma(raw: string): number {
  return Number(raw.replace(/,/g, ''));
}

function extractNoticeTitle(cleaned: string): string | undefined {
  const lines = cleaned
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(
      (line) =>
        line.length >= 2 &&
        !/^-?\s*\d+\s*-?$/.test(line) &&
        !/^\d+\s*\/\s*\d+$/.test(line)
    );

  if (lines.length === 0) return undefined;

  const firstFew = lines.slice(0, 8);

  // Prefer explicit numbered/official recruitment title lines over org banners
  for (const line of firstFew) {
    if (
      /^\d+\)\s*.+(?:모집|공고)/.test(line) ||
      (/(?:국민임대주택|행복주택|영구임대|공공임대주택|예비입주자\s*모집)/.test(line) &&
        !/^(?:LH\s*)?한국토지주택공사/.test(line) &&
        !/^[-•*]/.test(line) &&
        !/^분양전환\s*되지\s*않는/.test(line))
    ) {
      return line.replace(/^[-•*]\s*/, '').trim().slice(0, 72);
    }
  }

  for (const line of firstFew) {
    if (/^(?:LH\s*)?한국토지주택공사/.test(line) && firstFew.length > 1) {
      continue;
    }
    const titleCleaned = line
      .replace(/^\[?입주자\s*모집\s*공고\]?\s*/i, '')
      .replace(/^[-•*]\s*/, '')
      .trim();
    if (titleCleaned.length >= 2) {
      return titleCleaned.slice(0, 72);
    }
  }

  return undefined;
}

function extractHousingManageNo(text: string): string | undefined {
  const match =
    /(?:주택\s*관리\s*번호|관리\s*번호)\s*[:：]?\s*(\d{4})\s*[-‐–]?\s*(\d{5,8})/.exec(
      text
    );
  if (!match) return undefined;
  return `${match[1]}-${match[2]}`;
}

function extractComplexName(cleaned: string): string | undefined {
  const lineMatch =
    /(?:^|\r?\n)\s*[-•*]?\s*(?:주택명|단지명|공급\s*단지명?)\s*[:：]\s*([^\r\n]+)/.exec(
      cleaned
    );
  if (lineMatch) {
    const raw = lineMatch[1]
      .split(/\s*(?:주택관리번호|관리번호|공급위치|입주자모집공고일|\|)/)[0]
      .trim();
    if (raw.length >= 2 && raw.length <= 60) {
      return raw;
    }
  }

  const lhFallback = /(LH\s*국민임대\s*[가-힣A-Za-z0-9]+단지)/.exec(cleaned);
  if (lhFallback) {
    return lhFallback[1].replace(/\s+/g, ' ').trim();
  }

  return undefined;
}

function detectRegionFromSnippet(snippet: string): RegionType | undefined {
  if (/위축지역/.test(snippet)) {
    return 'shrinking';
  }
  if (
    /(서울|경기|인천|수도권|하남시|성남시|수원시|용인시|고양시|화성시|부천시|안양시|안산시|남양주시|구리시|강동구|송파구|투기과열지구|청약과열지역)/.test(
      snippet
    )
  ) {
    return 'metro';
  }
  if (
    /(비수도권|지방|부산|대구|대전|광주|울산|세종|강원|충북|충남|전북|전남|경북|경남|제주)/.test(
      snippet
    )
  ) {
    return 'non-metro';
  }
  return undefined;
}

function extractRegion(cleaned: string): RegionType | undefined {
  // Prioritize explicit supply-location lines before falling back to full document
  const locationLines = cleaned
    .split(/\r?\n/)
    .filter((line) => /(?:공급\s*위치|단지\s*위치|소재지|위치\s*[:：])/.test(line))
    .join(' ');

  if (locationLines) {
    const fromLocation = detectRegionFromSnippet(locationLines);
    if (fromLocation) return fromLocation;
  }

  // Next check the header block (first 1200 chars) to avoid distant boilerplate matches
  const fromHeader = detectRegionFromSnippet(cleaned.slice(0, 1200));
  if (fromHeader) return fromHeader;

  return detectRegionFromSnippet(cleaned);
}

function extractExclusiveAreaSqm(cleaned: string): number | undefined {
  // 1. Explicit key-value pair e.g. "주거전용면적: 39.48㎡" (ignore threshold phrases like "전용면적 50㎡ 미만")
  const explicitKeyVal =
    /(?:주거\s*전용\s*면적|전용\s*면적)\s*(?:\([^)]*\))?\s*[:：]\s*(\d{2,3}(?:\.\d{1,4})?)\s*(?:㎡|m²|m2)?(?!\s*(?:미만|이상|이하|초과))/.exec(
      cleaned
    );
  if (explicitKeyVal) {
    const val = Number(explicitKeyVal[1]);
    if (Number.isFinite(val) && val >= 10 && val <= 250) {
      return val;
    }
  }

  // 2. Table row e.g. "39T 39.48㎡" or "39A 39.48"
  const tableRow =
    /\b\d{2}[A-Z](?:-\d+)?\s+(\d{2,3}\.\d{1,4})\s*(?:㎡|m²|m2)?/.exec(cleaned);
  if (tableRow) {
    const val = Number(tableRow[1]);
    if (Number.isFinite(val) && val >= 10 && val <= 250) {
      return val;
    }
  }

  // 3. Explicit decimal area with square meter unit (excluding threshold phrases)
  const decimalSqm =
    /(\d{2,3}\.\d{1,4})\s*(?:㎡|m²|m2)(?!\s*(?:미만|이상|이하|초과))/.exec(
      cleaned
    );
  if (decimalSqm) {
    const val = Number(decimalSqm[1]);
    if (Number.isFinite(val) && val >= 10 && val <= 250) {
      return val;
    }
  }

  return undefined;
}

function extractTotalAssetLimitManwon(collapsed: string): number | undefined {
  const anchorRegex = /총\s*자산(?:\s*가액|\s*보유\s*기준)?/g;
  let anchor: RegExpExecArray | null;

  while ((anchor = anchorRegex.exec(collapsed)) !== null) {
    const windowText = collapsed.slice(anchor.index, anchor.index + 90);

    const millionMatch = /(\d{2,4}(?:,\d{3})?)\s*백만\s*원/.exec(windowText);
    if (millionMatch) {
      const value = parseIntComma(millionMatch[1]) * 100;
      if (value >= 10000 && value <= 100000) return value;
    }

    const eokManMatch = /(\d+)\s*억\s*(\d{1,4}(?:,\d{3})?)\s*만\s*원/.exec(
      windowText
    );
    if (eokManMatch) {
      const value =
        Number(eokManMatch[1]) * 10000 + parseIntComma(eokManMatch[2]);
      if (value >= 10000 && value <= 100000) return value;
    }

    const manMatch = /(\d{2,3},\d{3}|\d{5})\s*만\s*원/.exec(windowText);
    if (manMatch) {
      const value = parseIntComma(manMatch[1]);
      if (value >= 10000 && value <= 100000) return value;
    }

    const cheonMatch = /(\d{3},\d{3})\s*천\s*원/.exec(windowText);
    if (cheonMatch) {
      const value = Math.round(parseIntComma(cheonMatch[1]) / 10);
      if (value >= 10000 && value <= 100000) return value;
    }
  }

  return undefined;
}

function extractCarValueLimitManwon(collapsed: string): number | undefined {
  const anchorRegex = /자동\s*차(?:\s*가액|\s*가치|\s*보유\s*기준)?/g;
  let anchor: RegExpExecArray | null;

  while ((anchor = anchorRegex.exec(collapsed)) !== null) {
    const windowText = collapsed.slice(anchor.index, anchor.index + 80);

    const manMatch = /(\d{1,2},\d{3}|\d{4})\s*만\s*원/.exec(windowText);
    if (manMatch) {
      const value = parseIntComma(manMatch[1]);
      if (value >= 1500 && value <= 15000) return value;
    }

    const cheonMatch = /(\d{2},\d{3})\s*천\s*원/.exec(windowText);
    if (cheonMatch) {
      const value = Math.round(parseIntComma(cheonMatch[1]) / 10);
      if (value >= 1500 && value <= 15000) return value;
    }

    const millionMatch = /(\d{2}\.\d{1,2})\s*백만\s*원/.exec(windowText);
    if (millionMatch) {
      const value = Math.round(Number(millionMatch[1]) * 100);
      if (value >= 1500 && value <= 15000) return value;
    }
  }

  return undefined;
}

function extractIncomeLimits(cleaned: string): ParsedIncomeRow[] | undefined {
  const bySize = new Map<number, ParsedIncomeRow>();
  const lines = cleaned.split(/\r?\n/);

  // 1. Vertical table parser: "1인 가구 2,669,354 3,050,690 3,432,027"
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || /(?:가산|완화\s*적용)/.test(line)) {
      continue;
    }

    const rowMatch =
      /^(?:[-•*]\s*)?([1-8])\s*인(?:\s*가구)?(?=\s|[:：/|])(.*)$/.exec(line);
    if (!rowMatch) continue;

    const householdSize = Number(rowMatch[1]);
    if (bySize.has(householdSize)) continue;

    const rest = rowMatch[2];
    const amounts: number[] = [];
    const amountRegex = /\b(\d{1,2},\d{3},\d{3})\b/g;
    let m: RegExpExecArray | null;
    while ((m = amountRegex.exec(rest)) !== null) {
      const num = parseIntComma(m[1]);
      if (num >= 1_500_000 && num <= 15_000_000) {
        amounts.push(num);
      }
    }

    if (amounts.length === 0) continue;

    if (amounts.length >= 3 && amounts[0] < amounts[1] && amounts[1] < amounts[2]) {
      bySize.set(householdSize, {
        householdSize,
        limit70: amounts[0],
        limit80: amounts[1],
        limit90: amounts[2],
      });
    } else if (amounts.length === 2 && amounts[0] < amounts[1]) {
      const ratio = amounts[1] / amounts[0];
      if (ratio >= 1.22) {
        bySize.set(householdSize, {
          householdSize,
          limit70: amounts[0],
          limit90: amounts[1],
        });
      } else {
        bySize.set(householdSize, {
          householdSize,
          limit70: amounts[0],
          limit80: amounts[1],
        });
      }
    } else {
      bySize.set(householdSize, {
        householdSize,
        limit70: amounts[0],
      });
    }
  }

  // 2. Horizontal table fallback: "70% 이하 2,669,354 4,106,389 5,717,900 ..."
  if (bySize.size < 3) {
    const extractPercentRow = (percent: number): number[] => {
      const regex = new RegExp(
        `${percent}\\s*%\\s*(?:이하)?[^\\r\\n]*`,
        'g'
      );
      let m: RegExpExecArray | null;
      while ((m = regex.exec(cleaned)) !== null) {
        const nums: number[] = [];
        const numRegex = /\b(\d{1,2},\d{3},\d{3})\b/g;
        let nm: RegExpExecArray | null;
        while ((nm = numRegex.exec(m[0])) !== null) {
          const val = parseIntComma(nm[1]);
          if (val >= 1_500_000 && val <= 15_000_000) {
            nums.push(val);
          }
        }
        if (nums.length >= 3) {
          return nums.slice(0, 8);
        }
      }
      return [];
    };

    const row70 = extractPercentRow(70);
    if (row70.length >= 3) {
      const row80 = extractPercentRow(80);
      const row90 = extractPercentRow(90);
      row70.forEach((limit70, index) => {
        const householdSize = index + 1;
        if (!bySize.has(householdSize)) {
          bySize.set(householdSize, {
            householdSize,
            limit70,
            ...(row80[index] ? { limit80: row80[index] } : {}),
            ...(row90[index] ? { limit90: row90[index] } : {}),
          });
        }
      });
    }
  }

  if (bySize.size === 0) return undefined;

  return Array.from(bySize.values()).sort(
    (a, b) => a.householdSize - b.householdSize
  );
}

function normalizeScheduleValue(raw: string): string {
  return raw
    .replace(/\s+/g, ' ')
    .replace(/\s*\.\s*/g, '.')
    .replace(/\)\s*(\d{1,2}:\d{2})/g, ') $1')
    .replace(/\.(\d{1,2}:\d{2})/g, '. $1')
    .trim();
}

function extractSchedule(cleaned: string): ParsedNoticeSchedule | undefined {
  const dateTimePattern =
    '(\\d{4}\\s*[.\\-/]\\s*\\d{1,2}\\s*[.\\-/]\\s*\\d{1,2}\\.?(?:\\s*\\([월화수목금토일]\\))?(?:\\s*\\d{1,2}:\\d{2}(?:\\s*[~～-]\\s*\\d{1,2}:\\d{2}|\\s*이후)?)?)';

  const firstRegex = new RegExp(
    `(?:제?\\s*1\\s*순위\\s*(?:청약\\s*)?(?:신청\\s*)?접수)\\s*[:：]?\\s*${dateTimePattern}`
  );
  const secondRegex = new RegExp(
    `(?:2\\s*[·ㆍ,/]\\s*3\\s*순위\\s*(?:청약\\s*)?(?:신청\\s*)?접수|제?\\s*2\\s*순위\\s*(?:청약\\s*)?(?:신청\\s*)?접수)\\s*[:：]?\\s*${dateTimePattern}`
  );
  const docTargetRegex = new RegExp(
    `(?:서류\\s*제출\\s*대상자|서류\\s*대상자)\\s*발표\\s*[:：]?\\s*${dateTimePattern}`
  );
  const winnerRegex = new RegExp(
    `(?:예비\\s*입주자\\s*당첨(?:자)?\\s*발표|당첨(?:자)?\\s*발표)\\s*[:：]?\\s*${dateTimePattern}`
  );

  const schedule: ParsedNoticeSchedule = {};

  const firstMatch = firstRegex.exec(cleaned);
  if (firstMatch) {
    schedule.firstPriorityApply = normalizeScheduleValue(firstMatch[1]);
  }

  const secondMatch = secondRegex.exec(cleaned);
  if (secondMatch) {
    schedule.secondPriorityApply = normalizeScheduleValue(secondMatch[1]);
  }

  const docMatch = docTargetRegex.exec(cleaned);
  if (docMatch) {
    schedule.docTargetAnnounce = normalizeScheduleValue(docMatch[1]);
  }

  const winnerMatch = winnerRegex.exec(cleaned);
  if (winnerMatch) {
    schedule.winnerAnnounce = normalizeScheduleValue(winnerMatch[1]);
  }

  return Object.keys(schedule).length > 0 ? schedule : undefined;
}

function findPatternMatch(
  pattern: RegExp,
  collapsedPages: Array<{ pageNumber: number; text: string }> | null,
  collapsedFullText: string
): { matched: boolean; page?: number } {
  if (collapsedPages && collapsedPages.length > 0) {
    for (const p of collapsedPages) {
      if (pattern.test(p.text)) {
        return { matched: true, page: p.pageNumber };
      }
    }
    return { matched: false };
  }

  return pattern.test(collapsedFullText)
    ? { matched: true }
    : { matched: false };
}

function extractHighlights(
  collapsedFullText: string,
  pages: PdfPageText[] | undefined,
  parsed: ParsedNoticeInfo
): ParsedNoticeHighlight[] {
  const collapsedPages =
    pages && pages.length > 0
      ? pages.map((p) => ({
          pageNumber: p.pageNumber,
          text: collapseWhitespace(p.text),
        }))
      : null;

  const highlights: ParsedNoticeHighlight[] = [];

  const rules: Array<{
    pattern: RegExp;
    category: ParsedNoticeHighlight['category'];
    buildText: () => string;
  }> = [
    {
      pattern:
        /(?:1\s*세대\s*1\s*주택|중복\s*(?:신청|청약)[^.]{0,45}무효|배우자[^.]{0,30}세대\s*분리[^.]{0,30}중복)/,
      category: 'trap',
      buildText: () =>
        '1세대 1주택 원칙: 세대원·부부 중복신청 시 전부 무효(배우자 세대분리 시에도 중복입주 불가)',
    },
    {
      pattern:
        /(?:동일\s*유형[^.]{0,40}예비\s*입주자|종전\s*(?:예비\s*입주자)?\s*지위[^.]{0,25}(?:자동\s*탈락|상실))/,
      category: 'trap',
      buildText: () =>
        '동일유형 국민임대 예비입주자 중복 선정 시 종전 예비입주자 지위 자동 탈락',
    },
    {
      pattern:
        /(?:통장\s*전환|주택청약종합저축[^.]{0,30}전환)[^.]{0,50}(?:순위\s*확인서|발급\s*불가|탈락)/,
      category: 'trap',
      buildText: () =>
        '공고일 당일·이후 청약통장 전환 시 순위확인서 발급 불가로 부적격 탈락',
    },
    {
      pattern: /(?:순위별\s*접수일|타\s*순위\s*접수일|본인\s*순위[^.]{0,25}오접수)/,
      category: 'trap',
      buildText: () => '순위별 접수일 오접수 시 심사 부적격 처리',
    },
    {
      pattern:
        /(?:제\s*53\s*조\s*제?\s*6\s*호[^.]{0,45}미적용|60\s*세\s*이상[^.]{0,55}(?:미적용|적용되지\s*않)|소형\s*[·ㆍ]?\s*저가\s*주택[^.]{0,45}미적용)/,
      category: 'qualification',
      buildText: () =>
        '공공임대 무주택 함정: 만 60세 이상 부모 주택 예외(제53조 6호) 및 소형·저가주택 예외(제53조 9호) 미적용',
    },
    {
      pattern: /(?:총\s*자산(?:\s*가액)?|자동\s*차\s*가액)/,
      category: 'asset',
      buildText: () => {
        const parts: string[] = [];
        if (parsed.totalAssetLimitManwon) {
          parts.push(
            `총자산 ${parsed.totalAssetLimitManwon.toLocaleString('ko-KR')}만 원 이하`
          );
        }
        if (parsed.carValueLimitManwon) {
          parts.push(
            `자동차 ${parsed.carValueLimitManwon.toLocaleString('ko-KR')}만 원 이하`
          );
        }
        const suffix = /2023\s*\.\s*0?3\s*\.\s*28|출산\s*자녀/.test(
          collapsedFullText
        )
          ? ' (출산자녀 가산 적용)'
          : '';
        return parts.length > 0
          ? `자산 보유 기준: ${parts.join(' · ')}${suffix}`
          : '소득 및 자산보유기준(총자산·자동차가액) 충족 필수';
      },
    },
    {
      pattern:
        /(?:1\s*순위\s*(?:청약\s*)?접수|서류\s*(?:제출\s*)?대상자\s*발표|예비\s*입주자\s*당첨(?:자)?\s*발표)/,
      category: 'schedule',
      buildText: () => {
        const s = parsed.schedule;
        const parts: string[] = [];
        if (s?.firstPriorityApply) parts.push(`1순위 ${s.firstPriorityApply}`);
        if (s?.secondPriorityApply) parts.push(`2·3순위 ${s.secondPriorityApply}`);
        if (s?.docTargetAnnounce) parts.push(`서류대상자 ${s.docTargetAnnounce}`);
        if (s?.winnerAnnounce) parts.push(`당첨발표 ${s.winnerAnnounce}`);
        return parts.length > 0
          ? `주요 일정: ${parts.join(' / ')}`
          : '순위별 청약접수·서류제출대상자 및 당첨발표 일정 확인 필요';
      },
    },
    {
      pattern: /부적격\s*당첨[^.]{0,40}(?:제한|취소)/,
      category: 'trap',
      buildText: () =>
        '가점 오기입·중복청약 등 부적격 당첨 시 당첨 취소 및 타 분양주택 청약 제한',
    },
  ];

  for (const rule of rules) {
    const found = findPatternMatch(
      rule.pattern,
      collapsedPages,
      collapsedFullText
    );
    if (found.matched) {
      highlights.push({
        ...(found.page !== undefined ? { page: found.page } : {}),
        category: rule.category,
        text: rule.buildText(),
      });
    }
  }

  return highlights;
}

/**
 * 입주자모집공고문(PDF 추출 텍스트 또는 붙여넣은 텍스트)에서
 * 공고일·지역·공급유형·단지명·주택관리번호·소득/자산 한도·일정·핵심 함정을 결정론적으로 추출합니다.
 */
export function parseRecruitmentNotice(
  text: string,
  pages?: PdfPageText[]
): ParsedNoticeInfo {
  const cleaned = text.trim();
  if (!cleaned) {
    return {
      highlights: [],
      extractedNotes: [],
      ...(pages && pages.length > 0 ? { sourcePages: pages.length } : {}),
    };
  }

  const collapsed = collapseWhitespace(cleaned);
  const result: ParsedNoticeInfo = {
    highlights: [],
    extractedNotes: [],
    ...(pages && pages.length > 0 ? { sourcePages: pages.length } : {}),
  };

  // 1. 공고명
  const title = extractNoticeTitle(cleaned);
  if (title) {
    result.noticeTitle = title;
  }

  // 2. 주택관리번호 & 단지명
  const manageNo = extractHousingManageNo(collapsed);
  if (manageNo) {
    result.housingManageNo = manageNo;
    result.extractedNotes.push(`주택관리번호 ${manageNo} 감지`);
  }

  const complexName = extractComplexName(cleaned);
  if (complexName) {
    result.complexName = complexName;
  }

  // 3. 입주자모집공고일 (공고일 키워드 근처 우선)
  const datePatterns: RegExp[] = [
    /(?:입주자\s*모집\s*공고일|모집\s*공고일|공고\s*기준일|공고일)\s*(?:\([^)]*\))?\s*(?:[은는이가])?\s*[:：(]?\s*(\d{4})\s*[년.\-/]\s*(\d{1,2})\s*[월.\-/]\s*(\d{1,2})\s*[일.]?/,
    /(\d{4})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일/,
    /(\d{4})[-./](\d{1,2})[-./](\d{1,2})/,
  ];

  for (const pattern of datePatterns) {
    const m = pattern.exec(cleaned);
    if (m) {
      const candidate = `${m[1]}-${m[2]}-${m[3]}`;
      const parsedDate = parseDateString(candidate);
      if (parsedDate) {
        result.announcementDate = formatSimpleDate(parsedDate);
        result.extractedNotes.push(`공고일 ${result.announcementDate} 자동 설정`);
        break;
      }
    }
  }

  // 4. 지역 판정 (공급위치 우선 -> 헤더 -> 전체; 위축지역 > 수도권 > 비수도권)
  const region = extractRegion(cleaned);
  if (region) {
    result.region = region;
    if (region === 'shrinking') {
      result.extractedNotes.push('지역: 위축지역 감지');
    } else if (region === 'metro') {
      result.extractedNotes.push('지역: 수도권(또는 규제지역) 감지');
    } else {
      result.extractedNotes.push('지역: 비수도권 감지');
    }
  }

  // 5. 공급 유형 판정 (국민임대 우선 -> 노부모부양 -> 민영 일반공급)
  if (
    /(국민\s*임대\s*주택|국민\s*임대|분양\s*전환\s*되지\s*않는\s*공공\s*임대)/.test(
      collapsed
    )
  ) {
    result.supplyType = 'public-rental-national';
    result.extractedNotes.push('유형: 공공임대 · 국민임대주택 감지');
  } else if (/노부모\s*부양/.test(collapsed)) {
    result.supplyType = 'elderly-parent-special';
    result.extractedNotes.push('유형: 노부모부양 특별공급 감지');
  } else if (/(일반\s*공급|가점제|민영\s*주택)/.test(collapsed)) {
    result.supplyType = 'private-general';
    result.extractedNotes.push('유형: 민영주택 일반공급 감지');
  }

  // 6. 주거전용면적
  const areaSqm = extractExclusiveAreaSqm(cleaned);
  if (areaSqm !== undefined) {
    result.exclusiveAreaSqm = areaSqm;
    result.extractedNotes.push(`주거전용면적 ${areaSqm}㎡ 감지`);
  }

  // 7. 자산 보유 기준 (총자산 & 자동차가액)
  const totalAssetLimit = extractTotalAssetLimitManwon(collapsed);
  if (totalAssetLimit !== undefined) {
    result.totalAssetLimitManwon = totalAssetLimit;
    result.extractedNotes.push(
      `총자산 기준 ${totalAssetLimit.toLocaleString('ko-KR')}만 원 이하 추출`
    );
  }

  const carValueLimit = extractCarValueLimitManwon(collapsed);
  if (carValueLimit !== undefined) {
    result.carValueLimitManwon = carValueLimit;
    result.extractedNotes.push(
      `자동차가액 기준 ${carValueLimit.toLocaleString('ko-KR')}만 원 이하 추출`
    );
  }

  // 8. 가구원수별 월평균소득 기준 (1~8인)
  const incomeLimits = extractIncomeLimits(cleaned);
  if (incomeLimits && incomeLimits.length > 0) {
    result.incomeLimits = incomeLimits;
    result.extractedNotes.push(
      `가구원수별 월평균소득 기준 ${incomeLimits.length}개 구간 추출`
    );
  }

  // 9. 주요 모집 일정
  const schedule = extractSchedule(cleaned);
  if (schedule) {
    result.schedule = schedule;
    result.extractedNotes.push('청약 접수·발표 일정 자동 추출');
  }

  // 10. 페이지 근거 포함 핵심 주의사항 하이라이트
  result.highlights = extractHighlights(collapsed, pages, result);

  return result;
}
